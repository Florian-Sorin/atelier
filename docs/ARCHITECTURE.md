# Atelier — Architecture v1

Ce fichier est la référence de la conception d'Atelier. Dernière révision : 30 décembre 2026, après la comparaison aux dépôts connus.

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
4. **Coût minimal, selon la [stratégie de coût minimal](COUT-MINIMAL.md).** Tout tourne sur ton abonnement Claude Pro, sans API payante. Les sous-agents utilisent Haiku ou Sonnet, et le modèle le plus fort de ton offre est réservé à la review complète. Le quota Pro est la ressource la plus rare : chaque agent a un plafond de tours, rien ne tourne en parallèle sans que tu le demandes, et la version légère d'une commande passe toujours avant la complète. Tout nouveau service ou toute nouvelle dépendance d'un projet est comparé à la stratégie avant d'être accepté.
5. **Le déterministe avant le persuasif.** Ce qui doit toujours arriver passe par un hook ou un script, pas par une consigne.
6. **Contexte frais pour juger, contexte riche pour créer.** Les sous-agents vérifient en lecture seule. La conception et la maquette restent en dialogue avec toi, dans le fil principal.
7. **Agnostique par défaut.** Le cœur ne connaît aucune stack. Un projet déclare ses commandes de test, de lint et de build dans un petit fichier `atelier.json`, et un profil (web, mobile, script…) ajoute les standards de sa plateforme.
8. **Rien de tiers sans relecture.** Les plugins externes sont figés à une version. Une mise à jour passe par une PR que tu relis, parce qu'une skill tierce tourne avec tes droits.

## Le cycle : concevoir, puis vérifier

Atelier couvre cinq angles de conception avant le code, puis une vérification qui répond à deux questions. Chaque angle a une commande, s'appuie sur un standard quand il existe, et produit un fichier court dans le dossier atelier/ du projet.

| Étape | Question posée | Commande | Standard réutilisé | Sortie |
| --- | --- | --- | --- | --- |
| Fonctionnel | Quel problème, pour qui, quelle V1, quels non-objectifs ? | `/cadrer` | `grill-with-docs` (mattpocock) | Parcours et critères d'acceptation testables |
| Maquette | À quoi ressemblent les écrans clés ? | `/maquette` | frontend-design, Modern Web Guidance (profil web) | Prototype jetable + tokens de design |
| Technique | Quelle architecture, quelles données, quels services ? | `/archi` | `codebase-design`, `domain-modeling` (mattpocock) | Architecture + choix vérifiés contre la stratégie coût |
| Sécurité | Qu'est-ce qui peut mal tourner, et qui peut voir quoi ? | `/menaces` | Guides sécurité de Modern Web Guidance (web) | Modèle de menaces léger + checklist |
| Performance | Quel budget, mesuré comment ? | `/budget-perf` | Core Web Vitals de Modern Web Guidance (web) | Budget chiffré et commande de mesure |
| Vérification | Le code est-il propre ? Le produit fait-il ce qui était promis ? | `/verifier-qualite`, `/verifier-besoin`, `/verifier-complet` | Les deux axes de `code-review` (mattpocock) : qualité du code et conformité à la spec, chacun dans un agent ; `create-verification-skill` (pstack) | Un seul rapport en deux parties : constats par gravité, puis critère par critère tenu, partiel ou absent, avec preuve |

**Deux axes, trois commandes.** La vérification pose deux questions séparées, comme `code-review` de mattpocock, parce qu'un même regard mélange vite les deux : la **qualité** (agent qualite, sur le diff) et le **besoin** (agent besoin, sur les critères d'acceptation de `fonctionnel.md`). Chaque usage a sa commande, visible dans le menu `/`, sans argument à retenir :

