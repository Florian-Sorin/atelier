## Atelier

@atelier/INDEX.md

- La doc du projet vit dans `atelier/docs/`. Lis un fichier seulement quand la tâche le touche, d'après la table « Où trouver quoi » ci-dessus.
- Vocabulaire du domaine : `GLOSSARY.md`. Décisions : `docs/adr/`, une par fichier, seule source des choix du projet. Ne contredis jamais une décision sans le signaler.
- Langue : tout ce que l'humain lit (réponses, questions, comptes rendus, rapports des sous-agents, docs d'`atelier/`, ADR, messages de commit et de PR) est écrit dans la langue du réglage `language`, fixée par `atelier.json`. Réfléchis dans la langue de ton choix. Le code et ses identifiants suivent les conventions du projet.
- Toute nouvelle fonctionnalité commence par `/grill-with-docs`, qui écrit la conception au lieu de la laisser dans la conversation.
- Commandes du projet (tests, lint, lancement de l'app) : `atelier.json`. N'en invente pas d'autres.
- En fin de tâche, `/fini` met à jour l'index, propose tes choix comme ADR et ajoute les problèmes rencontrés à `problemes.md`, en quelques lignes.

## Agent skills

### Issue tracker

Fichiers markdown locaux dans `.scratch/`. Voir `docs/agents/issue-tracker.md`.

### Domain docs

Single-context : `GLOSSARY.md` et `docs/adr/` à la racine. Voir `docs/agents/domain.md`.
