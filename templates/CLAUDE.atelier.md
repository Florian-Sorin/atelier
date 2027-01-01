## Atelier

@atelier/INDEX.md

- La doc du projet vit dans `atelier/docs/`. Lis un fichier seulement quand la tâche le touche, d'après la table « Où trouver quoi » ci-dessus.
- Vocabulaire du domaine : `GLOSSARY.md`. Décisions : `docs/adr/`, une par fichier, seule source des choix du projet. Ne contredis jamais une décision sans le signaler.
- Langue : tout ce que l'humain lit (réponses, questions, comptes rendus, rapports des sous-agents, docs d'`atelier/`, ADR, messages de commit et de PR) est écrit dans la langue du réglage `language`, fixée par `atelier.json`. Réfléchis dans la langue de ton choix. Le code et ses identifiants suivent les conventions du projet.
- Une nouvelle fonctionnalité, ou un changement qui touchera trois fichiers ou plus, commence par `/grill-with-docs`, qui écrit la conception au lieu de la laisser dans la conversation. Pas pour un bug, un refactor ou une petite retouche.
- Commandes du projet (tests, lint, lancement de l'app) : `atelier.json`. N'en invente pas d'autres.
- Décisions : un choix long à défaire (plus d'une journée de travail, sécurité, données personnelles, argent, nouvelle dépendance ou nouveau service, changement de périmètre) passe par `/decider`, qui te le soumet. Un choix réversible et local à la tâche, fais-le et note-le en une ligne dans « Depuis ta dernière visite » de l'index.
- En fin de tâche, `/fini` lance `/verifier-qualite`, met à jour l'index, propose tes choix comme ADR et ajoute les problèmes rencontrés à `problemes.md`, en quelques lignes.

## Coût minimal

1. Chaque service vise d'abord une offre gratuite qui suffit à l'usage prévu, sans carte bancaire si possible.
2. Avant de proposer un service, une API ou une dépendance qui peut coûter, charge la skill `cout-minimal` : elle liste les offres gratuites et les signaux de sortie.
3. Un service sans offre gratuite suffisante, ou qui demande une carte bancaire, passe par `/decider`.

## Code minimal

Écris le moins de code qui répond entièrement à la demande. Avant d'écrire, lis le code concerné et arrête-toi à la première réponse qui suffit :

1. Est-ce nécessaire ? N'ajoute ni option ni fonctionnalité non demandée.
2. Le projet le fait-il déjà ? Réutilise.
3. La bibliothèque standard, la plateforme ou une dépendance déjà installée le fait-elle ?
4. Sinon, écris le minimum qui marche, sans abstraction d'avance.

Ne rogne jamais sur la validation des entrées, la gestion d'erreurs qui évite une perte de données, la sécurité, l'accessibilité ni les tests.

## Agent skills

### Issue tracker

Fichiers markdown locaux dans `.scratch/`. Voir `docs/agents/issue-tracker.md`.

### Domain docs

Single-context : `GLOSSARY.md` et `docs/adr/` à la racine. Voir `docs/agents/domain.md`.