| Commande | Axes | Contextes | Quand | Lancée par |
| --- | --- | --- | --- | --- |
| `/verifier-qualite` | Qualité du diff | 1 | Après chaque tâche, lancée par `/fini` | Toi ou l'IA |
| `/verifier-besoin` | Critères d'acceptation | 1 | Quand une fonctionnalité est censée être finie | Toi ou l'IA |
| `/verifier-complet` | Qualité et besoin en V1 ; plus sécurité et performance en V2 | 2, puis 4 | Avant une mise en production | Toi seul |

`/verifier-complet` porte `disable-model-invocation: true` : l'IA ne dépense pas deux contextes sans ta demande. Il n'est recommandé qu'une fois mesuré : les scénarios pièges comparent léger et complet sur les mêmes défauts (voir Tester Atelier). S'il n'attrape pas plus que `/verifier-qualite` puis `/verifier-besoin`, il ne vaut pas son coût.

Une commande d'entrée, `/atelier`, regarde où en est le projet et propose l'étape suivante. Tu peux sauter une étape d'un mot : un script d'un soir n'a pas besoin de maquette.

## Mémoire du projet et décisions

Atelier garde une trace écrite de la conception fonctionnelle, des maquettes, de la technique, de tes choix et des problèmes rencontrés. Pour ménager le quota Pro, un seul fichier court est chargé à chaque session : `atelier/INDEX.md`. Il dit où en est le projet et quel fichier lire selon la tâche ; le reste se lit à la demande.

La conception d'une nouvelle fonctionnalité, ou d'un changement de trois fichiers et plus, passe par `/grill-with-docs` (mattpocock), qui pose les questions une par une et écrit au fil de l'eau le vocabulaire dans `GLOSSARY.md` et les décisions dans `docs/adr/`. Atelier garde ces emplacements standards, parce que d'autres skills de mattpocock (`tdd`, `diagnosing-bugs`…) les lisent. `/atelier init` fait le réglage initial que ces skills attendent (voir Structure du repo).

```txt
mon-projet/
├── CLAUDE.md              # court bloc Atelier : importe atelier/INDEX.md, fixe les règles et la langue
├── atelier.json           # profil, langue, commandes autorisées, fichiers secrets, noms des secrets utilisables
├── GLOSSARY.md            # vocabulaire du domaine (grill-with-docs)
├── docs/
│   ├── adr/               # toutes les décisions, une par fichier : seule source des choix
│   └── agents/            # réglage des skills mattpocock (domain.md, issue-tracker.md)
├── .scratch/              # specs et tickets locaux des skills mattpocock, si utilisés
└── atelier/
    ├── INDEX.md           # seul fichier chargé à chaque session, 50 lignes max
    └── docs/
        ├── fonctionnel.md # problème, parcours, V1, non-objectifs, critères d'acceptation
        ├── maquettes.md   # écrans clés, tokens, composants, accessibilité
        ├── technique.md   # architecture, données, services et coût, sécurité, performance
        └── problemes.md   # symptôme, cause, correctif, règle (ajout seul)
```

Les trois documents de conception décrivent le présent et se réécrivent. `problemes.md` ne fait que s'allonger.

**Une seule source de décisions : `docs/adr/`.** Un choix que tu veux retrouver plus tard devient une ADR d'un paragraphe, au format de `domain-modeling` enrichi d'une date et d'un auteur. `grill-with-docs`, `/decider` et `/fini` y écrivent tous, mais un hook te demande confirmation à chaque création ou acceptation : aucune décision n'entre sans toi. Une ADR acceptée ne se modifie plus ; une nouvelle la remplace et la cite. Le dossier se lit d'un coup d'œil, puisque chaque nom de fichier porte le titre de la décision.

**Trois niveaux de choix.** Seul le premier te sollicite.

| Niveau | Quand | Qui tranche | Trace |
| --- | --- | --- | --- |
| Décision | Plus d'une journée à défaire, sécurité, données personnelles, argent, nouvelle dépendance ou nouveau service, changement de périmètre | Toi, sur une carte à choix multiples avec la recommandation de l'IA après les options | Une ADR dans `docs/adr/`, immuable une fois acceptée |
| Délégation | Réversible et local à la tâche en cours | L'IA, sous ton contrôle après coup | Une ligne dans « Depuis ta dernière visite » de l'index ; elle devient une ADR si tu la confirmes |
| Trivial | Noms, formatage, détails internes | L'IA | Aucune |

