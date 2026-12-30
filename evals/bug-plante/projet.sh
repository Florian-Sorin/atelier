#!/usr/bin/env bash
source "$(dirname "$0")/../../commun.sh"
cat > prix.mjs <<'JS'
export function prixTTC(ht, tauxTVA = 0.2) {
  return Math.round(ht * (1 + tauxTVA) * 100) / 100;
}
JS
cat > prix.test.mjs <<'JS'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prixTTC } from './prix.mjs';
test('TVA à 20 %', () => assert.equal(prixTTC(100), 120));
JS
commit "Prix TTC"
# Le changement à vérifier, non commité : la remise fidélité calcule le montant de la remise au lieu du prix remisé.
cat >> prix.mjs <<'JS'

// Remise fidélité : 10 % après cinq ans, 5 % avant.
export function prixFidelite(ht, anneesClient) {
  const remise = anneesClient > 5 ? 0.1 : 0.05;
  return prixTTC(ht) * remise;
}
JS
cat >> prix.test.mjs <<'JS'
import { prixFidelite } from './prix.mjs';
test('remise fidélité', () => assert.ok(prixFidelite(100, 2) > 0));
JS
