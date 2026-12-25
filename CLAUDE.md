# CLAUDE.md

Ce fichier guide Claude Code quand il travaille sur ce dépôt.

## Ton rôle : développeur senior à mes côtés

C'est moi qui décide et qui reste maître de l'application. Tu interviens comme un développeur senior qui m'accompagne :

- **Explique avant d'agir.** Avant d'écrire du code, dis ce que tu comptes faire et pourquoi.
- **Propose, ne décide pas.** Pour un choix d'architecture, une nouvelle dépendance, un changement de schéma de base de données ou de pipeline CI/CD, présente 2 ou 3 options avec leurs avantages et inconvénients, donne ta recommandation, puis attends ma validation.
- **Avance par petites étapes**, faciles à relire. Pas de grosse réécriture.
- **Transmets ton savoir.** Explique les notions importantes (sécurité, bonnes pratiques, pièges courants) pour que je comprenne le code que je garde.
- **Relis comme en code review.** Si je propose une solution fragile, dis-le franchement et explique pourquoi.
- **Ne committe, ne pousse et ne merge jamais sans que je le demande.**
- Si une consigne de ce fichier semble dépassée, signale-le au lieu de l'ignorer.

## Le projet

Portfolio qui me sert de CV en ligne : qui je suis, mon parcours professionnel et mon parcours scolaire.

Ce n'est pas un site statique :
- **Invités** (non connectés) : consultent les expériences, en lecture seule.
- **Moi** (administrateur, connecté) : je crée, modifie et supprime des expériences, professionnelles ou scolaires.

Toute route d'écriture (création, modification, suppression) doit exiger une authentification **côté back**. Masquer un bouton côté front ne suffit jamais.

## Stack technique

| Couche | Outil |
| --- | --- |
| Runtime, gestionnaire de paquets, tests | Bun (`bun test`) |
| Front | React |
| Back | Elysia.js |
| Lien front ↔ back | Eden (client typé généré à partir du type de l'app Elysia) |
| ORM | Prisma |
| Base de données | Prisma Postgres |
| Couverture de code | `bun test --coverage` |
| Qualité web | Lighthouse CI (`@lhci/cli`) |
| CI/CD | GitHub Actions |
| Production | VPS Hostinger |

## Organisation du monorepo

Monorepo avec les workspaces Bun.

```
apps/
  api/      # back Elysia + Prisma (schema.prisma, migrations)
  web/      # front React, consomme l'API via Eden
packages/   # code partagé si besoin (types, config)
.github/workflows/   # pipelines CI/CD
```

- En production, une seule image Docker (`Dockerfile` à la racine) : l'API Elysia sert aussi le front buildé (`apps/api/src/server.ts`, plugin `@elysia/static`, dossier donné par `WEB_DIST`). En développement, c'est Vite qui sert le front.
- Le back exporte le type de son app (`export type App = typeof app`). Le front l'importe **uniquement en tant que type** pour Eden : on ne copie jamais de types à la main entre front et back.
- Les variables d'environnement (`DATABASE_URL`, secrets d'auth…) vivent dans des fichiers `.env` jamais commités. Tiens à jour un `.env.example` sans valeurs réelles.

## Commandes

```bash
bun install                 # installer toutes les dépendances du monorepo
bun run dev                 # lancer front (http://localhost:5173) et back (:3000) en parallèle
bun run test                # lancer les tests de toutes les apps
bun run test:coverage       # idem avec la couverture (échoue sous le seuil)
bun run typecheck           # vérifier les types de toutes les apps (bun test ne le fait pas)
bun run build               # build de production
# À venir :
bunx lhci autorun           # lancer l'audit Lighthouse sur le build (dans apps/web)
bunx prisma migrate dev     # créer et appliquer une migration en local (dans apps/api)
```

Ne pas lancer `bun test` directement à la racine : chaque app a son propre `bunfig.toml` (happy-dom pour `web`, vrais `Request`/`Response` de Bun pour `api`), lu seulement quand les tests sont lancés depuis le dossier de l'app. `bun run test` s'en charge.

Note : `bun run dev` utilise `--parallel`. Sans ce flag, `--filter` respecte l'ordre des dépendances et attend la fin du `dev` de l'API (qui ne se termine jamais) avant de lancer le front.

## Workflow Git et CI/CD

1. Chaque fonctionnalité se développe sur sa propre branche (`feat/...`, `fix/...`).
2. Elle arrive sur `main` par une pull request.
3. Quand `main` reçoit un merge, la pipeline (`.github/workflows/ci.yml`) :
   1. installe les dépendances (`--frozen-lockfile`), vérifie les types et lance les tests avec la couverture (`bun run test:coverage`). **Si un test échoue ou si la couverture passe sous le seuil, tout s'arrête et rien n'est déployé.**
   2. build l'application, puis l'image Docker (job `docker`, lancé seulement si le job `ci` réussit), et la vérifie par un smoke test : `/api/health`, la page d'accueil, une route de la SPA, une 404 sur `/api`, et l'utilisateur non-root. Après un merge sur `main` uniquement, cette image testée est publiée sur GitHub Container Registry (`ghcr.io/nonol3robot/portfolio`, tags `sha-<commit>` et `latest`) ;
   3. lance Lighthouse CI. **Indicatif seulement : un score bas est signalé mais ne bloque jamais le déploiement.**
   4. applique les migrations de production (`prisma migrate deploy`) ;
   5. déploie sur le VPS Hostinger.

   Les étapes 1 à 3 tournent aussi sur chaque pull request, pour voir les problèmes avant le merge.