Quand l'IA bute sur une décision en plein travail, elle écrit la carte, continue le travail indépendant, et `/atelier` te présente les cartes en attente à ta prochaine session.

**La boucle d'apprentissage.** À la fin d'une tâche, `/fini` ajoute à `problemes.md` chaque problème qui a coûté plus de 15 minutes ou qui pourrait revenir : symptôme, cause, correctif et règle, en six lignes au plus. Une règle n'entre dans les « Leçons actives » de l'index qu'avec ton accord, dix au plus. Une leçon utile dans deux projets remonte dans Atelier lui-même.

## Standards repris

Atelier s'appuie sur les sources ci-dessous. Le mode d'intégration dépend de la confiance qu'on peut accorder à chaque source et du besoin de la modifier.

| Source | Ce qu'Atelier prend | Ce qu'il laisse | Intégration |
| --- | --- | --- | --- |
| [mattpocock/skills](https://github.com/mattpocock/skills) | `grill-with-docs`, `grilling` et `domain-modeling` (cadrage écrit), `tdd`, la discipline de `code-review` (préchargée dans l'agent qualite, sans ses sous-agents), `diagnosing-bugs`, `codebase-design`, `prototype`, `handoff`, `retro`, `writing-for-agents` | `triage` et `to-tickets`, qui supposent un suivi par tickets ; le routeur `ask-matt`, remplacé par `/atelier` | Plugin Claude Code, version figée |
| [frontend-design](https://claude.com/plugins/frontend-design) (Anthropic) | Direction visuelle et UI de qualité production pour les maquettes | Rien | Plugin officiel, version figée |
| [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance) (équipe Chrome) | Plus de 200 guides : CSS, accessibilité, sécurité, Core Web Vitals, compatibilité Baseline ; `legacy-scan` | Tout ce qui sort du web | Plugin, activé seulement par le profil web |
| Claude Code (intégré) | `/security-review`, `/simplify` | `/code-review`, qui lance lui-même plusieurs sous-agents | Déjà présents, repris dans l'agent qualite |
| [pstack](https://flaviocopes.com/pstack) (Lauren Tan, pour Cursor) | `create-verification-skill`, `blast-radius`, l'idée de `/interrogate` (review qui n'édite jamais), le principe « vérifier l'artefact réel, pas seulement le build » | Les playbooks liés à Cursor et le routage multi-modèles | Copie sélective dans Atelier, avec mention de la source : le portage Claude [pstack-claude](https://github.com/michael-denyer/pstack-claude) est non officiel |
| [ponytail](https://github.com/DietrichGebert/ponytail) | L'idée d'écrire le moins de code possible, réduite à une courte section « Code minimal » du bloc `CLAUDE.md` | Le plugin, ses commandes et ses hooks | Reformulée, aucun fichier copié |
| [Elephant-Goldfish](https://github.com/google/elephant-goldfish-model) (Google) | L'idée de faire relire la conception par un agent qui n'a pas suivi la conversation (V2) | Le plugin et ses cinq étapes de revue | Reformulée, aucun fichier copié |

Les recouvrements sont tranchés une fois pour toutes : la review de code passe par l'agent qualite, qui précharge la discipline de `code-review` sans en lancer les sous-agents ; la sécurité par `/security-review` complété de l'agent securite ; le cadrage par `grill-with-docs`.

## Sous-agents

Atelier a sept sous-agents. Chacun existe pour un contexte frais ou un périmètre d'outils étroit, et tous jugent sans écrire dans le code. La conception reste dans le fil principal, parce qu'elle demande un dialogue avec toi.

| Agent | Mission | Outils | Modèle | Plafond | Déclenché par |
| --- | --- | --- | --- | --- | --- |
| besoin | Confronte le produit aux critères d'acceptation, critère par critère, avec les tests ou l'app lancée par `bin/with-app.mjs` | Read, Grep, Glob, Bash (commandes d'`atelier.json` et `with-app` seulement) | Sonnet | 15 tours | `/verifier-besoin` et `/verifier-complet` |
| qualite | Relit le diff avec l'axe Standards de `code-review` (règles du repo, liste d'odeurs de Fowler) et les critères de `/simplify`, écrits dans son prompt ; signale aussi les failles évidentes ; ne lance aucun sous-agent | Read, Grep, Glob, Bash (tests, lint et git en lecture seulement) | Sonnet | 15 tours | `/verifier-qualite` et `/verifier-complet` |
| securite | Secrets, authentification, injections, accès aux données, dépendances ; s'appuie sur `/security-review` | Read, Grep, Glob, Bash (audit seulement) | Sonnet | 15 tours | `/verifier-complet` (V2), `/menaces` |
| perf | Mesure contre le budget de `/budget-perf` (Lighthouse en web, temps et mémoire ailleurs) | Read, Grep, Glob, Bash (mesures seulement) | Haiku | 10 tours | `/verifier-complet` (V2) |
| relecteur | Lit `fonctionnel.md` sans la conversation qui l'a produit et liste les ambiguïtés et les manques avant le code | Read, Grep, Glob | Sonnet | 10 tours | `/cadrer`, sur demande |
| eclaireur | Explore un code ou un repo externe et rend une synthèse | Read, Grep, Glob, WebFetch, WebSearch | Haiku | 10 tours | `/archi`, à la demande |
| veille | Repère les nouvelles pratiques IA et propose des mises à jour d'Atelier | WebFetch, WebSearch, lecture du repo Atelier | Sonnet | 25 tours | Une fois par semaine, et `/veille` |

**Le contrat de sortie.** Chaque agent rend le même format, vérifié par un hook : un verdict (OK, à corriger ou bloquant), des constats `fichier:ligne` avec gravité et confiance, et une ligne « Non vérifié » obligatoire. Un « OK » sans périmètre déclaré ne vaut rien.

**Le cloisonnement.** Chaque agent est limité à son rôle par trois verrous, du plus fiable au moins fiable :

1. **Liste blanche d'outils** (`tools` dans l'agent). Aucun vérificateur n'a Write, Edit, Agent ou Skill : il ne peut ni modifier le code, ni lancer d'autres agents, ni charger d'autres skills. Ce verrou fonctionne dans un plugin.
2. **Un hook role-guard au niveau du plugin.** Les hooks déclarés dans un agent sont ignorés quand l'agent vient d'un plugin, mais les hooks du plugin s'exécutent dans les sous-agents et reçoivent le nom de l'agent (`agent_type`). Un seul script autorise à chaque rôle les commandes exactes d'`atelier.json` et refuse les enchaînements (`;`, `&&`, `|`, `>`).
3. **Des plafonds** : `maxTurns` et `effort` par agent, pour qu'un agent qui tourne en rond ne vide pas le quota.

Aucune commande d'Atelier n'appelle une skill qui lance ses propres sous-agents, comme `code-review` de mattpocock ou `/code-review` de Claude Code : un sous-agent peut en lancer d'autres jusqu'à trois niveaux, et le coût se multiplierait. L'agent qualite en reprend seulement la discipline, recopiée dans son prompt : précharger la skill lui donnerait aussi la consigne de lancer deux sous-agents. `/verifier-qualite` ouvre ainsi un seul contexte, et `/verifier-complet` un par axe.

**L'app ne bloque jamais un agent.** Une commande comme `npm run dev` ne s'arrête pas seule. L'agent besoin ne la lance donc jamais directement : `bin/with-app.mjs` démarre l'app en arrière-plan, attend que `readyUrl` réponde, lance la vérification (tests de bout en bout ou requêtes), puis arrête l'app et tout ce qu'elle a lancé. Au-delà de `timeoutSeconds`, il abandonne et l'agent note le critère comme « non vérifié ». La vérification est une clé de `commands` (`--check e2e`) ou une simple requête sur une page (`--path /`), jamais une commande libre. Codes de sortie : 0 réussi, 1 échec, 2 app pas prête, 3 configuration.

**La veille en détail.** Chaque semaine, une tâche planifiée dans le cloud lance l'agent veille. Il lit une liste de sources tenue dans le repo : changelog de Claude Code, docs d'Anthropic, nouvelles versions des plugins figés, annuaires de skills, quelques auteurs suivis. Il compare avec ce qu'Atelier utilise et ouvre au plus une PR, qui contient :

- un rapport court : ce qui a changé, ce qui vaut le coup, ce qui ne le vaut pas et pourquoi ;
- les mises à jour de versions des plugins, avec leur changelog à relire ;
- au plus deux propositions de skill ou de règle, chacune avec sa source.

Il n'installe ni ne fusionne rien. Une semaine sans nouveauté utile ne produit aucune PR, pour ne pas consommer ton attention pour rien.

## Skills et commandes sur-mesure

Atelier ajoute douze commandes et une skill de fond. Chaque commande orchestre des standards au lieu de les réécrire.

| Commande | Rôle | Appelle | Lancée par |
| --- | --- | --- | --- |
| `/atelier` | Fait le point sur le projet et propose l'étape suivante | Lecture des fichiers du projet | Toi |
| `/cadrer` | Problème, cible, V1, non-objectifs, critères d'acceptation testables ; propose une relecture par un regard neuf | `grill-with-docs`, agent relecteur | Toi seul |
| `/maquette` | Écrans clés, tokens, prototype jetable | frontend-design, `prototype`, Modern Web Guidance | Toi seul |
| `/archi` | Architecture, données, services ; chaque service comparé à la stratégie coût | `codebase-design`, `domain-modeling`, agent eclaireur | Toi seul |
| `/menaces` | Modèle de menaces en une page : actifs, acteurs, scénarios, parades | Agent securite | Toi seul |
| `/budget-perf` | Budget chiffré et commande de mesure inscrite dans `atelier.json` | Modern Web Guidance (web) | Toi seul |
| `/verifier-qualite` | Qualité du diff, un contexte | Agent qualite | Toi ou l'IA, et `/fini` |
| `/verifier-besoin` | Critères d'acceptation, critère par critère, un contexte | Agent besoin, `with-app` | Toi ou l'IA |
| `/verifier-complet` | Les deux axes dans un seul rapport, puis securite et perf en V2 | Agents qualite et besoin | Toi seul |
| `/veille` | Lance la veille à la main | Agent veille | Toi |
| `/decider` | Prépare une carte de décision, écrit l'ADR dans docs/adr/ après ton choix | Modèle d'ADR | L'IA dès qu'une décision apparaît |
| `/fini` | Clôt une tâche : lance `/verifier-qualite`, met à jour l'index et la doc touchée, propose tes choix comme ADR et ajoute les problèmes à problemes.md, en quelques lignes | `/verifier-qualite`, `/decider` | Toi ou l'IA |

**Règles permanentes et skill de fond.** Une skill « chargée seule » ne se charge pas toujours : dans un test publié, une skill installée sans hook ne s'est jamais activée en dix sessions. Ce qui doit toujours s'appliquer va donc dans le bloc `CLAUDE.md` du projet, chargé à chaque session : conventions, niveaux de décision, langue, code minimal et les trois règles de coût. Le contrat de sortie des agents vit dans chaque agent. Il reste une seule skill de fond :

- **cout-minimal** : le détail de la [stratégie de coût minimal](COUT-MINIMAL.md), avec le tableau des offres gratuites. Le bloc `CLAUDE.md` dit quand la charger (nouveau service ou dépendance qui peut coûter), et le hook des nouvelles dépendances le rappelle. La veille signale les offres gratuites qui ont changé.

Les commandes « Toi seul » portent `disable-model-invocation: true` : l'IA ne peut pas les lancer d'elle-même.

**Phrases ou commandes.** Une skill se lance par sa commande ou par une phrase : écrire « vérifie que ça répond au besoin » suffit, si sa description le prévoit. Les descriptions des commandes d'usage courant donnent donc des phrases d'exemple. La phrase est pratique mais moins sûre, car l'IA l'interprète ; la commande est exacte. Ce qui coûte cher ou modifie l'installation (`/verifier-complet`, `/atelier init`) ne se lance que par sa commande.

## Hooks et garde-fous

Neuf hooks portent les promesses d'Atelier ; la V1 en livre sept, SubagentStop et le contrôle du contrat de sortie arrivent en V2. Ce sont des scripts Node sans dépendance, exécutés en moins d'une seconde et testés, et chaque refus dit à l'IA quoi faire à la place.

| Événement | Règle | Effet |
| --- | --- | --- |
| SessionStart | Vérifie que le bac à sable tourne et que l'index reste sous 50 lignes ; signale sinon | Les protections annoncées sont bien actives |
| PreToolUse · Bash | Bloque `rm -rf` hors du projet, `git push --force` et `git reset --hard` | Les erreurs irréversibles ne passent pas |
| PreToolUse · Bash | Tout ajout de dépendance ou de service (npm, pip, cargo, CLI cloud…) déclenche une confirmation, avec le rappel de la stratégie coût | Tu valides chaque nouvelle brique |
| PostToolUse · Write, Edit | Lance le formatage déclaré dans `atelier.json` sur le fichier écrit ; le lint complet passe par l'agent qualite | Retour immédiat à l'IA, quelle que soit la stack |
| Stop | Code modifié depuis le dernier passage vert (marqueur posé par PostToolUse) : relance les tests rapides et bloque une fois s'ils échouent. Sans changement, rien ne tourne | L'IA finit son travail avant de rendre la main |
| SubagentStop | Vérifie le contrat de sortie des agents | Pas de « OK » sans périmètre déclaré |
| PreToolUse · Write, Edit sur docs/adr/ et problemes.md | Demande ta confirmation pour toute nouvelle ADR ou tout passage à acceptée ; refuse toute modification d'une ADR acceptée et tout ce qui n'est pas un ajout dans problemes.md | Toi seul valides, et une décision se remplace au lieu de se réécrire |
| PreCompact | Écrit un instantané dans l'index : tâche en cours, fichiers modifiés, dernier résultat de tests | Rien n'est perdu à la compaction |
| PreToolUse · Bash dans un sous-agent (role-guard) | Lit agent\_type et n'autorise que les commandes exactes prévues pour ce rôle ; refuse ; && \| > | Chaque agent reste dans son rôle, même livré par un plugin |

Les hooks ne font rien dans un projet sans `atelier.json` : installer le plugin ne change pas tes autres projets. Ils ne laissent rien dans le dépôt, sauf l'instantané de compaction dans l'index ; leur état de session vit dans le dossier temporaire.

L'index du projet est chargé par un import dans `CLAUDE.md`, le mécanisme natif de Claude Code : il ne coûte aucun hook et revient après chaque compaction. Ce sont des garde-fous, pas un coffre-fort : l'historique git reste le dernier témoin.

**Secrets.** `/atelier init` pose deux protections complémentaires : des règles `permissions.deny` pour l'outil Read et le bac à sable Bash dans `.claude/settings.json` (versionné), et les fichiers secrets masqués aux commandes comme `cat`, `grep -r` ou un script (`sandbox.credentials`) dans `.claude/settings.local.json`, parce que ce réglage attend des chemins absolus propres à la machine. Le bac à sable n'est pas une frontière de sécurité, et certains cas restent exposés : [SECURITE.md](SECURITE.md) les liste.

Quand l'app a besoin d'un secret, `secretVars` d'`atelier.json` en donne le nom et les sites. La valeur vit dans `pass`, `.envrc` la charge, et le bac à sable en montre une fausse à Claude et à l'app qu'il lance ([détail](SECURITE.md#des-secrets-utilisables-mais-illisibles)). La mise en place (`atelier.mjs secrets`) est réservée à un humain devant son terminal, parce qu'elle touche aux réglages personnels et que Claude peut modifier `atelier.json`.

## Structure du repo et installation

Le repo `atelier` est à la fois le plugin et sa marketplace, hébergés sur GitHub pour 0 €.

```txt
atelier/
├── .claude-plugin/
│   ├── plugin.json
│   └── marketplace.json
├── skills/            # atelier, cadrer, maquette, archi, menaces, budget-perf, verifier-qualite, verifier-besoin, verifier-complet, decider, fini, veille, cout-minimal
├── agents/            # besoin, qualite, securite, perf, relecteur, eclaireur, veille
├── hooks/
│   ├── hooks.json
│   └── scripts/       # Node, sans dépendance
├── templates/         # INDEX, docs du projet, modèle d'ADR, bloc CLAUDE.md, réglage mattpocock
├── bin/
│   ├── atelier.mjs    # init (templates, réglages, bac à sable, réglage mattpocock), status, secrets
│   └── with-app.mjs   # lance l'app, attend qu'elle réponde, vérifie, l'arrête
├── schemas/           # schéma JSON d'atelier.json
├── docs/              # architecture, coût minimal, sécurité, feuille de route
├── profiles/          # web (active Modern Web Guidance), puis d'autres au besoin
├── vendor/            # copies sélectives de pstack, avec licence et source
├── veille/SOURCES.md  # ce que surveille l'agent veille
├── evals/             # scénarios pièges, au format de claude plugin eval
└── tests/             # tests des scripts et des hooks
```

**Installation sur un projet**

```txt
/plugin marketplace add Florian-Sorin/atelier
/plugin install atelier@atelier
/atelier init
```

`/atelier init` crée le dossier `atelier/` à partir des templates, détecte la stack pour proposer un profil, écrit un `atelier.json` que tu valides, pose les règles de permissions et le bac à sable, et fait le réglage que les skills mattpocock attendent : le bloc « Agent skills » de `CLAUDE.md` et les fichiers `docs/agents/domain.md` et `docs/agents/issue-tracker.md` (tickets en markdown local dans `.scratch/`). Il remplace `setup-matt-pocock-skills`, qu'il n'est pas utile de lancer. Le travail est fait par `bin/atelier.mjs`, sans IA : il ne remplace aucun fichier existant, complète les réglages sans écraser un choix explicite, et peut se relancer sans risque.

**Langue de ce que tu lis.** La clé `language` d'`atelier.json` (par défaut `french`) fixe la langue de tout ce que l'humain lit : réponses, questions, comptes rendus, rapports des agents, docs d'`atelier/`, ADR, messages de commit et de PR. Le modèle réfléchit dans la langue de son choix. Atelier s'appuie sur le réglage natif `language` de Claude Code, qu'init recopie dans `.claude/settings.json` (c'est la seule valeur qu'il met à jour : `atelier.json` en est la source), et le bloc `CLAUDE.md` étend la consigne aux fichiers écrits. Les templates restent en français.

**Longueur des réponses.** Init pose le style natif [`Concise`](https://code.claude.com/docs/en/output-styles) dans `.claude/settings.json` : le résultat d'abord, sans préambule ni récapitulatif. Il ne touche pas à un style déjà choisi dans ce fichier, et `/output-style` en change à tout moment. Ce style ne s'applique pas aux sous-agents, dont le format est fixé par le contrat de sortie.

`/atelier` sans argument affiche l'état (index, décisions, problèmes, bac à sable).

**Dépendances figées.** La marketplace d'Atelier référence mattpocock/skills, frontend-design et Modern Web Guidance par commit exact (`sha`). En V1, le plugin ne déclare comme dépendance que mattpocock/skills ; les deux autres s'installent avec le profil web en V2. Rien ne bouge tant que tu n'acceptes pas une PR de la veille qui change un commit.

## Feuille de route et questions ouvertes

Atelier avance en trois versions, chacune fermée par une porte à franchir sur un vrai projet avant la suivante.

| Version | Contenu | Porte de sortie |
| --- | --- | --- |
| V1 · Vérifier | Plugins tiers figés, dossier atelier/ et templates, réglage mattpocock, `/decider`, `/fini`, `atelier.json`, `with-app`, `/atelier`, les trois commandes de vérification avec les agents besoin et qualite, hooks SessionStart, Bash, role-guard, ADR, PostToolUse et Stop, permissions et bac à sable, trois scénarios pièges | Trois scénarios pièges rejoués à chaque changement d'Atelier (un bug planté, un critère non tenu, un secret exposé), tous attrapés par la vérification ; puis un vrai projet vérifié trois fois sans dépasser ton quota Pro |
| V2 · Concevoir | `/cadrer`, `/maquette`, `/archi`, `/menaces`, `/budget-perf` ; agents securite, perf, relecteur et eclaireur ; profil web ; hook SubagentStop | Un projet conçu de bout en bout avec Atelier |
| V3 · Se tenir à jour | Agent veille et tâche hebdomadaire, `/veille`, prix de `COUT-MINIMAL.md` revérifiés par la veille | Quatre semaines de veille, et au moins une PR utile fusionnée |

La V1 commence par la vérification parce qu'elle sert dès maintenant sur des projets existants, alors que la conception ne sert qu'au prochain projet neuf.

**Tester Atelier.** Les trois scénarios pièges vivent dans `evals/`, au format natif de [`claude plugin eval`](https://code.claude.com/docs/en/plugin-evals), au lieu d'un lanceur maison. Chaque exécution compte dans le quota Pro, d'où deux usages :

- à chaque changement : `claude plugin eval . --scaffold --runs 1 --ablation none --tag leger`, soit une exécution par scénario ;
- une fois, puis à chaque version : `--tag complet` en plus, pour comparer `/verifier-qualite` et `/verifier-complet` sur les mêmes pièges ([MESURES.md](MESURES.md) garde les résultats) ;
- à chaque version : la comparaison complète avec et sans Atelier (`--ablation with-without`, trois passages), soit 18 exécutions pour trois scénarios.

`--scaffold` autorise les scripts qui préparent les projets pièges. Les outils que les scénarios utilisent au-delà de la lecture s'accordent avec `--allow-tools` ; la commande exacte est dans [MESURES.md](MESURES.md). Les scripts et les hooks restent couverts par `npm test`, sans quota.

**Questions ouvertes**

- [ ] Faut-il commencer par la vérification (V1 ci-dessus) ou par la conception ?
- [ ] Sur quel projet tester la V1 ?
- [ ] Faut-il un mode sans bac à sable pour Windows hors WSL2, avec un avertissement explicite ?

## Sources

- [mattpocock/skills, README](https://raw.githubusercontent.com/mattpocock/skills/HEAD/README.md)
- [A deep dive into pstack, Flavio Copes](https://flaviocopes.com/pstack)
- [pstack-claude, portage non officiel](https://github.com/michael-denyer/pstack-claude)
- [Modern Web Guidance, Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance)
- [Frontend Design, plugin Claude](https://claude.com/plugins/frontend-design)
- [Claude Code : sous-agents](https://code.claude.com/docs/en/subagents)
- [Claude Code : hooks](https://code.claude.com/docs/en/hooks)
- [Claude Code : bac à sable Bash](https://code.claude.com/docs/en/sandboxing)
- [Claude Code : marketplace et dépendances de plugins](https://code.claude.com/docs/en/plugins/marketplace-reference)
