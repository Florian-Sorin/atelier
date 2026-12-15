# Stratégie de coût minimal

Atelier aide à concevoir des projets personnels qui tournent pour le prix d'un nom de domaine, environ 10 € par an au total, en restant dans les offres gratuites et en mutualisant. La skill de fond `cout-minimal` applique ces règles : tout nouveau service ou toute nouvelle dépendance payante d'un projet leur est comparé avant d'être accepté.

Hypothèses : usage personnel, moins de 10 utilisateurs par projet, pas de diffusion publique. Prix relevés en octobre 2026, à revérifier au moment de s'en servir. L'agent veille signale les offres qui ont changé.

## Règles

1. **Un seul domaine pour tous les projets**, chez un registrar au prix coûtant (Cloudflare : environ 10,50 $ par an pour un .com).
2. **Un sous-domaine par projet** (`projet.mondomaine.com`) ; le domaine racine garde le portfolio.
3. **Une seule base de données partagée**, avec un schéma par projet et une authentification commune.
4. **Hébergement gratuit** : Vercel Hobby pour les projets non commerciaux, Cloudflare Pages pour ce qui fait la promotion d'un service.
5. **L'IA passe d'abord par l'abonnement Claude** (MCP ou skill) ; une API payante seulement si c'est indispensable.
6. **Pas d'IA quand une donnée structurée existe** (JSON-LD, API publique, template).
7. **Aucun service payant sans signal réel** : un projet ne monte en gamme que s'il a de vrais utilisateurs ou un revenu en vue.

## Offres gratuites de référence

| Besoin | Service | Limite gratuite utile | Point de vigilance |
| --- | --- | --- | --- |
| DNS, domaine | Cloudflare | DNS, HTTPS et redirection d'emails gratuits | Le registrar impose son DNS |
| Hébergement d'app | Vercel Hobby | Domaine personnalisé, une tâche planifiée par jour (±59 min) | Usage commercial interdit |
| Site statique | Cloudflare Pages | Bande passante statique illimitée | — |
| Base de données et auth | Supabase | 2 projets, 500 Mo de base, 1 Go de fichiers, 5 Go de sortie par mois | Pause après 7 jours sans activité : mutualiser garde la base éveillée |
| Base séparée | Neon | 100 projets de 1 Go | Ni authentification ni stockage de fichiers |
| Fichiers lourds | Cloudflare R2 | 10 Go, sortie gratuite | — |
| Tâches à heure précise | pg_cron (Supabase) ou cron de Cloudflare Workers | 5 déclencheurs par compte (Workers) | — |
| Emails sortants | Resend | 3 000 par mois, 100 par jour, un domaine | — |
| Notifications | Web Push (PWA) | Gratuit | — |
| Cartes | MapLibre + OpenFreeMap | Gratuit, sans clé | — |
| IA hors abonnement | Gemini Flash-Lite | Quota gratuit sans carte, puis environ 0,25 $ / 1,50 $ par million de tokens (entrée / sortie) | Pas de données sensibles |

## Cas particuliers

- **Données sur l'appareil (local-first)** quand le projet le permet : ni serveur ni coût.
- **Données de santé de tiers** : leur hébergement exige un hébergeur certifié, donc un tout autre budget. Les garder sur l'appareil, sans API d'IA.
- **Script qui tourne en continu** : un Raspberry Pi consomme environ 4 W (environ 7 € d'électricité par an), contre 40 à 60 W pour un vieux PC.
- **Avant de construire**, chercher un outil libre qui fait déjà la même chose.

## Signaux qui font sortir du gratuit

- Le projet vise un revenu : il quitte Vercel Hobby et prend sans doute son propre domaine.
- La base partagée sature (500 Mo, 5 Go de sortie) ou la pause d'inactivité gêne : Supabase Pro coûte 25 $ par mois.

## Sources

- [Supabase : limites de l'offre gratuite](https://automationatlas.io/answers/supabase-free-tier-limits-2026/)
- [Neon : limites de l'offre gratuite](https://neon.com/faqs/free-plan-limits-and-quotas)
- [Vercel : usage équitable et commercial](https://vercel.com/docs/limits/fair-use-guidelines)
- [Vercel : tâches planifiées sur Hobby](https://vercel.com/docs/cron-jobs/usage-and-pricing)
- [Cloudflare : prix du .com](https://domainoffer.net/tld/com/cloudflare)
- [Cloudflare Workers : limites](https://developers.cloudflare.com/workers/platform/limits/)
- [Resend : offre gratuite](https://automationatlas.io/answers/resend-free-tier-explained-2026/)
- [Gemini : tarifs de l'API](https://geotoolbox.ai/blog/gemini-api-pricing.md)
- [OpenFreeMap](https://openfreemap.org)
