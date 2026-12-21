import { COURIER_ROLE } from '../auth/types';

/**
 * Le panier distant (microservice Commande) est réservé aux clients : la Commande refuse les
 * jetons livreur (401). Sans ce filtre, chaque 401 relançait un renouvellement de session,
 * qui relançait la lecture du panier, jusqu'à la limite de débit de Kong (429).
 */
export function canUseRemoteCart(role: string | null): boolean {
  return role !== null && role !== COURIER_ROLE;
}
