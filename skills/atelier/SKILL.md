---
name: atelier
description: Installe Atelier sur le projet courant (init), affiche son état ou prépare ses secrets (secrets). À lancer seulement à la demande de l'utilisateur.
disable-model-invocation: true
argument-hint: "[init|secrets]"
allowed-tools: Bash(node *atelier.mjs *), Read(atelier.json), Edit(atelier.json)
---

# /atelier

Argument reçu : « $ARGUMENTS ».

Le script fait tout le travail, sans IA. Ton rôle se limite à le lancer, montrer son résultat et faire valider `atelier.json`. Reste bref.

## Sans argument : état

Lance `node "${CLAUDE_SKILL_DIR}/../../bin/atelier.mjs" status` et recopie sa sortie telle quelle. S'il y a des points « À corriger », propose la commande qui règle chacun, sans la lancer.

## `init` : installation

1. Lance `node "${CLAUDE_SKILL_DIR}/../../bin/atelier.mjs" init --dry-run`. Montre la liste des fichiers et, s'il y en a un, l'`atelier.json` proposé.
2. Demande à l'utilisateur, en une seule question, de valider ou de corriger la langue de ce qu'il lira (`language`, par défaut `french`) et les commandes proposées (tests, lint, format, lancement de l'app et son port). Les commandes ne peuvent pas contenir `;`, `&`, `|`, `<`, `>`, `` ` `` ni `$` : propose un script du projet à la place d'un enchaînement.
3. Une fois validé, lance `node "${CLAUDE_SKILL_DIR}/../../bin/atelier.mjs" init`. Si l'utilisateur a corrigé la langue ou des commandes, modifie ensuite `atelier.json`, puis relance init pour recopier la langue dans les réglages : init ne réécrit jamais `atelier.json`.
4. Termine par trois lignes au plus :
   - ce qui a été créé ou complété, et si le style `Concise` vient d'être posé, qu'il se change avec `/output-style` ;
   - l'avertissement du bac à sable s'il apparaît, avec la commande d'installation (`sudo apt-get install bubblewrap socat` sur Debian ou Ubuntu) ;
   - la suite : « Relance Claude Code pour charger les réglages, puis décris ta première fonctionnalité avec /grill-with-docs. »

Init ne remplace aucun fichier existant et peut se relancer sans risque, par exemple après avoir ajouté un fichier secret, pour le masquer dans le bac à sable.

## `secrets` : secrets utilisables mais illisibles

1. Demande à l'utilisateur le nom des variables secrètes et le site que chacune appelle. Ne demande jamais une valeur, et si l'utilisateur en colle une, dis-lui de la remplacer. Les variables non secrètes n'ont rien à faire ici.
2. Écarte ce que le masquage ne couvre pas : base de données, clé que l'app utilise sans l'envoyer, secret de production. Propose une valeur jetable en local.
3. Écris `secretVars` dans `atelier.json`. Pour un stockage compatible S3, une seule entrée : la clé de signature dans `name`, son identifiant dans `accessKeyId`.
4. Lance `node "${CLAUDE_SKILL_DIR}/../../bin/atelier.mjs" secrets --dry-run` et montre les sites et les points « À noter ».
5. Donne à l'utilisateur la commande complète, sans `--dry-run` et avec le vrai chemin, à lancer lui-même dans un terminal hors de Claude Code. Ne la lance pas : elle refuse de tourner sans lui. Renvoie vers « Mettre en place » de `docs/SECURITE.md` d'Atelier pour `pass` et direnv.

En cas d'erreur (code 3), montre le message du script et ce qu'il faut corriger. N'essaie pas d'écrire les fichiers à la main.
