---
name: verifier
description: Vérifie le travail en cours sur deux axes séparés, la qualité du code et le besoin (critères d'acceptation). Léger par défaut (qualité du diff), « besoin » pour les critères, « complet » pour les deux. À lancer en fin de tâche ou à la demande.
argument-hint: "[besoin|complet] [référence git]"
---

# /verifier

Arguments reçus : « $ARGUMENTS ».

Une seule commande, deux axes qu'on ne mélange pas : la **qualité** (agent `atelier:qualite`) et le **besoin** (agent `atelier:besoin`). Tu orchestres, tu ne juges pas toi-même et tu ne corriges rien.

## 1. Choisir le mode

| Argument | Axes | Agents |
| --- | --- | --- |
| aucun | qualité du diff (léger) | qualite |
| `besoin` | critères d'acceptation | besoin |
| `complet` | les deux | qualite et besoin, lancés ensemble dans un même message |

Un autre mot que `besoin` ou `complet` est la référence git de départ. Le mode complet coûte deux contextes : ne le choisis pas de toi-même, seulement si l'utilisateur le demande.

## 2. Préparer chaque axe

**Qualité.** Détermine la commande du diff, sans la lancer toi-même au-delà de `git status --short` :
- référence donnée : `git diff <ref>...HEAD` ;
- sinon, s'il y a des changements non commités : `git diff HEAD` (signale aussi les fichiers nouveaux non suivis) ;
- sinon : `git diff HEAD~1...HEAD`.

Si le diff est vide, dis-le et arrête cet axe.

**Besoin.** Vérifie que `atelier/docs/fonctionnel.md` contient des critères `C-NN`. Sinon, n'ouvre pas l'agent : dis qu'il faut d'abord écrire les critères avec `/grill-with-docs`. Si `atelier.json` a un bloc `app`, donne à l'agent le lanceur : `node "${CLAUDE_SKILL_DIR}/../../bin/with-app.mjs"` avec `--check e2e` ou `--path /…`.

## 3. Lancer

Lance chaque agent avec l'outil Agent, un message court : la commande du diff ou la liste des critères, et le lanceur s'il existe. Rien d'autre : l'agent lit lui-même ce dont il a besoin.

## 4. Rendre un seul rapport

Recopie les rapports sans les fusionner ni les reclasser, sous `## Qualité` puis `## Besoin`. Ajoute une seule ligne de synthèse : le verdict le plus sévère, et le constat le plus grave de chaque axe.

Si un agent n'a pas rendu le format attendu (verdict, périmètre, ligne « Non vérifié »), dis-le au lieu de compléter à sa place.

Termine en proposant de corriger les constats bloquants et importants, sans commencer avant la réponse de l'utilisateur.
