---
name: decider
description: Soumet une décision longue à défaire à l'utilisateur (carte à choix, recommandation après les options), puis l'écrit en ADR dans docs/adr/. Pour « il faut trancher », « on hésite entre », « quelle option ? », et dès qu'un tel choix apparaît, avant de l'appliquer.
argument-hint: "<la décision à prendre>"
---

# /decider

Décision : « $ARGUMENTS ».

Une décision va dans `docs/adr/` si elle prend plus d'une journée à défaire, touche la sécurité, des données personnelles, de l'argent, ajoute une dépendance ou un service, ou change le périmètre. Sinon, ne lance pas cette commande : fais le choix et note-le en une ligne dans « Depuis ta dernière visite » de `atelier/INDEX.md`.

## 1. Préparer la carte

- Relis les ADR de `docs/adr/` dont le titre touche le sujet. Si une décision acceptée tranche déjà la question, dis-le et arrête-toi.
- Pose une seule question, avec 2 à 4 options. Pour chacune : ce qui se passe si on la choisit, en une phrase, et son coût s'il y en a un (stratégie de coût : skill `cout-minimal`).
- Donne ta recommandation **après** les options, avec sa raison en une phrase, pour ne pas orienter la lecture.
- Utilise l'outil AskUserQuestion s'il est disponible, sinon pose la question dans ta réponse. Attends la réponse : n'applique rien avant.

## 2. Écrire l'ADR

Après le choix :

1. Numéro : le plus grand `NNNN` de `docs/adr/` plus un, sur quatre chiffres. Nom : `docs/adr/NNNN-titre-court.md`, en minuscules et tirets.
2. Pars du modèle `${CLAUDE_SKILL_DIR}/../../templates/adr/0000-modele.md`. `status: accepted`, `date` du jour, `decided_by` : le nom de `git config user.name`.
3. Le corps tient en un à trois phrases : le contexte, l'option choisie et pourquoi. Ajoute « Options considérées » seulement si les options écartées aideront à relire la décision plus tard.
4. Si elle en remplace une autre, cite-la, puis passe l'ancienne à `status: superseded by ADR-NNNN`, sans toucher au reste.
5. Un hook demande à l'utilisateur de confirmer l'écriture : c'est voulu.
6. Si la décision venait de « Depuis ta dernière visite », retire sa ligne de l'index.

Réponds en une ligne : le titre de l'ADR et son chemin.
