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

## Contrôles

```powershell
npm run typecheck
npx expo install --check
npx expo export --platform android --platform ios
```

## Données de démonstration et intégration

- La liste des restaurants est locale et statique. **TODO SCRUM-122 :** la remplacer par une route de recherche/liste lorsque le Catalogue l’exposera. Les identifiants et slugs utilisés correspondent aux données de développement du Catalogue.
- Les menus, détails et options de plats sont lus depuis l’API Catalogue.
- Le panier tente de se synchroniser avec l’API Commande et reste utilisable localement si la requête échoue.
- Le profil est en lecture seule et utilise les claims du jeton Auth ; aucune route de profil n’existe actuellement dans l’API Auth.
- Le checkout demande les coordonnées, le téléphone et l’adresse à chaque commande, charge les créneaux depuis Livraison et transmet le choix à Commande avec `requestedAt` à la racine. **Dépendance back :** `CreateOrderDto` dans `order/develop` ne déclare pas encore ce champ ; l’ajouter avant l’intégration bout en bout.
- Le paiement utilise Stripe PaymentSheet et le `clientSecret` fourni par Commande. Configurer `PAYMENT_PROVIDER=stripe` côté API et une clé publique `pk_test_…` dans `.env`; la clé secrète reste côté serveur.
- Le suivi lit l’historique des commandes et la frise Livraison depuis les API.

## Compatibilité JWT à confirmer côté services

Le client envoie les JWT fournis par Auth avec `Authorization: Bearer`. Auth signe actuellement les jetons en HMAC-SHA256, tandis que les services Catalogue et Commande documentent encore une validation RS256. Tant que ces vérificateurs ne sont pas alignés, les opérations protégées du panier, des commandes et du suivi peuvent répondre `401`; le client affiche l’erreur de synchronisation.
