---
name: verifier-complet
description: Vérification complète avant une mise en production, sur les deux axes à la fois (qualité du diff et critères d'acceptation), un agent par axe. Coûte deux contextes : seulement à la demande de l'utilisateur.
argument-hint: "[référence git de départ]"
disable-model-invocation: true
---

# /verifier-complet

Argument : « $ARGUMENTS ».

Les deux vérifications de `/verifier-qualite` et `/verifier-besoin`, lancées ensemble. Tu orchestres : tu ne juges pas toi-même et tu ne corriges rien.

1. **Préparer la qualité.** Si l'argument est une référence git, la commande du diff est `git diff <ref>...HEAD`. Sinon : `git diff HEAD` s'il y a des changements non commités (avec la liste des fichiers non suivis), ou `git diff HEAD~1...HEAD`. Un diff vide supprime cet axe.
2. **Préparer le besoin.** Lis les critères `C-NN` de `atelier/docs/fonctionnel.md`. Sans critère, supprime cet axe et dis qu'il faut les écrire avec `/grill-with-docs`. Si `atelier.json` a un bloc `app`, le lanceur est `node "${CLAUDE_SKILL_DIR}/../../bin/with-app.mjs"`, avec `--check e2e` ou `--path /…`.
3. **Lancer.** Dans un même message, lance `atelier:qualite` (la commande du diff) et `atelier:besoin` (les critères et le lanceur), chacun avec un message court.
4. **Un seul rapport.** Recopie les deux rapports sans les fusionner ni les reclasser, sous `## Qualité` puis `## Besoin`. Ajoute une ligne de synthèse : le verdict le plus sévère, et le constat le plus grave de chaque axe. Signale un rapport qui n'a pas le format attendu au lieu de le compléter.

Termine en proposant de corriger les constats bloquants et importants, sans commencer avant la réponse de l'utilisateur.

En V2, les agents securite et perf s'ajoutent à cette commande.
