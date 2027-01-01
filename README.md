# Atelier

Un harnais Claude Code pour **concevoir** un projet (fonctionnel, maquette, technique, sécurité, performance) puis **vérifier** que le code est propre et que le besoin est rempli, quelle que soit la stack.

Atelier assemble les meilleurs standards publics ([mattpocock/skills](https://github.com/mattpocock/skills), [frontend-design](https://claude.com/plugins/frontend-design), [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance), les commandes intégrées de Claude Code) et n'ajoute du sur-mesure que là où ils laissent un trou.

> **Statut : V1 à l'essai.** `/atelier init`, les trois commandes de vérification, `/decider`, `/fini` et les garde-fous sont là ; reste à les éprouver sur un vrai projet et à [mesurer la vérification complète](docs/MESURES.md). Voir [la feuille de route de la V1](docs/ROADMAP-V1.md).

## Partis pris

- **L'humain décide, l'IA propose.** Toute décision coûteuse à défaire passe par toi.
- **Le repo est la mémoire.** Conception fonctionnelle, maquettes, technique, choix et problèmes rencontrés vivent en markdown dans le projet. Seul un index court est chargé à chaque session.
- **Coût minimal.** Les projets visent les offres gratuites ; la [stratégie](docs/COUT-MINIMAL.md) est appliquée à chaque nouveau service.
- **Sobre en tokens.** Pensé pour un abonnement Claude Pro : plafonds par agent, vérification légère par défaut, rien en parallèle sans le demander.
- **Le déterministe avant le persuasif.** Ce qui doit toujours arriver passe par un hook ou une règle de permission, pas par une consigne.
- **Des secrets utilisables, mais illisibles.** L'app lancée par Claude reçoit une fausse clé, remplacée par la vraie seulement dans les requêtes vers les sites que tu as prévus ([mise en place et limites](docs/SECURITE.md#des-secrets-utilisables-mais-illisibles)).
- **Rien de tiers sans relecture.** Les plugins externes sont figés à un commit précis dans la marketplace d'Atelier.

## Installation (une fois la V1 livrée)

```txt
/plugin marketplace add Florian-Sorin/atelier
/plugin install atelier@atelier
/atelier init
```

## Contenu du repo

| Dossier | Rôle |
| --- | --- |
| `.claude-plugin/` | Manifeste du plugin et marketplace (avec les plugins tiers figés) |
| `skills/` | Commandes `/atelier`, `/verifier-qualite`, `/verifier-besoin`, `/verifier-complet`, `/decider`, `/fini` et la skill de fond `cout-minimal` |
| `agents/` | Sous-agents en lecture seule : qualite et besoin, les deux axes de la vérification |
| `hooks/` | Garde-fous déterministes (scripts Node sans dépendance) |
| `bin/` | `atelier.mjs` (installation, état et secrets) et `with-app.mjs` (lance l'app le temps d'une vérification), en Node sans dépendance |
| `templates/` | Fichiers créés dans un projet par `/atelier init` : index, docs, modèle d'ADR, bloc `CLAUDE.md` |
| `schemas/` | Schéma JSON d'`atelier.json` ([exemple](atelier.example.json)) |
| `tests/` | Tests des scripts (`npm test`, Node 20 ou plus), puis des hooks |
| `evals/` | Scénarios pièges, au format de `claude plugin eval` ([mesures](docs/MESURES.md)) |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [feuille de route](docs/ROADMAP-V1.md), [stratégie de coût minimal](docs/COUT-MINIMAL.md), [sécurité](docs/SECURITE.md), [mesures](docs/MESURES.md) |

## Licence

[MIT](LICENSE). Certains fichiers viennent de projets tiers : voir [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
