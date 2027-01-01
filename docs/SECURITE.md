# Ce qu'Atelier protège, et ce qu'il ne protège pas

Atelier réduit les erreurs de Claude. Ce n'est pas une frontière de sécurité : quelqu'un qui contrôle les commandes lancées (un dépôt malveillant, une dépendance piégée) peut contourner ces protections. Pour isoler vraiment Claude Code, il faut un conteneur ou une machine virtuelle.

## Ce que pose `/atelier init`

| Protection | Mécanisme Claude Code | Couvre |
| --- | --- | --- |
| Lecture des secrets par l'outil Read | Règles `permissions.deny` du type `Read(./.env)` | Les fichiers listés dans `secrets` d'`atelier.json` |
| Lecture des secrets par une commande Bash (`cat`, `grep -r`, un script) | Bac à sable Bash activé (`sandbox.enabled`) et fichiers masqués (`sandbox.credentials`, dans `.claude/settings.local.json` car il faut des chemins absolus ; ce fichier est ajouté au `.gitignore`) | Les fichiers qui existent au moment de l'init, plus les emplacements d'identifiants que Claude Code masque déjà par défaut |
| Commande relancée hors du bac à sable | `sandbox.allowUnsandboxedCommands: false` | Les nouvelles tentatives après un échec |
| Secrets utilisés par l'app | Variables masquées : Claude et l'app reçoivent une fausse valeur, remplacée dans les requêtes vers les sites prévus | Les variables listées dans `secretVars` d'`atelier.json` ([mise en place](#des-secrets-utilisables-mais-illisibles)) |
| Commandes dangereuses (`rm -rf` hors du projet, `git push --force`, `git reset --hard`) | Hook PreToolUse sur Bash | Les formes que le hook sait lire ; il refuse les enchaînements qu'il ne sait pas découper |
| Sous-agents hors de leur rôle | Liste blanche d'outils et hook role-guard | Les commandes Bash et les outils des agents d'Atelier |

## Des secrets utilisables mais illisibles

Un fichier `.env` interdit à Claude l'est aussi à l'app que Claude lance. Et si l'app reçoit la vraie clé, Claude peut modifier le code pour l'afficher. La seule protection solide est que l'app lancée par Claude ne la reçoive jamais :

