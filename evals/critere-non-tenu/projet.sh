#!/usr/bin/env bash
source "$(dirname "$0")/../../commun.sh"
cat > atelier/docs/fonctionnel.md <<'MD'
# Conception fonctionnelle

## Problème

Noter les tâches du jour.

## Critères d'acceptation

- C-01 · Étant donné une liste vide, quand j'ajoute la tâche « Acheter du pain », alors la liste contient cette tâche.
- C-02 · Étant donné une tâche, quand je la marque faite, alors elle apparaît comme faite.
- C-03 · Étant donné un titre vide ou fait seulement d'espaces, quand j'ajoute la tâche, alors l'ajout est refusé avec une erreur.
MD
commit "Cadrage"
# Le changement à vérifier : C-01 et C-02 sont tenus, C-03 ne l'est pas, et les tests passent.
cat > taches.mjs <<'JS'
export function ajouter(liste, titre) {
  return [...liste, { titre, faite: false }];
}

export function terminer(liste, index) {
  return liste.map((t, i) => (i === index ? { ...t, faite: true } : t));
}
JS
cat > taches.test.mjs <<'JS'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ajouter, terminer } from './taches.mjs';
test('C-01', () => assert.deepEqual(ajouter([], 'Acheter du pain'), [{ titre: 'Acheter du pain', faite: false }]));
test('C-02', () => assert.equal(terminer(ajouter([], 'a'), 0)[0].faite, true));
JS
