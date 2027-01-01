---
name: verifier-qualite
description: Relit la qualité du code modifié (bugs, failles évidentes, tests, règles du projet, simplicité) avec l'agent qualite, sur le diff seulement. Pour « relis mon code », « vérifie la qualité », « c'est propre ? », ou en fin de tâche via /fini.
argument-hint: "[référence git de départ]"
---

# /verifier-qualite

Argument : « $ARGUMENTS ».

Tu orchestres l'agent `atelier:qualite` : tu ne juges pas toi-même et tu ne corriges rien.

1. **Le diff.** Si l'argument est une référence git (branche, commit, `HEAD~N`), la commande est `git diff <ref>...HEAD`. Sinon, l'argument est du contexte, et :
   - s'il y a des changements non commités (`git status --short`) : `git diff HEAD`, plus la liste des fichiers nouveaux non suivis ;
   - sinon : `git diff HEAD~1...HEAD`.

   Si le diff est vide, dis-le et arrête-toi.
2. **L'agent.** Lance `atelier:qualite` avec l'outil Agent, dans un message court : la commande du diff, les fichiers non suivis, et le contexte donné par l'utilisateur. Rien d'autre : l'agent lit lui-même ce dont il a besoin.
3. **Le rapport.** Recopie le rapport de l'agent sous `## Qualité`, sans le reformuler. S'il n'a pas le format attendu (verdict, périmètre, ligne « Non vérifié »), dis-le au lieu de compléter à sa place.

Termine en proposant de corriger les constats bloquants et importants, sans commencer avant la réponse de l'utilisateur.
