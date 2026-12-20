# Consignes pour travailler sur afdm

Appli de budget d'un foyer (SvelteKit 3 full-stack, PostgreSQL/Drizzle). Le propriétaire du projet connaît PHP/Symfony mais pas TypeScript : l'essentiel du code est écrit par Claude. Interface, messages d'erreur et commentaires en français.

## Conventions

- **Imports internes** : alias `#lib/...` avec l'extension explicite (`#lib/server/db/index.ts`, `#lib/money.ts`). SvelteKit 3 a supprimé `$lib`, et TypeScript ne résout pas `#lib/...` sans extension.
- **Variables d'environnement** : déclarées dans `src/env.ts` (`defineEnvVars`), lues via `$app/env/private`. Elles sont validées aussi au build : le Dockerfile et la CI passent des valeurs factices.
- **Montants** : toujours en centimes entiers (`bigint` mode number), négatifs pour les dépenses. Conversion avec `parseAmount` / `formatEuros` (`src/lib/money.ts`).
- **Dates d'opération** : chaînes `AAAA-MM-JJ` (colonnes `date`).
- **Visibilité** : toute requête qui lit des comptes ou des opérations doit filtrer avec `visibleAccounts(userId)` (`src/lib/server/access.ts`). Seul le propriétaire d'un compte peut le modifier ou le supprimer.
- **Nouvelles opérations** : passer par `ingestTransactions` (empreinte de dédoublonnage, tiers, règles), jamais d'insertion directe.
- **Règles** (modèle Actual Budget) : types partagés dans `src/lib/rules/` (importables côté client), moteur pur dans `src/lib/server/rules/engine.ts`, accès base dans `src/lib/server/rules/index.ts`. `transaction.label` est le libellé importé, jamais modifié ; le nom propre est le tiers (`payee`).
- **Code partagé client/serveur** : rien de ce qu'importe un composant ne doit se trouver sous `src/lib/server/`.
- **Fournisseurs bancaires** : implémenter l'interface `BankProvider` (`src/lib/server/bank/types.ts`) et l'enregistrer dans `bank/index.ts`. Les jetons sont chiffrés avec `encryptJson` avant stockage.
- **Svelte 5** : runes, attachments (`{@attach fromAction(enhance)}`), pas de `{@const}`.
- **Schéma** : après modification de `schema.ts`, générer une migration (`npm run db:generate -- --name <nom>`) et la committer.

## Vérifications avant de livrer

`npm run lint && npm run check && npm test && npm run build`
