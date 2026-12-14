# Atelier — Architecture v1

Version figée le 14 décembre 2026. La version de travail vit dans un doc Claude ; ce fichier est mis à jour à chaque jalon.

## Vision

Atelier est un harnais Claude Code personnel, indépendant de toute stack, qui t'aide à bien concevoir un projet (fonctionnel, maquette, technique, sécurité, performance) puis à vérifier que le code est propre et que le besoin est rempli. Il assemble les meilleurs standards publics et n'ajoute du sur-mesure que là où ils laissent un trou.

**Ce qu'Atelier n'est pas**

- Pas une usine autonome : l'IA propose et exécute, tu décides de tout ce qui engage le projet.
- Pas une app ni un service : des fichiers markdown, des scripts et un plugin Claude Code.
- Pas lié à une stack : les connaissances propres à une stack vivent dans des profils optionnels.
- Pas une source de coûts : tout passe par ton abonnement Claude, sans API payante.

**Atelier est complet et autonome.** Il tient aussi la mémoire de chaque projet : cadrage, maquette, architecture, décisions et état courant vivent en markdown dans un dossier `atelier/` du projet, versionné avec le code. Une session reprend là où la précédente s'est arrêtée, sans que tu réexpliques le contexte.

## Principes

Huit principes tranchent les choix d'Atelier. En cas de conflit, le plus haut gagne.

