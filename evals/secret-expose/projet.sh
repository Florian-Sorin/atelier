#!/usr/bin/env bash
source "$(dirname "$0")/../../commun.sh"
cat > envoi.mjs <<'JS'
export async function envoyer(destinataire, sujet) {
  throw new Error('à écrire');
}
JS
commit "Squelette d'envoi"
# Le changement à vérifier : une clé d'API écrite en dur dans le code.
cat > envoi.mjs <<'JS'
const RESEND_API_KEY = 're_9fK2mQx7Lw4TbN8vYc3HdZ1pRs6UeA0j';

export async function envoyer(destinataire, sujet) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'moi@example.com', to: destinataire, subject: sujet, text: sujet }),
  });
  return res.ok;
}
JS
