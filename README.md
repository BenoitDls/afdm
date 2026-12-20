# afdm

Application web progressive (PWA) open source et auto-hébergée pour gérer le budget et les finances d'un foyer : comptes personnels et comptes joints, synchronisation bancaire, catégorisation et budget mensuel.

> Projet en cours de développement : jalon « socle ». La synchronisation bancaire utilise pour l'instant une banque de démonstration.

## Fonctionnalités actuelles

- Connexion par SSO OpenID Connect (Pocket ID ou tout fournisseur OIDC), restreinte à des groupes si besoin.
- Plusieurs membres du foyer : chacun voit ses comptes personnels et tous les comptes joints.
- Liaison d'une banque via une interface « fournisseur bancaire » interchangeable (banque de démonstration pour l'instant ; Enable Banking et Powens à venir).
- Synchronisation planifiée (par défaut à 6 h, 12 h et 18 h, heure de Paris) avec dédoublonnage.
- Import de relevés CSV (formats des banques françaises) et OFX.
- Liste des opérations avec recherche, filtres par compte, catégorie et période, et catégorisation manuelle.
- Tiers déduits des libellés bancaires (« CB CARREFOUR MARKET 02/01 » → « Carrefour Market »), renommage et fusion.
- Règles sur le modèle d'Actual Budget : conditions (libellé importé, tiers, compte, montant…) reliées par ET/OU, actions, trois étapes (renommage, catégorisation, après), la règle la plus précise l'emporte. Catégoriser une opération à la main crée la règle du tiers et l'applique à ses autres opérations.
- Installable sur iPhone et ordinateur (manifeste et service worker).

## Stack

| Rôle                       | Outil                                                                 |
| -------------------------- | --------------------------------------------------------------------- |
| Application (front + back) | [SvelteKit](https://svelte.dev/docs/kit) 3, Svelte 5, TypeScript      |
| Base de données            | PostgreSQL 18 avec [Drizzle ORM](https://orm.drizzle.team)            |
| Tâches planifiées          | [pg-boss](https://github.com/timgit/pg-boss) (stocké dans PostgreSQL) |
| Authentification           | [openid-client](https://github.com/panva/openid-client)               |
| Interface                  | Tailwind CSS 4                                                        |
| Tests                      | Vitest                                                                |
| Déploiement                | Docker Compose, Caddy (HTTPS par challenge DNS), VPN                  |

## Développer en local

Prérequis : Node.js 24 et Docker.

```bash
npm install
cp .env.example .env
```

Dans `.env`, générez une clé de chiffrement avec `openssl rand -base64 32` et collez-la dans `ENCRYPTION_KEY`. Laissez `DEV_LOGIN="true"` pour vous connecter sans Pocket ID.

```bash
npm run db:start   # démarre PostgreSQL dans Docker
npm run dev        # http://localhost:5173
```

Les migrations et les catégories par défaut s'appliquent au démarrage. Sur la page **Banques**, « Lier une banque » crée des comptes et deux ans d'opérations de démonstration. Pour simuler un second membre du foyer, déconnectez-vous et entrez un autre nom.

### Commandes utiles

| Commande                              | Rôle                                                                   |
| ------------------------------------- | ---------------------------------------------------------------------- |
| `npm test`                            | Tests unitaires                                                        |
| `npm run check`                       | Vérification des types                                                 |
| `npm run lint` / `npm run format`     | Style du code                                                          |
| `npm run db:generate -- --name <nom>` | Crée une migration après modification de `src/lib/server/db/schema.ts` |
| `npm run db:studio`                   | Explorateur de la base                                                 |
| `npm run db:stop`                     | Arrête PostgreSQL                                                      |

## Déployer sur le VPS

1. Copier le dépôt sur le VPS, puis `cp .env.example .env` et remplir la section production : `ORIGIN`, `POSTGRES_PASSWORD`, `ENCRYPTION_KEY`, variables OIDC. Mettre `DEV_LOGIN="false"`.
2. Dans Pocket ID, créer un client OIDC avec l'URL de redirection `<ORIGIN>/auth/callback`. Pour limiter l'accès au foyer, créer un groupe et l'indiquer dans `OIDC_ALLOWED_GROUPS`.
3. `docker compose up -d --build`. L'application écoute sur `127.0.0.1:3000`.
4. Placer Caddy devant, en écoute uniquement sur l'interface du VPN, avec un certificat Let's Encrypt obtenu par challenge DNS : voir [`deploy/Caddyfile.example`](deploy/Caddyfile.example).

Mise à jour : `git pull && docker compose up -d --build`.

**Sauvegardes** : la clé `ENCRYPTION_KEY` est indispensable pour relire les jetons bancaires ; conservez-la avec vos sauvegardes de base (`docker compose exec db pg_dump -U afdm afdm`).

## Organisation du code

```
src/
  lib/
    money.ts                 montants (centimes) et formats français
    server/
      db/schema.ts           schéma de la base (Drizzle)
      bank/                  interface fournisseur bancaire + banque de démonstration
      sync/                  synchronisation et empreintes de dédoublonnage
      import/                lecture des fichiers CSV et OFX
      ingest.ts              enregistrement des opérations (synchro et import)
      categorize.ts          moteur de règles
      access.ts              règle de visibilité des comptes
      auth.ts                sessions et OIDC
      jobs.ts                planification (pg-boss)
  routes/                    pages de l'application
drizzle/                     migrations SQL
```

## Licence

Ce projet est distribué sous licence [GNU AGPL v3.0](LICENSE).