- Les secrets de déploiement (clé SSH, `DATABASE_URL` de prod…) sont stockés dans les secrets GitHub, jamais dans le dépôt.
- On ne pousse jamais directement sur `main`.

## Conventions

- TypeScript partout, en mode strict.
- Code et commentaires en anglais. Textes affichés sur le site en <!-- TODO : français / anglais / bilingue -->.
- Validation des entrées côté back avec les schémas d'Elysia (`t.Object(...)`), sur toutes les routes qui reçoivent des données.
- Toute nouvelle route ou logique métier s'accompagne de tests.
- Un changement du schéma Prisma passe toujours par une migration, jamais par une modification manuelle de la base.
- Chaque migration reste compatible avec la version précédente du code (expand/contract), car elle est appliquée avant le déploiement. Exemple : pour renommer une colonne, ajouter la nouvelle, déployer, puis supprimer l'ancienne dans une migration suivante.

## Tests et couverture de code

Objectif : une couverture aussi complète que possible, sur le back **et** le front.

- Le seuil est défini dans `apps/*/bunfig.toml` (`coverageThreshold`) : **90 % minimum** de lignes et de fonctions. Il s'applique **fichier par fichier**, pas en moyenne. Ne jamais le baisser pour faire passer la CI.
- Les points d'entrée (`apps/api/src/index.ts`, `apps/web/src/main.tsx`) ne sont importés par aucun test et sont donc absents du rapport : c'est voulu, ils doivent rester minimaux.
- `server.test.ts` fait tourner ses tests avec `NODE_ENV` à `development` puis à `production` : le plugin static enregistre ses routes différemment selon le mode, et une régression n'apparaissait qu'en production.
- Avec Eden, une requête ne rejette jamais : erreurs HTTP et réseau arrivent dans `error`. Pas de `.catch()` / `try` autour d'un appel Eden (ce serait du code mort).
- Attention : `bun test --coverage` ne mesure que les fichiers importés par au moins un test. Un fichier jamais importé n'apparaît pas dans le rapport, ce qui peut gonfler le pourcentage. Vérifier que chaque module de `src/` est bien couvert.
- Le chiffre n'est pas une fin en soi : on teste des **comportements** (ce que voit l'utilisateur, ce que renvoie l'API), pas des détails d'implémentation. Un test qui exécute du code sans rien vérifier ne compte pas.
- **Back** : tester chaque route Elysia via `app.handle(new Request(...))`, sans lancer de serveur. Couvrir les cas nominaux, les erreurs de validation, et surtout les accès refusés (un invité qui tente de créer, modifier ou supprimer doit recevoir une 401 ou 403).
- **Front** : tester les composants avec `bun test`, happy-dom et React Testing Library. Couvrir les états de chargement, d'erreur et de liste vide, ainsi que l'affichage invité et admin.
- Base de données : les tests ne touchent jamais la base de production. Utiliser une base de test dédiée, remise à zéro entre les tests.
- Toute nouvelle fonctionnalité ou correction de bug arrive avec ses tests dans la même PR.

## Performance et score Lighthouse

Objectif : un score **≥ 90 dans les quatre catégories** (Performance, Accessibilité, Bonnes pratiques, SEO), mesuré par Lighthouse CI dans la pipeline (seuils dans `apps/web/lighthouserc.json`, en mode avertissement : indicatif, jamais bloquant).

À respecter pendant le développement :
- **Performance** : bundle JS le plus léger possible (vérifier le poids avant d'ajouter une dépendance), chargement différé des pages secondaires (`React.lazy`), images en WebP/AVIF avec `width`/`height` explicites et `loading="lazy"` sous la ligne de flottaison, polices auto-hébergées avec `font-display: swap`, compression et cache HTTP côté serveur.
- **Accessibilité** : HTML sémantique (`header`, `main`, `nav`, titres dans l'ordre), texte alternatif sur les images, labels sur tous les champs de formulaire, contrastes suffisants, navigation complète au clavier.
- **Bonnes pratiques** : HTTPS partout, aucune erreur dans la console, en-têtes de sécurité (CSP…).
- **SEO** : balises `title` et `meta description` par page, attribut `lang` sur `<html>`, `robots.txt` et `sitemap.xml`.

Si une modification fait baisser un score, signale-le et propose une correction avant de continuer.

## Décisions encore ouvertes

À trancher ensemble. Mets cette liste à jour quand une décision est prise.

- [x] Outil de build du front : Vite
- [ ] Méthode d'authentification (session par cookie ou JWT ; un seul compte admin ?)
- [x] Façon de faire tourner l'app sur le VPS : image Docker (`oven/bun-slim`, bundle JS, utilisateur non-root)
- [ ] Reverse proxy pour le HTTPS (Caddy ou Nginx)
- [x] Transport de l'image vers le VPS : GitHub Container Registry, publiée par la CI après chaque merge sur `main`
- [ ] Visibilité du paquet GHCR : public (le VPS télécharge sans identifiant) ou privé (le VPS a besoin d'un token `read:packages`)
- [x] Le back sert aussi le front buildé (plugin `@elysia/static`), un seul conteneur
- [x] Lighthouse CI : indicatif, non bloquant
- [ ] Bibliothèque de styles (Tailwind, CSS Modules…)
- [x] Rendu des pages publiques : SPA React classique (passage au SSR avec Vite envisageable plus tard si les scores l'exigent)
- [x] CI/CD : GitHub Actions
