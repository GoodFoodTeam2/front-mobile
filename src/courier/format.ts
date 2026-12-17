import { Linking } from 'react-native';
import { DeliveryStatus } from './api';

export const COURIER_STATUS: Record<DeliveryStatus, string> = {
  pending_payment: 'En attente de paiement',
  scheduled: 'Planifiée',
  preparing: 'En préparation au restaurant',
  ready: 'Prête à récupérer',
  in_delivery: 'En livraison',
  delivered: 'Livrée',
  failed: 'Livraison impossible',
  cancelled: 'Annulée',
};

/** Le livreur peut se désister tant qu'il n'est pas parti. */
export const canRelease = (status: DeliveryStatus) => ['scheduled', 'preparing', 'ready'].includes(status);
export const isFinished = (status: DeliveryStatus) => ['delivered', 'failed', 'cancelled'].includes(status);

export const formatTime = (value: string) =>
  new Date(value).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

export const formatDateTime = (value: string) =>
  new Date(value).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Itinéraire dans Google Maps (application si installée, sinon navigateur). */
export const openDirections = (destination: string) =>
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(destination)}`);

export const call = (phone: string) => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`);

export const errorText = (reason: unknown, fallback = 'Service momentanément indisponible. Réessayez.') =>
  reason instanceof Error ? reason.message : fallback;
