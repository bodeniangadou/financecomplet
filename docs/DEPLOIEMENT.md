# Déploiement Vercel

1. Mettez le projet dans un dépôt GitHub **privé** (le fichier `.env.local` est ignoré).
2. Vercel > Add New Project > importez le dépôt.
3. Ajoutez `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` **avant** le déploiement.
4. Déployez, puis ajoutez l'adresse obtenue dans Supabase (URL Configuration).
5. Vérifiez qu'en navigation privée `/dashboard` renvoie vers `/login`. Sans variables, le site s'ouvre en mode local.

# Installer sur Android

1. Ouvrez l'adresse HTTPS dans Chrome.
2. Menu ⋮ > « Installer l'application » (ou le bandeau « Installer MY FINANCE »).
3. L'icône apparaît sur l'écran d'accueil ; l'application s'ouvre en plein écran avec son écran de démarrage.

À contrôler sur votre téléphone : icône, écran de démarrage, mode avion (message hors ligne), bandeau « Nouvelle version » après un redéploiement.