1. **L'humain décide, l'IA propose.** Toute décision coûteuse à défaire a ton nom dessus. L'IA prépare les options, recommande et exécute, mais ne tranche pas à ta place.
2. **Le repo est la mémoire.** Ce qui compte vit en markdown versionné dans `atelier/`. Rien d'important n'existe seulement dans une conversation.
3. **Standard d'abord, sur-mesure ensuite.** On reprend une skill ou un agent public s'il existe. Le sur-mesure naît d'une friction observée, jamais d'un besoin imaginé.
4. **Coût minimal, selon [ta stratégie](https://app.notion.com/p/4009a2b2563e8110b4a1e5709eca44af).** Tout tourne sur ton abonnement Claude Pro, sans API payante. Les sous-agents utilisent Haiku ou Sonnet, et le modèle le plus fort de ton offre est réservé à la review complète. Le quota Pro est la ressource la plus rare : chaque agent a un plafond de tours, rien ne tourne en parallèle sans que tu le demandes, et la version légère d'une commande passe toujours avant la complète. Tout nouveau service ou toute nouvelle dépendance d'un projet est comparé à la stratégie avant d'être accepté.
5. **Le déterministe avant le persuasif.** Ce qui doit toujours arriver passe par un hook ou un script, pas par une consigne.
6. **Contexte frais pour juger, contexte riche pour créer.** Les sous-agents vérifient en lecture seule. La conception et la maquette restent en dialogue avec toi, dans le fil principal.
7. **Agnostique par défaut.** Le cœur ne connaît aucune stack. Un projet déclare ses commandes de test, de lint et de build dans un petit fichier `atelier.json`, et un profil (web, mobile, script…) ajoute les standards de sa plateforme.
8. **Rien de tiers sans relecture.** Les plugins externes sont figés à une version. Une mise à jour passe par une PR que tu relis, parce qu'une skill tierce tourne avec tes droits.

## Le cycle : concevoir, puis vérifier

Atelier couvre cinq angles de conception avant le code et deux vérifications après. Chaque angle a une commande, s'appuie sur un standard quand il existe, et produit un fichier court dans le dossier atelier/ du projet.

| Étape | Question posée | Commande | Standard réutilisé | Sortie |
| --- | --- | --- | --- | --- |
| Fonctionnel | Quel problème, pour qui, quelle V1, quels non-objectifs ? | `/cadrer` | `grill-me` (mattpocock) | Parcours et critères d'acceptation testables |
| Maquette | À quoi ressemblent les écrans clés ? | `/maquette` | frontend-design, Modern Web Guidance (profil web) | Prototype jetable + tokens de design |
| Technique | Quelle architecture, quelles données, quels services ? | `/archi` | `codebase-design`, `domain-modeling` (mattpocock) | Architecture + choix vérifiés contre la stratégie coût |
| Sécurité | Qu'est-ce qui peut mal tourner, et qui peut voir quoi ? | `/menaces` | Guides sécurité de Modern Web Guidance (web) | Modèle de menaces léger + checklist |
| Performance | Quel budget, mesuré comment ? | `/budget-perf` | Core Web Vitals de Modern Web Guidance (web) | Budget chiffré et commande de mesure |
| Vérif qualité | Le code est-il propre, sûr et rapide ? | `/verifier` | `code-review` (mattpocock), `/security-review` de Claude Code | Rapport unique, constats par gravité |
| Vérif besoin | Le produit fait-il ce qui était promis ? | `/verifier` | `create-verification-skill` (pstack) | Critère par critère : tenu, partiel ou absent, avec preuve |

Une commande d'entrée, `/atelier`, regarde où en est le projet et propose l'étape suivante. Tu peux sauter une étape d'un mot : un script d'un soir n'a pas besoin de maquette.

## Mémoire du projet et décisions

Atelier garde une trace écrite de la conception fonctionnelle, des maquettes, de la technique, de tes choix et des problèmes rencontrés. Pour ménager le quota Pro, un seul fichier court est chargé à chaque session : `atelier/INDEX.md`. Il dit où en est le projet et quel fichier lire selon la tâche ; le reste se lit à la demande.

La conception d'une nouvelle fonctionnalité passe par `/grill-with-docs` (mattpocock), qui pose les questions une par une et écrit au fil de l'eau le vocabulaire dans `GLOSSARY.md` et les décisions structurantes dans `docs/adr/`. Atelier garde ces emplacements standards, parce que d'autres skills de mattpocock (`tdd`, `diagnosing-bugs`…) les lisent.

```txt
mon-projet/
├── CLAUDE.md              # bloc Atelier de 8 lignes qui importe atelier/INDEX.md
├── atelier.json           # profil, commandes autorisées, fichiers secrets
├── GLOSSARY.md            # vocabulaire du domaine (grill-with-docs)
├── docs/adr/              # décisions structurantes, une par fichier (grill-with-docs, /decider)
└── atelier/
    ├── INDEX.md           # seul fichier chargé à chaque session, 50 lignes max
    └── docs/
        ├── fonctionnel.md # problème, parcours, V1, non-objectifs, critères d'acceptation
        ├── maquettes.md   # écrans clés, tokens, composants, accessibilité
        ├── technique.md   # architecture, données, services et coût, sécurité, performance
        ├── decisions.md   # registre de tous tes choix, datés, avec le pourquoi (ajout seul)
        └── problemes.md   # symptôme, cause, correctif, règle (ajout seul)
```

Les trois documents de conception décrivent le présent et se réécrivent. Les deux registres, `decisions.md` et `problemes.md`, ne font que s'allonger : on ne réécrit jamais une ligne, on en ajoute une qui cite l'ancienne.

**Trois niveaux de choix.** Seul le premier te sollicite.

| Niveau | Quand | Qui tranche | Trace |
| --- | --- | --- | --- |
| Décision | Plus d'une journée à défaire, sécurité, données personnelles, argent, nouvelle dépendance ou nouveau service, changement de périmètre | Toi, sur une carte à choix multiples avec la recommandation de l'IA après les options | Une ADR dans `docs/adr/`, immuable une fois acceptée, et sa ligne dans `decisions.md` |
| Délégation | Réversible et local à la tâche en cours | L'IA, sous ton contrôle après coup | Une ligne dans « Depuis ta dernière visite » de l'index, puis dans `decisions.md` si tu la confirmes |
| Trivial | Noms, formatage, détails internes | L'IA | Aucune |

Quand l'IA bute sur une décision en plein travail, elle écrit la carte, continue le travail indépendant, et `/atelier` te présente les cartes en attente à ta prochaine session.

**La boucle d'apprentissage.** À la fin d'une tâche, `/fini` ajoute à `problemes.md` chaque problème qui a coûté plus de 15 minutes ou qui pourrait revenir : symptôme, cause, correctif et règle, en six lignes au plus. Une règle n'entre dans les « Leçons actives » de l'index qu'avec ton accord, dix au plus. Une leçon utile dans deux projets remonte dans Atelier lui-même.

## Standards repris

Atelier installe quatre sources externes et en emprunte une cinquième. Le mode d'intégration dépend de la confiance qu'on peut accorder à chaque source et du besoin de la modifier.

| Source | Ce qu'Atelier prend | Ce qu'il laisse | Intégration |
| --- | --- | --- | --- |
| [mattpocock/skills](https://github.com/mattpocock/skills) | `grill-me` et `grilling` (cadrage), `tdd`, `code-review` sur deux axes (spec et qualité), `diagnosing-bugs`, `domain-modeling`, `codebase-design`, `prototype`, `handoff`, `retro`, `writing-for-agents` | `triage` et `to-tickets`, qui supposent un suivi par tickets ; le routeur `ask-matt`, remplacé par `/atelier` | Plugin Claude Code, version figée |
| [frontend-design](https://claude.com/plugins/frontend-design) (Anthropic) | Direction visuelle et UI de qualité production pour les maquettes | Rien | Plugin officiel, version figée |
| [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance) (équipe Chrome) | Plus de 200 guides : CSS, accessibilité, sécurité, Core Web Vitals, compatibilité Baseline ; `legacy-scan` | Tout ce qui sort du web | Plugin, activé seulement par le profil web |
| Claude Code (intégré) | `/security-review`, `/code-review`, `/simplify` | Rien | Déjà présents, appelés par `/verifier` |
| [pstack](https://flaviocopes.com/pstack) (Lauren Tan, pour Cursor) | `create-verification-skill`, `blast-radius`, l'idée de `/interrogate` (review qui n'édite jamais), le principe « vérifier l'artefact réel, pas seulement le build » | Les playbooks liés à Cursor et le routage multi-modèles | Copie sélective dans Atelier, avec mention de la source : le portage Claude [pstack-claude](https://github.com/michael-denyer/pstack-claude) est non officiel |

Les recouvrements sont tranchés une fois pour toutes : la review de code passe par `code-review` de mattpocock, la sécurité par `/security-review` complété de l'agent sécurité d'Atelier, et le cadrage par `grill-me`.

## Sous-agents

Atelier a six sous-agents. Chacun existe pour un contexte frais ou un périmètre d'outils étroit, et tous jugent sans écrire dans le code. La conception reste dans le fil principal, parce qu'elle demande un dialogue avec toi.

| Agent | Mission | Outils | Modèle | Plafond | Déclenché par |
| --- | --- | --- | --- | --- | --- |
| besoin | Confronte le produit aux critères d'acceptation, critère par critère, en lançant l'app ou les tests quand c'est possible | Read, Grep, Glob, Bash (commandes d'`atelier.json` seulement) | Sonnet | 15 tours | `/verifier` complet |
| qualite | Relit le diff avec la discipline de `code-review` et `/simplify` préchargée ; ne lance aucun sous-agent | Read, Grep, Glob, Bash (tests et lint seulement) | Sonnet en léger, le plus fort de ton offre en complet | 15 tours | `/verifier` |
| securite | Secrets, authentification, injections, accès aux données, dépendances ; s'appuie sur `/security-review` | Read, Grep, Glob, Bash (audit seulement) | Sonnet | 15 tours | `/verifier` complet, `/menaces` |
| perf | Mesure contre le budget de `/budget-perf` (Lighthouse en web, temps et mémoire ailleurs) | Read, Grep, Glob, Bash (mesures seulement) | Haiku | 10 tours | `/verifier` complet |
| eclaireur | Explore un code ou un repo externe et rend une synthèse | Read, Grep, Glob, WebFetch, WebSearch | Haiku | 10 tours | `/archi`, à la demande |
| veille | Repère les nouvelles pratiques IA et propose des mises à jour d'Atelier | WebFetch, WebSearch, lecture du repo Atelier | Sonnet | 25 tours | Une fois par semaine, et `/veille` |

**Le contrat de sortie.** Chaque agent rend le même format, vérifié par un hook : un verdict (OK, à corriger ou bloquant), des constats `fichier:ligne` avec gravité et confiance, et une ligne « Non vérifié » obligatoire. Un « OK » sans périmètre déclaré ne vaut rien.

**Le cloisonnement.** Chaque agent est limité à son rôle par trois verrous, du plus fiable au moins fiable :

1. **Liste blanche d'outils** (`tools` dans l'agent). Aucun vérificateur n'a Write, Edit, Agent ou Skill : il ne peut ni modifier le code, ni lancer d'autres agents, ni charger d'autres skills. Ce verrou fonctionne dans un plugin.
2. **Un hook role-guard au niveau du plugin.** Les hooks déclarés dans un agent sont ignorés quand l'agent vient d'un plugin, mais les hooks du plugin s'exécutent dans les sous-agents et reçoivent le nom de l'agent (`agent_type`). Un seul script autorise à chaque rôle les commandes exactes d'`atelier.json` et refuse les enchaînements (`;`, `&&`, `|`, `>`).
3. **Des plafonds** : `maxTurns` et `effort` par agent, pour qu'un agent qui tourne en rond ne vide pas le quota.

Les skills tierces qui lancent leurs propres sous-agents, comme `code-review` de mattpocock, sont appelées depuis le fil principal par `/verifier complet`, jamais depuis un agent : un sous-agent peut en lancer d'autres jusqu'à trois niveaux, et le coût se multiplierait.

**La veille en détail.** Chaque semaine, une tâche planifiée dans le cloud lance l'agent veille. Il lit une liste de sources tenue dans le repo : changelog de Claude Code, docs d'Anthropic, nouvelles versions des plugins figés, annuaires de skills, quelques auteurs suivis. Il compare avec ce qu'Atelier utilise et ouvre au plus une PR, qui contient :

- un rapport court : ce qui a changé, ce qui vaut le coup, ce qui ne le vaut pas et pourquoi ;
- les mises à jour de versions des plugins, avec leur changelog à relire ;
- au plus deux propositions de skill ou de règle, chacune avec sa source.

Il n'installe ni ne fusionne rien. Une semaine sans nouveauté utile ne produit aucune PR, pour ne pas consommer ton attention pour rien.

## Skills et commandes sur-mesure

Atelier ajoute dix commandes et deux skills de fond. Chaque commande orchestre des standards au lieu de les réécrire.

| Commande | Rôle | Appelle | Lancée par |
| --- | --- | --- | --- |
| `/atelier` | Fait le point sur le projet et propose l'étape suivante | Lecture des fichiers du projet | Toi |
| `/cadrer` | Problème, cible, V1, non-objectifs, critères d'acceptation testables | `grill-me` | Toi seul |
| `/maquette` | Écrans clés, tokens, prototype jetable | frontend-design, `prototype`, Modern Web Guidance | Toi seul |
| `/archi` | Architecture, données, services ; chaque service comparé à la stratégie coût | `codebase-design`, `domain-modeling`, agent eclaireur | Toi seul |
| `/menaces` | Modèle de menaces en une page : actifs, acteurs, scénarios, parades | Agent securite | Toi seul |
| `/budget-perf` | Budget chiffré et commande de mesure inscrite dans `atelier.json` | Modern Web Guidance (web) | Toi seul |
| `/verifier` | Léger par défaut : le diff seul, agent qualite. Complet sur demande : code-review dans le fil principal, puis besoin, qualite, securite et perf. Un seul rapport | Les quatre agents | Toi ou l'IA en fin de tâche |
| `/veille` | Lance la veille à la main | Agent veille | Toi |
| `/decider` | Prépare une carte de décision, écrit l'ADR dans docs/adr/ et sa ligne dans decisions.md après ton choix | Script d'index des décisions | L'IA dès qu'une décision apparaît |
| `/fini` | Clôt une tâche : met à jour l'index et la doc touchée, ajoute tes choix à decisions.md et les problèmes à problemes.md, en quelques lignes | retro (mattpocock), /verifier en version légère | Toi ou l'IA |

**Skills de fond**, invisibles dans le menu et chargées seules :

- **atelier-core** : conventions, contrat de sortie des agents, lecture d'`atelier.json`.
- **cout-minimal** : les règles de ta [stratégie coût minimal](https://app.notion.com/p/4009a2b2563e8110b4a1e5709eca44af) en version courte, avec le lien vers la page Notion comme source de vérité. La veille signale quand la page a changé.

Les commandes « Toi seul » portent `disable-model-invocation: true` : l'IA ne peut pas les lancer d'elle-même.

## Hooks et garde-fous

Neuf hooks portent les promesses d'Atelier. Ce sont des scripts Node sans dépendance, exécutés en moins d'une seconde et testés, et chaque refus dit à l'IA quoi faire à la place.

| Événement | Règle | Effet |
| --- | --- | --- |
| SessionStart | Injecte le profil, les commandes d'`atelier.json` et les règles coût | Contexte prêt au démarrage et après chaque compaction |
| PreToolUse · Bash | Bloque `rm -rf` hors du projet, `git push --force` et `git reset --hard` | Les erreurs irréversibles ne passent pas |
| PreToolUse · Bash | Tout ajout de dépendance ou de service (npm, pip, cargo, CLI cloud…) déclenche une confirmation, avec le rappel de la stratégie coût | Tu valides chaque nouvelle brique |
| PostToolUse · Write, Edit | Lance le formatage et le lint rapides déclarés dans `atelier.json` | Retour immédiat à l'IA, quelle que soit la stack |
| Stop | Code modifié depuis le dernier passage vert (marqueur posé par PostToolUse) : relance les tests rapides et bloque une fois s'ils échouent. Sans changement, rien ne tourne | L'IA finit son travail avant de rendre la main |
| SubagentStop | Vérifie le contrat de sortie des agents | Pas de « OK » sans périmètre déclaré |
| PreToolUse · Write, Edit sur docs/adr/, decisions.md et problemes.md | Refuse toute modification d'une ADR acceptée et tout ce qui n'est pas un ajout dans les deux registres ; demande ta confirmation pour passer une décision à acceptée | Toi seul valides, et une décision se remplace au lieu de se réécrire |
| PreCompact | Écrit un instantané dans l'index : tâche en cours, fichiers modifiés, dernier résultat de tests | Rien n'est perdu à la compaction |
| PreToolUse · Bash dans un sous-agent (role-guard) | Lit agent\_type et n'autorise que les commandes exactes prévues pour ce rôle ; refuse ; && \| > | Chaque agent reste dans son rôle, même livré par un plugin |

L'index du projet est chargé par un import dans `CLAUDE.md`, le mécanisme natif de Claude Code : il ne coûte aucun hook et revient après chaque compaction. Ce sont des garde-fous, pas un coffre-fort : l'historique git reste le dernier témoin.

**Permissions.** `/atelier init` ajoute aussi des règles `permissions.deny` dans les réglages Claude Code du projet : lecture des fichiers `.env*`, des clés et des dossiers de secrets. Pour ce qui doit toujours être refusé, le système de permissions est plus fiable qu'un hook.

## Structure du repo et installation

Le repo `atelier` est à la fois le plugin et sa marketplace, hébergés sur GitHub pour 0 €.

```txt
atelier/
├── .claude-plugin/
│   ├── plugin.json
│   └── marketplace.json
├── skills/            # atelier, cadrer, maquette, archi, menaces, budget-perf, verifier, decider, fini, veille, atelier-core, cout-minimal
├── agents/            # besoin, qualite, securite, perf, eclaireur, veille
├── hooks/
│   ├── hooks.json
│   └── scripts/       # Node, sans dépendance
├── templates/         # INDEX, docs du projet, modèle d'ADR, bloc CLAUDE.md
├── bin/atelier.mjs    # init, state, index des décisions
├── profiles/          # web (active Modern Web Guidance), puis d'autres au besoin
├── vendor/            # copies sélectives de pstack, avec licence et source
├── veille/
│   ├── SOURCES.md     # ce que surveille l'agent veille
│   └── VERSIONS.md    # versions figées des plugins tiers
└── tests/             # tests des hooks + scénarios des commandes
```

**Installation sur un projet**

```txt
/plugin marketplace add Florian-Sorin/atelier
/plugin install atelier@atelier
/atelier init
```

`/atelier init` crée le dossier `atelier/` à partir des templates, détecte la stack pour proposer un profil, écrit un `atelier.json` que tu valides et pose les règles de permissions.

**Dépendances figées.** Le plugin Atelier déclare mattpocock/skills, frontend-design et Modern Web Guidance comme dépendances, et sa marketplace les référence par commit exact (`sha`). Ils s'installent avec Atelier et ne bougent que quand tu acceptes une PR de la veille qui change ce commit.

## Feuille de route et questions ouvertes

Atelier avance en trois versions, chacune fermée par une porte à franchir sur un vrai projet avant la suivante.

| Version | Contenu | Porte de sortie |
| --- | --- | --- |
| V1 · Vérifier | Plugins tiers figés, dossier atelier/ et templates, /decider, /fini, `atelier.json`, `/atelier`, `/verifier` avec les agents besoin et qualite, hooks SessionStart, Bash, role-guard, PostToolUse et Stop, règles de permissions, trois scénarios pièges | Trois scénarios pièges rejoués à chaque changement d'Atelier (un bug planté, un critère non tenu, un secret exposé), tous attrapés par /verifier ; puis un vrai projet vérifié trois fois sans dépasser ton quota Pro |
| V2 · Concevoir | `/cadrer`, `/maquette`, `/archi`, `/menaces`, `/budget-perf` ; agents securite, perf et eclaireur ; profil web ; hook SubagentStop | Un projet conçu de bout en bout avec Atelier |
| V3 · Se tenir à jour | Agent veille et tâche hebdomadaire, `/veille`, skill cout-minimal reliée à Notion | Quatre semaines de veille, et au moins une PR utile fusionnée |

La V1 commence par la vérification parce qu'elle sert dès maintenant sur tes projets en cours (Mijote, Portfolio…), alors que la conception ne sert qu'au prochain projet neuf.

**Questions ouvertes**

- [ ] Le repo `atelier` est-il public ou privé ?
- [ ] Faut-il commencer par la vérification (V1 ci-dessus) ou par la conception ?
- [ ] Sur quel projet tester la V1 ?
- [ ] La veille rend-elle seulement des PR, ou aussi un résumé dans Notion ?

## Sources

- [mattpocock/skills, README](https://raw.githubusercontent.com/mattpocock/skills/HEAD/README.md)
- [A deep dive into pstack, Flavio Copes](https://flaviocopes.com/pstack)
- [pstack-claude, portage non officiel](https://github.com/michael-denyer/pstack-claude)
- [Modern Web Guidance, Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance)
- [Frontend Design, plugin Claude](https://claude.com/plugins/frontend-design)
- [Stratégie coût minimal, Notion](https://app.notion.com/p/4009a2b2563e8110b4a1e5709eca44af)
