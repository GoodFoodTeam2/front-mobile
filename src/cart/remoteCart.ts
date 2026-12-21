import { COURIER_ROLE } from '../auth/types';
import { MOCK_RESTAURANTS } from '../catalogue/mockRestaurants';
import type { CartLine, Restaurant } from '../catalogue/types';

/**
 * Le panier distant (microservice Commande) est réservé aux clients : la Commande refuse les
 * jetons livreur (401). Sans ce filtre, chaque 401 relançait un renouvellement de session,
 * qui relançait la lecture du panier, jusqu'à la limite de débit de Kong (429).
 */
export function canUseRemoteCart(role: string | null): boolean {
  return role !== null && role !== COURIER_ROLE;
}

/**
 * Utilisateur dont on lit le panier distant, ou null. La lecture dépend de l'utilisateur et
 * non du jeton d'accès : un jeton renouvelé ne relance pas la lecture.
 */
export function remoteCartUser(role: string | null, accessToken: string | null, userId: string | undefined): string | null {
  if (!accessToken || !canUseRemoteCart(role)) return null;
  return userId ?? null;
}

export type RemoteCart = {
  lines: CartLine[];
  /** Restaurant du panier ; undefined : inconnu, garder le restaurant courant. */
  restaurant: Restaurant | null | undefined;
};

/** Traduit la réponse de GET /order/v1/cart ; null si elle n'a pas de liste d'articles. */
export function parseRemoteCart(cart: any, current: Restaurant | null): RemoteCart | null {
  if (!Array.isArray(cart?.items)) return null;
  const remoteRestaurantId = String(cart.restaurant?.id ?? cart.restaurantId ?? cart.items[0]?.restaurantId ?? '');
  const matching = MOCK_RESTAURANTS.find((item) => item.id === remoteRestaurantId) ?? null;
  let restaurant: Restaurant | null | undefined;
  if (cart.items.length === 0) restaurant = null;
  else if (matching) restaurant = matching;
  const lines = cart.items.map((item: any): CartLine => ({
    id: String(item.id ?? item.itemId),
    restaurantId: String(cart.restaurantId ?? item.restaurantId ?? ''),
    restaurantSlug: String(cart.restaurantSlug ?? matching?.slug ?? current?.slug ?? ''),
    restaurantName: String(cart.restaurantName ?? matching?.name ?? current?.name ?? ''),
    productId: String(item.productId),
    name: String(item.productName ?? item.name ?? 'Article'),
    quantity: Number(item.quantity ?? 1),
    unitPriceCents: Number(item.unitPriceCents ?? 0),
    choiceIds: Array.isArray(item.choiceIds) ? item.choiceIds : [],
    choiceLabels: Array.isArray(item.choiceLabels) ? item.choiceLabels : [],
  }));
  return { lines, restaurant };
}

/**
 * Applique la réponse du panier distant à l'état de l'écran. Renvoie false si la réponse n'a
 * pas de liste d'articles (état inchangé).
 */
export function applyRemoteCart(
  response: unknown,
  current: Restaurant | null,
  setLines: (lines: CartLine[]) => void,
  setRestaurant: (restaurant: Restaurant | null) => void,
): boolean {
  const cart = parseRemoteCart(response, current);
  if (!cart) return false;
  if (cart.restaurant !== undefined) setRestaurant(cart.restaurant);
  setLines(cart.lines);
  return true;
}
