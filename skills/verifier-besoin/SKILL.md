---
name: verifier-besoin
description: Vérifie critère par critère que le produit fait ce que promet atelier/docs/fonctionnel.md, avec l'agent besoin et des preuves (tests, app lancée). Pour « ça répond au besoin ? », « les critères sont tenus ? », « la fonctionnalité est finie ? ».
argument-hint: "[critères, par exemple C-01 C-03]"
---

# /verifier-besoin

Argument : « $ARGUMENTS ».

Tu orchestres l'agent `atelier:besoin` : tu ne juges pas toi-même et tu ne corriges rien.

1. **Les critères.** Lis la section « Critères d'acceptation » de `atelier/docs/fonctionnel.md`. S'il n'y a aucun critère `C-NN`, n'ouvre pas l'agent : dis qu'il faut d'abord les écrire avec `/grill-with-docs`, et arrête-toi. Si l'argument cite des critères, ne garde que ceux-là.
2. **L'app.** Si `atelier.json` a un bloc `app`, le lanceur est `node "${CLAUDE_SKILL_DIR}/../../bin/with-app.mjs"`, avec `--check e2e` ou `--path /…`.
3. **L'agent.** Lance `atelier:besoin` avec l'outil Agent, dans un message court : les identifiants des critères à vérifier et le lanceur s'il existe.
4. **Le rapport.** Recopie le rapport de l'agent sous `## Besoin`, sans le reformuler. S'il n'a pas le format attendu (verdict, critères, ligne « Non vérifié »), dis-le au lieu de compléter à sa place.

Termine en proposant de traiter les critères partiels ou absents, sans commencer avant la réponse de l'utilisateur.
