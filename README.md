# Société Médicale de Songon – site web et prise de rendez-vous

Site vitrine (6 pages + pages légales), back-office sans code et module de rendez-vous en ligne
(patient, secrétariat, administration) – conforme au cahier des charges technique Digi-Pro v1.0.

**Stack** : Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Prisma 6 (SQLite en local, PostgreSQL en production) · Nodemailer · API WhatsApp Cloud (Meta).

## Démarrage local

```bash
npm install
cp .env.example .env        # puis compléter (SESSION_SECRET, CRON_SECRET…)
npm run db:push             # crée la base
npm run db:seed             # spécialités, médecins, horaires, articles, compte admin
npm run dev                 # http://localhost:3000  –  back-office : /admin
npm run recette             # scénarios de recette automatisés (CDC §9)
```

Compte créé par le seed : `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (à changer à la première connexion, menu « Mon compte »).

## Variables d'environnement

Toutes sont documentées dans [.env.example](.env.example). Sans identifiants SMTP / WhatsApp / SMS, les messages sont **simulés** et journalisés (statut `SIMULATED` dans Back-office › Journal et envois).

## Mise en production (VPS recommandé)

1. Dans `prisma/schema.prisma`, passer `provider = "postgresql"` ; renseigner `DATABASE_URL`.
2. `npm ci && npx prisma db push && npm run db:seed && npm run build`
3. Lancer `npm start` derrière Nginx (HTTPS Let's Encrypt), géré par pm2 ou systemd.
4. `UPLOAD_DIR` doit pointer vers un dossier persistant (photos des médecins, images d'articles).
5. Version de test sur sous-domaine : définir `NOINDEX=true` (robots.txt bloque l'indexation).

## Tâches planifiées (serveur en UTC = heure d'Abidjan)

```cron
0 18 * * *  cd /var/www/songon && node --env-file=.env scripts/cron.mjs rappels   # rappel de la veille à 18 h
30 2 * * *  cd /var/www/songon && node --env-file=.env scripts/cron.mjs purge     # anonymisation > 12 mois
0 3 * * *   cd /var/www/songon && node --env-file=.env scripts/backup.mjs         # sauvegarde, rotation 30 jours
```

Les routes `/api/cron/rappels` et `/api/cron/purge` exigent l'en-tête `Authorization: Bearer $CRON_SECRET`.

## Sauvegarde et restauration

`scripts/backup.mjs` copie la base (SQLite ou `pg_dump`) et le dossier des images dans `backups/AAAA-MM-JJ-HH-MM/`, conservés 30 jours.
Restauration PostgreSQL : `pg_restore --clean -d "$DATABASE_URL" backups/<date>/db.dump` puis recopier `uploads/`.
Restauration SQLite : arrêter l'application, remplacer `prisma/dev.db` par `db.sqlite`, recopier `uploads/`.
Copier aussi `backups/` hors du serveur (rclone, stockage objet).

## WhatsApp Business

Créer dans Meta Business Manager les modèles `rdv_confirmation`, `rdv_rappel`, `rdv_report` (variables : prénom, date, heure, médecin, lien) et `rdv_annulation` (prénom, date, heure, médecin), langue `fr`. Les faire valider, puis renseigner `WHATSAPP_TOKEN` et `WHATSAPP_PHONE_NUMBER_ID`. Le SMS de secours s'active dans Back-office › Paramètres.

## Correspondance avec le cahier des charges

| CDC | Où |
| --- | --- |
| §3.1 Six pages | `src/app/(site)/` – accueil, specialites, equipe-medicale, conseils-sante, contact (les horaires et l’accès sont sur l’accueil) |
| §3.2 Appel + WhatsApp sur toutes les pages | `src/components/site/StickyActions.tsx` |
| §3.2 Langue ajoutable | textes d'interface dans `src/i18n/` |
| §3.3 SEO, schema.org MedicalClinic/Physician, sitemap, robots | `src/lib/seo.ts`, `src/app/sitemap.ts`, `src/app/robots.ts` ; GA4 : événement `rendez_vous_confirme` |
| §4.1 Parcours patient, 30 jours, verrouillage | `src/components/booking/`, `src/lib/slots.ts` (transaction + contrainte unique `slotKey`) |
| §4.2 Agenda jour/semaine, manuel, blocages, statuts, recherche, CSV | `src/app/admin/(app)/` |
| §4.3 Rôles, journal | `src/lib/auth.ts`, `src/lib/audit.ts` |
| §4.4 Notifications | `src/lib/notify.ts`, `src/lib/cron.ts` |
| §5 Sécurité | bcrypt, cookie httpOnly, CSRF (Server Actions : contrôle d'origine), Prisma (requêtes paramétrées), anti-robot, limitation des connexions |
| §6 Données de santé | aucune donnée patient dans les URL (recherche en POST), journaux ou GA4 ; purge automatique |
