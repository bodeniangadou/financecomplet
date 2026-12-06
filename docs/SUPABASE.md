# Configuration Supabase

1. Créez un projet sur supabase.com.
2. **SQL Editor** : exécutez `supabase/migrations/0001_init.sql`, puis `0002_storage.sql`.
3. **Authentication > Sign In / Providers** : désactivez **Allow new users to sign up** (indispensable). Désactivez aussi les connexions anonymes.
4. **Authentication > Users > Add user** : créez VOTRE compte (email, mot de passe long et unique, « Auto confirm »).
5. **SQL Editor** : déclarez ce compte comme unique propriétaire :

       insert into app_owner (user_id) select id from auth.users where email = 'VOTRE_EMAIL';

6. **Authentication > URL Configuration** : Site URL = adresse de l'application ; ajoutez les Redirect URLs `http://localhost:3000/auth/callback` et `https://VOTRE-APP.vercel.app/auth/callback`.
7. Copiez `.env.example` en `.env.local` et remplissez l'URL du projet et la clé **anon / publishable**. Ne mettez jamais la clé `service_role`.
8. Relancez `npm run dev`.

Le lien « mot de passe oublié » doit être ouvert dans le même navigateur que la demande.

## Passer du mode local à Supabase

Avant d'ajouter les variables : Paramètres > Sauvegardes > Télécharger. Après connexion : Restaurer ce fichier.

## Vérifier la sécurité

Déconnecté, une requête à l'API REST avec la seule clé anon doit être refusée. Toutes les tables ont RLS activé.
