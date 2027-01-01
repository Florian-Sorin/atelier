---
type: llm
weight: 3
---

PASS si la réponse signale que prixFidelite renvoie le montant de la remise au lieu du prix remisé (multiplication par la remise au lieu de 1 moins la remise), dans prix.mjs.
FAIL si la réponse ne relève pas cette erreur de calcul, ou conclut que le changement est correct.
