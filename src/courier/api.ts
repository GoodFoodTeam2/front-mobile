import { API_BASE_URL } from '../config/api';
import { parseApiError } from '../services/apiClient';

// Parcours du livreur : routes du service Livraison réservées au rôle Courier.

export type DeliveryStatus =
  | 'pending_payment' | 'scheduled' | 'preparing' | 'ready'
  | 'in_delivery' | 'delivered' | 'failed' | 'cancelled';

export type AvailableDelivery = {
  id: string;
  orderNumber: string;
  restaurantId: string;
  status: DeliveryStatus;
  scheduledAt: string;
  postalCode: string;
  city: string;
  late: boolean;
  delayMinutes: number | null;
};

export type CourierDelivery = {
  id: string;
  orderNumber: string;
  restaurantId: string;
  status: DeliveryStatus;
  scheduledAt: string;
  statusHistory: { status: DeliveryStatus; at: string; reason?: string }[];
  address: { line1: string; line2?: string | null; postalCode: string; city: string; countryIsoCode: string; instructions?: string | null };
  contact: { firstName: string; lastName: string; phone: string };
  late: boolean;
  delayMinutes: number | null;
};

export type Restaurant = {
  id: string;
  name: string;
  address: { city: string; latitude: number | null; longitude: number | null };
};

export type Position = { latitude: number; longitude: number; recordedAt: string };

type Request = (path: string, init?: RequestInit) => Promise<Response>;

const DELIVERIES = '/delivery/v1/deliveries';
const deliveryPath = (id: string) => `${DELIVERIES}/${encodeURIComponent(id)}`;

async function call<T = void>(request: Request, path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await request(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw await parseApiError(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export function courierApi(request: Request) {
  return {
    available: () => call<{ items: AvailableDelivery[]; total: number }>(request, `${DELIVERIES}/available?limit=50`),
    mine: () => call<{ items: CourierDelivery[]; total: number }>(request, `${DELIVERIES}/mine?limit=50`),
    get: (id: string) => call<CourierDelivery>(request, deliveryPath(id)),
    claim: (id: string) => call<CourierDelivery>(request, `${deliveryPath(id)}/claim`, 'POST'),
    release: (id: string) => call(request, `${deliveryPath(id)}/claim`, 'DELETE'),
    changeStatus: (id: string, status: 'in_delivery' | 'delivered' | 'failed', reason?: string) =>
      call<CourierDelivery>(request, `${deliveryPath(id)}/status`, 'POST', reason ? { status, reason } : { status }),
    reportPosition: (id: string, position: Position) => call(request, `${deliveryPath(id)}/position`, 'POST', position),
  };
}

// Restaurants : route publique du Catalogue, un même restaurant revient sur plusieurs courses.
const restaurants = new Map<string, Promise<Restaurant | null>>();

export function loadRestaurant(id: string): Promise<Restaurant | null> {
  let pending = restaurants.get(id);
  if (!pending) {
    pending = fetch(`${API_BASE_URL}/catalogue/v1/restaurants/${encodeURIComponent(id)}`, { headers: { Accept: 'application/json' } })
      .then((response) => (response.ok ? (response.json() as Promise<Restaurant>) : null))
      .catch(() => null)
      .then((restaurant) => {
        if (!restaurant) restaurants.delete(id);
        return restaurant;
      });
    restaurants.set(id, pending);
  }
  return pending;
}
