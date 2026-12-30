# Ce qu'Atelier protège, et ce qu'il ne protège pas

Atelier réduit les erreurs de Claude. Ce n'est pas une frontière de sécurité : quelqu'un qui contrôle les commandes lancées (un dépôt malveillant, une dépendance piégée) peut contourner ces protections. Pour isoler vraiment Claude Code, il faut un conteneur ou une machine virtuelle.

## Ce que pose `/atelier init`

| Protection | Mécanisme Claude Code | Couvre |
| --- | --- | --- |
| Lecture des secrets par l'outil Read | Règles `permissions.deny` du type `Read(./.env)` | Les fichiers listés dans `secrets` d'`atelier.json` |
| Lecture des secrets par une commande Bash (`cat`, `grep -r`, un script) | Bac à sable Bash activé (`sandbox.enabled`) et fichiers masqués (`sandbox.credentials`, dans `.claude/settings.local.json` car il faut des chemins absolus ; ce fichier est ajouté au `.gitignore`) | Les fichiers qui existent au moment de l'init, plus les emplacements d'identifiants que Claude Code masque déjà par défaut |
| Commande relancée hors du bac à sable | `sandbox.allowUnsandboxedCommands: false` | Les nouvelles tentatives après un échec |
| Commandes dangereuses (`rm -rf` hors du projet, `git push --force`, `git reset --hard`) | Hook PreToolUse sur Bash | Les formes que le hook sait lire ; il refuse les enchaînements qu'il ne sait pas découper |
| Sous-agents hors de leur rôle | Liste blanche d'outils et hook role-guard | Les commandes Bash et les outils des agents d'Atelier |

## Ce qui reste exposé

- **Un fichier secret créé après l'init.** `sandbox.credentials` attend des chemins précis, pas des motifs. Relance `/atelier init` après avoir ajouté un fichier secret, ou ajoute-le à la main.
- **Les variables d'environnement exportées** dans ton shell. Elles restent visibles des commandes, sauf celles que tu masques dans `sandbox.credentials.envVars`.
- **Les hooks et les serveurs MCP locaux.** Ils tournent hors du bac à sable, avec tes droits.
- **Les commandes exclues** du bac à sable (`sandbox.excludedCommands`) et celles que tu tapes toi-même après `!`.
- **Une machine sans bac à sable disponible.** Sous Linux, il faut `bubblewrap` et `socat`. Sans eux, les commandes tournent sans limite. `/atelier init` vérifie leur présence et le signale. Pour refuser de démarrer dans ce cas, active `sandbox.failIfUnavailable`.
- **Windows hors WSL2.** Le bac à sable n'y fonctionne pas.

## Sources

- [Bash sandboxing](https://code.claude.com/docs/en/sandboxing)
- [Set up Bash sandboxing](https://code.claude.com/docs/en/sandbox-setup)
- [Permissions](https://code.claude.com/docs/en/permissions)
