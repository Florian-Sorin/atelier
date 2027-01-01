---
name: fini
description: Clôt une tâche en quelques lignes : /verifier-qualite, index à jour, doc touchée à jour, choix proposés en ADR, problèmes notés. Pour « c'est fini », « on clôt », « tâche terminée », ou quand une tâche de code s'achève.
---

# /fini

Fais court : chaque étape tient en quelques lignes, et la mémoire du projet doit rester lisible d'un coup d'œil.

1. **Vérifier.** Lance `/verifier-qualite`. S'il rend « Bloquant », arrête-toi là : montre le rapport et propose la correction. La tâche n'est pas finie.
2. **Doc touchée.** Si la tâche a changé un parcours, un critère, un écran ou l'architecture, mets à jour la section concernée de `atelier/docs/fonctionnel.md`, `maquettes.md` ou `technique.md`. Ces fichiers décrivent le présent : réécris, n'empile pas. Sinon, n'y touche pas.
3. **Décisions.** Pour chaque choix de la tâche qui est long à défaire (voir `/decider`) et qui n'a pas encore d'ADR, lance `/decider`. Les choix réversibles vont en une ligne chacun dans « Depuis ta dernière visite » (au plus 5 lignes).
4. **Problèmes.** Pour chaque problème qui a coûté plus de 15 minutes ou qui pourrait revenir, ajoute une entrée à la fin de `atelier/docs/problemes.md`, au format du fichier (au plus 6 lignes). Si sa règle sert au-delà de cette tâche, recopie-la dans « Leçons actives » de l'index (au plus 10 lignes : remplace la moins utile).
5. **Index.** Mets à jour « État » de `atelier/INDEX.md` : phase, en cours, prochaine étape, décisions en attente. Retire la section « Instantané » si elle existe. L'index reste sous 50 lignes.

Réponds en cinq lignes au plus : le verdict de `/verifier-qualite`, ce que tu as mis à jour, et la prochaine étape.
