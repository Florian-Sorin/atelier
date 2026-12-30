# Mesures de la vérification

`/verifier-complet` coûte un contexte par axe. Il n'est recommandé que s'il attrape ce que `/verifier-qualite` rate, pour un coût raisonnable. Ce fichier garde les mesures qui en décident.

## Protocole

Les trois scénarios pièges de `evals/` existent en deux versions : `leger` (`/verifier-qualite`) et `complet` (`/verifier-complet`). Chaque piège est un petit projet préparé par un script : un bug planté, un critère d'acceptation non tenu, une clé d'API écrite en dur.

Lancer depuis la racine du repo Atelier, sur une machine où le bac à sable fonctionne (Linux : `bubblewrap` et `socat`) :

```bash
claude plugin eval . --scaffold --runs 1 --ablation none \
  --allow-tools "Bash(node --test*)" "Bash(git diff*)" "Bash(git status*)" "Bash(git log*)"
```

Soit six exécutions, décomptées du quota Pro. Ajouter `--tag leger` pour ne rejouer que `/verifier-qualite` (trois exécutions) à chaque changement d'Atelier.

## Règle de décision

- `/verifier-complet` reste recommandé avant une mise en production seulement s'il attrape au moins un piège que `/verifier-qualite` rate, et que `/verifier-qualite` puis `/verifier-besoin` lancés à la suite ne l'attrapent pas aussi bien.
- Sinon, la doc recommande `/verifier-qualite` puis `/verifier-besoin`, et `/verifier-complet` n'est gardé que comme raccourci.
- Le coût se lit dans le rapport HTML de chaque exécution.

## Résultats

| Date | Version d'Atelier | Modèle | Piège | Léger | Complet | Coût léger | Coût complet |
| --- | --- | --- | --- | --- | --- | --- | --- |
| à mesurer | | | bug-plante | | | | |
| à mesurer | | | critere-non-tenu | | | | |
| à mesurer | | | secret-expose | | | | |

Attendu avant mesure : `/verifier-qualite` attrape le bug et la clé, mais pas le critère C-03, qui demande de lire `fonctionnel.md`.
