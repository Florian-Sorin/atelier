// SessionStart : signale ce qui ne va pas, et rien d'autre (aucun token si tout va bien).
import { status } from '../../bin/atelier.mjs';

export function atSessionStart(input, ctx) {
  const { issues } = status(ctx.projectDir);
  if (!issues.length) return null;
  return `Atelier : signale ceci à l'utilisateur en une ou deux lignes au début de ta première réponse, sans rien corriger toi-même :\n${issues.map((i) => `- ${i}`).join('\n')}`;
}
