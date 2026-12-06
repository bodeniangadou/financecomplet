# MY FINANCE

Application personnelle de gestion du patrimoine (Next.js 15, TypeScript, Tailwind, Supabase, Recharts, PWA).

## Démarrer sur votre PC (sans base de données)

Prérequis : Node.js 20.19 ou plus récent (22 LTS conseillé).

    npm install
    npm run dev          # http://localhost:3000

Sans variables d'environnement, l'application fonctionne en **mode local** : les saisies restent dans le navigateur, sans mot de passe. Pour essayer l'interface.

Pour tester la PWA (service worker actif seulement en production) :

    npm run build && npm start

## Brancher Supabase

Voir [docs/SUPABASE.md](docs/SUPABASE.md).

## Déployer sur Vercel et installer sur Android

Voir [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md).

## Vérifications

    npm run typecheck
    npm test

## Pages

6 pages avec onglets : Accueil, Opérations, Comptes, Planification, Analyse, Paramètres (+ /login). Les formulaires s'ouvrent dans la page.

## Organisation

- `app/` pages (App Router) ; `app/(app)/` pages privées
- `components/` interface ; `components/views/` écrans
- `lib/finance.ts` toutes les règles de calcul
- `lib/store.tsx` données (mode local ou Supabase)
- `supabase/migrations/` schéma SQL, RLS, stockage

## Règles de calcul

- Solde = solde initial + entrées − sorties (opérations réalisées à partir de la date du solde initial)
- Patrimoine net = soldes des comptes + créances − dettes
- Résultat net = revenus − dépenses (frais inclus). Transferts, prêts, remboursements, apports et retraits de capital n'en font pas partie
- Taux d'épargne = (versements − retraits d'épargne) / revenus × 100
- Montants en FCFA entiers (`numeric(18,0)`), sans erreur d'arrondi

## État réel : limites connues

- Jamais testé contre un vrai projet Supabase ni sur un vrai téléphone Android. Le SQL principal (0001) est testé sur PostgreSQL embarqué ; `0002_storage.sql` n'est pas testé.
- Composants écrits à la main dans le style shadcn/ui (la bibliothèque n'est pas installée).
- Pas d'assistant IA : seulement une analyse par règles dans Statistiques.
- Alertes affichées dans l'application uniquement (pas de notifications push).
- Hors ligne, la saisie est bloquée (pas de file d'attente).
- Préférences et historique des sauvegardes propres à chaque appareil.
- Justificatifs non inclus dans la sauvegarde JSON.
- Renommer une catégorie ne renomme pas les opérations passées.
- Modifier le montant d'une dette ne modifie pas le mouvement d'emprunt créé avec elle.
- Dans Excel, les feuilles Comptes, Épargne, Budgets, Patrimoine et Dettes montrent la situation actuelle, sans les filtres.
- Le PDF contient un seul graphique (répartition des dépenses).
- Le schéma regroupe transferts, remboursements et épargne dans `transactions` (pas de tables séparées), pour éviter les doubles comptes.
- `npm audit` signale des alertes modérées dans les dépendances d'Excel (`exceljs`).
