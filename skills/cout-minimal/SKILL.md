---
name: cout-minimal
description: Stratégie de coût minimal d'Atelier. À charger avant de proposer un service, une API, un hébergement ou une dépendance qui peut coûter, ou quand l'utilisateur demande « combien ça coûte ? », « c'est gratuit ? », « quel hébergement ? ».
user-invocable: false
---

# Coût minimal

Le détail, avec le tableau des offres gratuites et leurs limites, est dans `${CLAUDE_SKILL_DIR}/../../docs/COUT-MINIMAL.md`. Lis-le seulement pour le besoin en cause.

Pour chaque service ou dépendance envisagé :

1. Le projet ou la plateforme le fait-il déjà ? Alors rien à ajouter.
2. Sinon, prends l'offre du tableau qui couvre le besoin, et vérifie sa limite gratuite contre l'usage prévu (`atelier/docs/technique.md`, section services).
3. Les prix datent : revérifie la limite sur la page officielle du service avant de la présenter comme sûre, et date ta source.
4. Écris le choix dans le tableau des services de `technique.md` : service, offre, limite, coût prévu, signal de sortie.
5. Un service payant, une carte bancaire demandée, ou une limite qui serait atteinte : arrête-toi et passe par `/decider`, avec l'option gratuite la plus proche parmi les choix.
