# GoodFood Mobile

Application mobile React Native développée avec Expo SDK 58 et TypeScript.

## Prérequis

- Node.js 22 ou plus récent.
- npm.
- Expo Go pour les écrans sans module natif supplémentaire ; un development build sera requis pour Stripe PaymentSheet.

## Lancer l’application

```powershell
npm install
npx expo start
```

Par défaut, l’application utilise la Gateway locale : `http://10.0.2.2:8000` sur l’émulateur Android et `http://localhost:8000` sur le simulateur iOS. Pour un téléphone physique, définir l’adresse LAN de la machine qui héberge la Gateway :

```powershell
$env:EXPO_PUBLIC_API_URL = "http://192.168.1.10:8000"
npx expo start
```

Les chemins mobiles passent par Kong : `/auth/api/auth/...`, `/catalogue/v1/...` et `/order/v1/...`.

Pour utiliser l’API déployée (serveur de démonstration) depuis Expo Go :

```powershell
$env:EXPO_PUBLIC_API_URL = "http://184.194.84.45:8000"
npx expo start
```

## Espace livreur

Un compte au rôle `Courier` arrive sur l’espace livreur (`/courier`) après la connexion. Les écrans client ne lui sont pas accessibles, et un client ne peut pas ouvrir l’espace livreur.

- **Accueil** : ses livraisons en cours et les commandes prêtes (`GET /delivery/v1/deliveries/mine` et `/available`), actualisées toutes les 15 s ou en tirant vers le bas. « Prendre la course » réserve la commande (`POST …/claim`). Si un autre livreur l’a prise avant (`409`), un message s’affiche.
- **Livraison** : restaurant, adresse, consignes et contact du client, avec un appel téléphonique et les itinéraires Google Maps. Actions selon le statut : départ, remise au client, échec avec sa raison (`POST …/status`), désistement avant le départ (`DELETE …/claim`).
- **Position** : pendant la livraison (`in_delivery`), l’application envoie la position du téléphone toutes les 10 s environ (`POST …/position`, `expo-location`, application au premier plan). Le client voit son livreur sur la carte du site web.

## Contrôles

```powershell
npm run typecheck
npm run test
npm run test:coverage
npx expo install --check
npx expo export --platform android --platform ios
```

`test:coverage` est la commande de la CI : elle échoue sous 80 % de lignes et de branches sur l’authentification, le panier, les services, le suivi de la livraison, la connexion, l’inscription, le panier et la commande.

## Données de démonstration et intégration

- La liste des restaurants est locale et statique. **TODO SCRUM-122 :** la remplacer par une route de recherche/liste lorsque le Catalogue l’exposera. Les identifiants et slugs utilisés correspondent aux données de développement du Catalogue.
- Les menus, détails et options de plats sont lus depuis l’API Catalogue.
- Le panier tente de se synchroniser avec l’API Commande et reste utilisable localement si la requête échoue.
- Le profil est en lecture seule et utilise les claims du jeton Auth ; aucune route de profil n’existe actuellement dans l’API Auth.
- Le checkout demande les coordonnées, le téléphone et l’adresse à chaque commande, charge les créneaux depuis Livraison et transmet le choix à Commande dans `requestedDeliveryAt` (début du créneau, ISO 8601 avec fuseau).
- Le paiement utilise Stripe PaymentSheet et le `clientSecret` fourni par Commande. Configurer `PAYMENT_PROVIDER=stripe` côté API et une clé publique `pk_test_…` dans `.env`; la clé secrète reste côté serveur.
- Le suivi lit l’historique des commandes et la frise Livraison depuis les API.

## Compatibilité JWT à confirmer côté services

Le client envoie les JWT fournis par Auth avec `Authorization: Bearer`. Auth signe actuellement les jetons en HMAC-SHA256, tandis que les services Catalogue et Commande documentent encore une validation RS256. Tant que ces vérificateurs ne sont pas alignés, les opérations protégées du panier, des commandes et du suivi peuvent répondre `401`; le client affiche l’erreur de synchronisation.
