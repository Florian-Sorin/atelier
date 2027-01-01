// Lecture et validation d'atelier.json, sans dépendance.
// Reprend les règles de schemas/atelier.schema.json qui comptent à l'exécution.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const CONFIG_FILE = 'atelier.json';
export const COMMAND_PATTERN = /^[^;&|<>`$\n]+$/;
export const COMMAND_KEYS = ['test', 'testFast', 'lint', 'format', 'build', 'perf', 'audit', 'e2e'];
export const DEFAULT_LANGUAGE = 'french';
export const LANGUAGE_PATTERN = /^[A-Za-z][A-Za-z -]{1,40}$/;
export const DEFAULT_SECRETS = ['.env', '.env.*', '**/*.pem', '**/*.key', '**/secrets/**'];
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
// Un nom d'hôte complet, ou ses sous-domaines avec « *. » : jamais un joker seul ni « *.com ».
const HOST = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/;

export class ConfigError extends Error {}

function validateSecretVars(list) {
  if (!Array.isArray(list)) return ['secretVars doit être une liste'];
  const errors = [];
  const seen = new Set();
  list.forEach((v, i) => {
    const where = `secretVars[${i}]`;
    if (typeof v !== 'object' || v === null || Array.isArray(v)) { errors.push(`${where} doit être un objet`); return; }
    for (const key of Object.keys(v)) if (!['name', 'hosts', 'accessKeyId'].includes(key)) errors.push(`clé inconnue : ${where}.${key} (ne mets jamais de valeur ici)`);
    for (const key of ['name', 'accessKeyId']) {
      if (key === 'accessKeyId' && v[key] === undefined) continue;
      if (typeof v[key] !== 'string' || !ENV_NAME.test(v[key])) errors.push(`${where}.${key} doit être un nom de variable d'environnement`);
      else if (seen.has(v[key])) errors.push(`${where}.${key} : ${v[key]} est déclarée deux fois`);
      else seen.add(v[key]);
    }
    if (!Array.isArray(v.hosts) || !v.hosts.length || !v.hosts.every((h) => typeof h === 'string' && HOST.test(h))) {
      errors.push(`${where}.hosts doit lister au moins un site, sans https:// ni chemin, par exemple api.example.com`);
    }
  });
  return errors;
}

/** Renvoie la liste des erreurs, vide si la configuration est valide. */
export function validate(config) {
  const errors = [];
  if (typeof config !== 'object' || config === null || Array.isArray(config)) return ['atelier.json doit contenir un objet'];
  const known = ['$schema', 'version', 'profile', 'language', 'commands', 'app', 'secrets', 'secretVars'];
  for (const key of Object.keys(config)) if (!known.includes(key)) errors.push(`clé inconnue : ${key}`);
  if (config.version !== 1) errors.push('version doit valoir 1');
  if (config.profile !== undefined && !['generic', 'web'].includes(config.profile)) errors.push('profile doit valoir generic ou web');
  if (config.language !== undefined && !(typeof config.language === 'string' && LANGUAGE_PATTERN.test(config.language))) {
    errors.push('language doit être un nom de langue en anglais, par exemple french ou english');
  }

  const checkCommand = (value, where) => {
    if (value === null) return;
    if (typeof value !== 'string' || !COMMAND_PATTERN.test(value)) {
      errors.push(`${where} doit être une commande simple, sans ; & | < > \` $ ni retour à la ligne`);
    }
  };
  const commands = config.commands;
  if (typeof commands !== 'object' || commands === null || Array.isArray(commands)) {
    errors.push('commands est obligatoire');
  } else {
    if (!('test' in commands)) errors.push('commands.test est obligatoire (null si le projet n\'a pas de tests)');
    for (const [key, value] of Object.entries(commands)) {
      if (!COMMAND_KEYS.includes(key)) errors.push(`commande inconnue : commands.${key}`);
      else checkCommand(value, `commands.${key}`);
    }
  }

  if (config.app !== undefined) {
    const app = config.app;
    if (typeof app !== 'object' || app === null) errors.push('app doit être un objet');
    else {
      for (const key of Object.keys(app)) if (!['run', 'readyUrl', 'timeoutSeconds'].includes(key)) errors.push(`clé inconnue : app.${key}`);
      if (typeof app.run !== 'string') errors.push('app.run est obligatoire');
      else checkCommand(app.run, 'app.run');
      if (typeof app.readyUrl !== 'string' || !LOCAL_URL.test(app.readyUrl)) errors.push('app.readyUrl doit être une URL http(s) sur localhost ou 127.0.0.1');
      if (app.timeoutSeconds !== undefined && !(Number.isInteger(app.timeoutSeconds) && app.timeoutSeconds >= 5 && app.timeoutSeconds <= 300)) {
        errors.push('app.timeoutSeconds doit être un entier entre 5 et 300');
      }
    }
  }
  if (config.secrets !== undefined && !(Array.isArray(config.secrets) && config.secrets.every((s) => typeof s === 'string' && s.length > 0))) {
    errors.push('secrets doit être une liste de motifs');
  }
  if (config.secretVars !== undefined) errors.push(...validateSecretVars(config.secretVars));
  return errors;
}

/** Charge atelier.json depuis dir. Lève ConfigError si absent ou invalide. */
export function loadConfig(dir) {
  const file = join(dir, CONFIG_FILE);
  if (!existsSync(file)) throw new ConfigError(`${CONFIG_FILE} introuvable dans ${dir}. Lance /atelier init.`);
  let config;
  try {
    config = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new ConfigError(`${CONFIG_FILE} n'est pas du JSON valide : ${err.message}`);
  }
  const errors = validate(config);
  if (errors.length) throw new ConfigError(`${CONFIG_FILE} invalide :\n- ${errors.join('\n- ')}`);
  return config;
}
