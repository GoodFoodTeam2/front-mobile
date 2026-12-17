import { parseApiError } from '../services/apiClient';

export type DeliveryStatus =
  | 'pending_payment' | 'scheduled' | 'preparing' | 'ready' | 'in_delivery'
  | 'delivered' | 'failed' | 'cancelled';

export type AvailableDelivery = {
  id: string;
  orderNumber: string;
  restaurantId: string;
  status: DeliveryStatus;
  scheduledAt: string;
  postalCode: string;
  city: string;
};

export type CourierDelivery = {
  id: string;
  orderNumber: string;
  restaurantId: string;
  status: DeliveryStatus;
  scheduledAt: string;
  requestedAt: string | null;
  courierId: string | null;
  items?: { name: string; quantity: number; choices: { optionLabel: string; label: string }[] }[];
  address: {
    line1: string;
    line2?: string | null;
    postalCode: string;
    city: string;
    instructions?: string | null;
  };
};

export type DeliveryPage<T> = { items: T[]; page: number; totalPages: number };
export type AuthenticatedRequest = (path: string, init?: RequestInit) => Promise<Response>;

const basePath = '/delivery/v1/deliveries';

export async function deliveryRequest<T>(
  request: AuthenticatedRequest, path: string, init?: RequestInit,
): Promise<T> {
  const response = await request(basePath + path, init);
  if (!response.ok) throw await parseApiError(response);
  return response.json() as Promise<T>;
}

export function deliveryLabel(status: DeliveryStatus, assigned = false) {
  switch (status) {
    case 'ready': return assigned ? 'Prise en charge' : 'En attente d’un livreur';
    case 'in_delivery': return 'En cours de livraison';
    case 'delivered': return 'Livrée';
    case 'failed': return 'Livraison impossible';
    case 'cancelled': return 'Annulée';
    case 'preparing': return 'En préparation';
    case 'scheduled': return 'Planifiée';
    case 'pending_payment': return 'En attente de paiement';
  }
}

export function deliveryDate(value: string) {
  return new Date(value).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
}
