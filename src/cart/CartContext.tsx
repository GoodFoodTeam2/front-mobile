import React, { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { CartLine, ProductDetail, Restaurant } from '../catalogue/types';
import { MOCK_RESTAURANTS } from '../catalogue/mockRestaurants';
import { parseApiError } from '../services/apiClient';
import { canUseRemoteCart } from './remoteCart';

type CartContextValue = {
  lines: CartLine[];
  itemCount: number;
  itemsTotalCents: number;
  restaurant: Restaurant | null;
  syncError: string | null;
  add: (restaurant: Restaurant, product: ProductDetail, quantity: number, choiceIds: string[]) => Promise<boolean>;
  setQuantity: (lineId: string, quantity: number) => Promise<void>;
  remove: (lineId: string) => Promise<void>;
  clear: () => Promise<void>;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: PropsWithChildren) {
  const { accessToken: sessionToken, profile, role, request } = useAuth();
  // Livreur : pas de panier distant (la Commande le refuse). Le panier reste local.
  const accessToken = canUseRemoteCart(role) ? sessionToken : null;
  const userId = accessToken ? profile?.sub ?? null : null;
  const [lines, setLines] = useState<CartLine[]>([]);
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  // Lu par référence : la lecture du panier ne doit pas être recréée à chaque changement de
  // restaurant (elle en change elle-même, ce qui relançait l'effet de lecture en boucle).
  const restaurantRef = useRef(restaurant);
  restaurantRef.current = restaurant;

  const readRemoteCart = useCallback(async () => {
    if (!userId) return;
    try {
      const response = await request('/order/v1/cart');
      if (!response.ok) throw await parseApiError(response);
      const cart = await response.json();
      if (!Array.isArray(cart.items)) return;
      const remoteRestaurantId = String(cart.restaurant?.id ?? cart.restaurantId ?? cart.items[0]?.restaurantId ?? '');
      const matchingRestaurant = MOCK_RESTAURANTS.find((item) => item.id === remoteRestaurantId) ?? null;
      if (matchingRestaurant) setRestaurant(matchingRestaurant);
      if (cart.items.length === 0) setRestaurant(null);
      setLines(cart.items.map((item: any) => ({
        id: String(item.id ?? item.itemId),
        restaurantId: String(cart.restaurantId ?? item.restaurantId ?? ''),
        restaurantSlug: String(cart.restaurantSlug ?? matchingRestaurant?.slug ?? restaurantRef.current?.slug ?? ''),
        restaurantName: String(cart.restaurantName ?? matchingRestaurant?.name ?? restaurantRef.current?.name ?? ''),
        productId: String(item.productId),
        name: String(item.productName ?? item.name ?? 'Article'),
        quantity: Number(item.quantity ?? 1),
        unitPriceCents: Number(item.unitPriceCents ?? 0),
        choiceIds: Array.isArray(item.choiceIds) ? item.choiceIds : [],
        choiceLabels: Array.isArray(item.choiceLabels) ? item.choiceLabels : [],
      })));
      setSyncError(null);
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Le panier distant est indisponible.');
    }
  }, [request, userId]);

  // Une lecture par utilisateur connecté, pas à chaque renouvellement du jeton d'accès.
  useEffect(() => { void readRemoteCart(); }, [readRemoteCart]);

  const add = useCallback(async (selectedRestaurant: Restaurant, product: ProductDetail, quantity: number, choiceIds: string[]) => {
    if (restaurant && restaurant.id !== selectedRestaurant.id) return false;
    const selected = product.options.flatMap((option) => option.choices.filter((choice) => choiceIds.includes(choice.id)));
    const unitPriceCents = product.priceCents + selected.reduce((sum, choice) => sum + choice.priceDeltaCents, 0);
    const signature = [...choiceIds].sort().join(',');
    setRestaurant(selectedRestaurant);
    setLines((current) => {
      const existing = current.find((line) => line.productId === product.id && [...line.choiceIds].sort().join(',') === signature);
      if (existing) return current.map((line) => line.id === existing.id ? { ...line, quantity: Math.min(99, line.quantity + quantity) } : line);
      return [...current, {
        id: `${product.id}:${signature || 'simple'}`,
        restaurantId: selectedRestaurant.id,
        restaurantSlug: selectedRestaurant.slug,
        restaurantName: selectedRestaurant.name,
        productId: product.id,
        name: product.name,
        quantity: Math.min(99, quantity),
        unitPriceCents,
        choiceIds,
        choiceLabels: selected.map((choice) => choice.label),
      }];
    });
    if (accessToken) {
      try {
        const response = await request('/order/v1/cart/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ restaurantId: selectedRestaurant.id, productId: product.id, quantity, choiceIds }),
        });
        if (!response.ok) throw await parseApiError(response);
        await readRemoteCart();
        setSyncError(null);
      } catch (error) {
        setSyncError(error instanceof Error ? error.message : 'Le panier reste disponible en mode local.');
      }
    }
    return true;
  }, [accessToken, readRemoteCart, request, restaurant]);

  const setQuantity = useCallback(async (lineId: string, quantity: number) => {
    if (quantity <= 0) {
      setLines((current) => current.filter((line) => line.id !== lineId));
      if (lines.length <= 1) setRestaurant(null);
      if (accessToken) {
        try {
          const response = await request(`/order/v1/cart/items/${encodeURIComponent(lineId)}`, { method: 'DELETE' });
          if (!response.ok) throw await parseApiError(response);
          await readRemoteCart();
        } catch (error) { setSyncError(error instanceof Error ? error.message : 'Le panier reste disponible en mode local.'); }
      }
      return;
    }
    setLines((current) => current.map((line) => line.id === lineId ? { ...line, quantity: Math.min(99, quantity) } : line));
    const line = lines.find((item) => item.id === lineId);
    if (!line || !accessToken) return;
    try {
      const response = await request(`/order/v1/cart/items/${encodeURIComponent(lineId)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ quantity: Math.min(99, quantity) }),
      });
      if (!response.ok) throw await parseApiError(response);
      await readRemoteCart();
    } catch (error) { setSyncError(error instanceof Error ? error.message : 'Le panier reste disponible en mode local.'); }
  }, [accessToken, lines, readRemoteCart, request]);

  const remove = useCallback(async (lineId: string) => {
    setLines((current) => current.filter((line) => line.id !== lineId));
    if (lines.length <= 1) setRestaurant(null);
    if (!accessToken) return;
    try {
      const response = await request(`/order/v1/cart/items/${encodeURIComponent(lineId)}`, { method: 'DELETE' });
      if (!response.ok) throw await parseApiError(response);
      await readRemoteCart();
    } catch (error) { setSyncError(error instanceof Error ? error.message : 'Le panier reste disponible en mode local.'); }
  }, [accessToken, lines.length, readRemoteCart, request]);
  const clear = useCallback(async () => {
    setLines([]); setRestaurant(null);
    if (!accessToken) return;
    try {
      const response = await request('/order/v1/cart', { method: 'DELETE' });
      if (!response.ok) throw await parseApiError(response);
      setSyncError(null);
    } catch (error) { setSyncError(error instanceof Error ? error.message : 'Le panier reste disponible en mode local.'); }
  }, [accessToken, request]);
  const itemCount = lines.reduce((total, line) => total + line.quantity, 0);
  const itemsTotalCents = lines.reduce((total, line) => total + line.unitPriceCents * line.quantity, 0);

  const value = useMemo(() => ({ lines, itemCount, itemsTotalCents, restaurant, syncError, add, setQuantity, remove, clear }), [add, clear, itemCount, itemsTotalCents, lines, remove, restaurant, setQuantity, syncError]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart doit être utilisé dans CartProvider.');
  return value;
}

export function formatPrice(priceCents: number) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(priceCents / 100);
}