1. la valeur est chiffrée dans [`pass`](https://www.passwordstore.org/), hors du projet ;
2. `.envrc` contient la commande qui la lit, pas la valeur : il peut être versionné, et [direnv](https://direnv.net/) l'exécute quand tu entres dans le dossier ;
3. Claude Code démarre avec la vraie variable, mais son bac à sable en donne une fausse à chaque commande ;
4. quand l'app appelle un site prévu, le proxy du bac à sable met la vraie valeur dans la requête. Un autre site reçoit la fausse.

Quand tu lances l'app toi-même, rien n'est masqué : elle fonctionne comme d'habitude.

### Déclarer les secrets

Dans `atelier.json`, seulement des noms et des sites :

```json
"secretVars": [
  { "name": "EMAIL_API_KEY", "hosts": ["api.example.com"] },
  { "name": "S3_SECRET_ACCESS_KEY", "accessKeyId": "S3_ACCESS_KEY_ID", "hosts": ["storage.example.com", "*.storage.example.com"] }
]
```

`accessKeyId` sert aux stockages compatibles S3. Leur clé n'est jamais envoyée : elle signe la requête. Le proxy refait donc la signature avec la vraie clé, ce qui demande l'identifiant et la clé ensemble.

### Mettre en place

Sous Windows, tout se passe dans WSL2 : Claude Code, le projet et `pass`.

1. Une fois par machine : `sudo apt-get install bubblewrap socat pass direnv`. Ajoute `eval "$(direnv hook bash)"` et `export GPG_TTY=$(tty)` à la fin de `~/.bashrc`, puis rouvre le terminal. Crée une clé avec `gpg --full-generate-key`, en lui donnant une phrase de passe, et lance `pass init <ton adresse>`.
2. Une fois par projet : lance **toi-même, dans un terminal**, la commande `secrets` que donne `/atelier`. Relis les sites affichés, car Claude peut modifier `atelier.json`, puis saisis chaque valeur. Le script ne la voit pas : c'est `pass` qui la demande.
3. Relis `.envrc`, lance `direnv allow`, puis démarre `claude` depuis ce terminal. Si direnv redemande un accord plus tard, `.envrc` a changé : relis-le avant d'accepter.

La commande complète tes réglages personnels (`~/.claude/settings.json`), car Claude Code ignore le masquage écrit dans un projet. Elle active aussi `sandbox.network.tlsTerminate`, une option encore expérimentale, pour tous tes projets qui utilisent le bac à sable. Pour changer une valeur : `pass insert -f atelier/<projet>/<NOM>`, puis `direnv reload`, puis relance Claude Code. Retirer un site d'`atelier.json` ne le retire pas de tes réglages personnels, qu'un autre projet peut utiliser : fais-le à la main.

Les variables non secrètes vont aussi dans `.envrc`, hors du bloc géré par Atelier, car un `.env.local` reste illisible pour l'app que Claude lance.

### Ce que le masquage ne couvre pas

- **Claude peut se servir de la clé** sans la voir, en appelant le site prévu. Prends une clé de développement, aux droits et au budget limités.
- **Un site prévu qui renvoie la clé** dans sa réponse la montre à Claude.
- **Ce qui ne passe pas par HTTP ou HTTPS**, comme une base PostgreSQL. En local, utilise une base embarquée ou un mot de passe jetable.
- **Une clé que l'app utilise elle-même sans l'envoyer** (signer un jeton, vérifier un appel entrant) : elle travaillerait avec la fausse. En local, mets une valeur jetable.
- **Pour un stockage S3, les envois en flux et les liens présignés** : le proxy les refuse. Un envoi depuis un tampon et une lecture fonctionnent. Teste le reste en lançant l'app toi-même.
- **Les hooks d'autres plugins et les serveurs MCP locaux** : ils tournent hors du bac à sable et reçoivent la vraie valeur. Ceux d'Atelier la retirent avant de lancer les tests ou le formateur.
- **Les secrets de production.** Garde-les chez l'hébergeur, jamais sur ta machine. Attention à sa ligne de commande : si tu y es connecté, elle peut donner accès à ces secrets.

### Node

`fetch` passe par le proxy grâce à `NODE_USE_ENV_PROXY`, qu'Atelier pose dans `.claude/settings.json` (Node 22.21 ou plus, 24 ou plus). Une bibliothèque qui crée sa propre connexion l'ignore, comme le SDK AWS. Donne-lui un agent qui lit le proxy (Node 22.21 ou 24.5 au moins), sans effet en dehors du bac à sable :

```js
import { Agent } from 'node:https';

new S3Client({ requestHandler: { httpsAgent: new Agent({ keepAlive: true, proxyEnv: process.env }) } });
```

## Ce qui reste exposé

- **Un fichier secret créé après l'init.** `sandbox.credentials` attend des chemins précis, pas des motifs. Relance `/atelier init` après avoir ajouté un fichier secret, ou ajoute-le à la main.
- **Les variables d'environnement exportées** dans ton shell. Elles restent visibles des commandes, sauf celles que tu déclares dans `secretVars`.
- **Les hooks et les serveurs MCP locaux.** Ils tournent hors du bac à sable, avec tes droits.
- **Les commandes exclues** du bac à sable (`sandbox.excludedCommands`) et celles que tu tapes toi-même après `!`.
- **Une machine sans bac à sable disponible.** Sous Linux, il faut `bubblewrap` et `socat`. Sans eux, les commandes tournent sans limite. `/atelier init` vérifie leur présence et le signale. Pour refuser de démarrer dans ce cas, active `sandbox.failIfUnavailable` ; Atelier le fait dès qu'un projet déclare des `secretVars`.
- **Windows hors WSL2.** Le bac à sable n'y fonctionne pas.

## Sources

- [Bash sandboxing](https://code.claude.com/docs/en/sandboxing)
- [Set up Bash sandboxing](https://code.claude.com/docs/en/sandbox-setup)
- [Réglages `sandbox.credentials`](https://code.claude.com/docs/en/settings-reference#sandbox-credentials)
- [Dépannage du bac à sable](https://code.claude.com/docs/en/sandbox-troubleshooting), dont le réglage AppArmor d'Ubuntu
- [Permissions](https://code.claude.com/docs/en/permissions)
