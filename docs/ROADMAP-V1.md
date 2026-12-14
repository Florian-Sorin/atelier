# Feuille de route de la V1 · Vérifier

La V1 rend Atelier utile tout de suite sur des projets existants : vérifier la qualité du code et l'adéquation au besoin, avec une mémoire de projet minimale et des garde-fous.

## Porte de sortie

1. Trois scénarios pièges rejoués à chaque changement d'Atelier (un bug planté, un critère non tenu, un secret exposé), tous attrapés par `/verifier`.
2. Puis un vrai projet vérifié trois fois sans dépasser le quota Claude Pro.

## Lots

- [x] Squelette : manifeste, marketplace avec plugins tiers figés, licence, architecture
- [x] Templates : `atelier/INDEX.md`, `atelier/docs/` (fonctionnel, maquettes, technique, decisions, problemes), modèle d'ADR, bloc `CLAUDE.md`
- [x] `atelier.json` : schéma JSON, exemple, commandes sans enchaînement
- [ ] `bin/atelier.mjs` : `init`, `state`, index des décisions
- [ ] Skills de fond : `atelier-core`, `cout-minimal`
- [ ] Intégration de `/grill-with-docs` (mattpocock) comme porte d'entrée de toute nouvelle fonctionnalité
- [ ] Commandes : `/atelier`, `/verifier` (léger et complet), `/decider`, `/fini`
- [ ] Agents : `besoin`, `qualite` (outils en liste blanche, `maxTurns`, `effort`)
- [ ] Hooks : SessionStart, Bash (commandes dangereuses, nouvelles dépendances), role-guard, PostToolUse, Stop, décisions, PreCompact
- [ ] Règles `permissions.deny` posées par `/atelier init`
- [ ] Tests des hooks (entrée JSON → décision attendue)
- [ ] Trois scénarios pièges dans `tests/scenarios/`
