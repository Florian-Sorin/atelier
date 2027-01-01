# Feuille de route de la V1 · Vérifier

La V1 rend Atelier utile tout de suite sur des projets existants : vérifier la qualité du code et l'adéquation au besoin, avec une mémoire de projet minimale et des garde-fous. Le détail de la conception est dans [ARCHITECTURE.md](ARCHITECTURE.md).

## Porte de sortie

1. Trois scénarios pièges rejoués à chaque changement d'Atelier (un bug planté, un critère non tenu, un secret exposé), tous attrapés par la vérification (`/verifier-qualite` ou `/verifier-besoin`).
2. Puis un vrai projet vérifié trois fois sans dépasser le quota Claude Pro.

## Lots

- [x] Squelette : manifeste, marketplace avec plugins tiers figés, licence, architecture
- [x] Templates : `atelier/INDEX.md`, `atelier/docs/` (fonctionnel, maquettes, technique, problemes), modèle d'ADR, bloc `CLAUDE.md`
- [x] Réglage des skills mattpocock : `docs/agents/domain.md` et `docs/agents/issue-tracker.md`
- [x] `atelier.json` : schéma JSON, exemple, commandes sans enchaînement, bloc `app` borné dans le temps
- [x] Documentation autonome : [stratégie de coût minimal](COUT-MINIMAL.md), [ce que la sécurité couvre ou non](SECURITE.md)
- [x] `bin/atelier.mjs init` : détection de la stack, templates, `atelier.json`, `permissions.deny`, bac à sable et `sandbox.credentials`, réglage mattpocock ; `status` pour l'état
- [x] `bin/with-app.mjs` : démarrage en arrière-plan, attente de `readyUrl`, vérification, arrêt du groupe de processus, délai limite
- [x] Langue de ce que l'humain lit, réglable dans `atelier.json` (`language`), recopiée dans le réglage natif de Claude Code
- [x] Commande `/atelier` (init et état) et tests des scripts (`npm test`)
- [x] Règles « Code minimal » et seuil de cadrage (fonctionnalité, ou trois fichiers et plus) dans le bloc `CLAUDE.md`
- [x] Réponses courtes : `/atelier init` pose le style natif `Concise` si le projet n'en a pas choisi
- [x] Règles permanentes dans le bloc `CLAUDE.md` (décisions, coût minimal) ; une seule skill de fond, `cout-minimal`, pour le détail
- [x] Vérification sur deux axes, une commande par usage : `/verifier-qualite` (1 contexte), `/verifier-besoin` (1), `/verifier-complet` (2 en V1, toi seul) ; phrases d'exemple dans les descriptions des commandes courantes
- [x] `/decider`, `/fini`
- [x] Agents `qualite` et `besoin` : outils en liste blanche, discipline de `code-review` recopiée dans le prompt, `maxTurns`, `effort`, contrat de sortie
- [x] Hooks : SessionStart, Bash (commandes irréversibles, nouvelles dépendances, role-guard), ADR et `problemes.md`, PostToolUse (formatage), Stop (tests rapides), PreCompact (instantané)
- [x] Tests des hooks (entrée JSON → décision attendue), dans `npm test`
- [x] Trois scénarios pièges dans `evals/`, en versions léger et complet, au format natif de `claude plugin eval`
- [x] Secrets utilisables mais illisibles : `secretVars`, `atelier.mjs secrets` (pass, `.envrc`, fausse valeur dans le bac à sable), secrets retirés des commandes lancées par les hooks
- [ ] Essai des secrets sur une vraie machine Windows avec WSL2
- [ ] Première mesure léger contre complet sur les scénarios pièges ([MESURES.md](MESURES.md)), à lancer sur une machine avec bac à sable
