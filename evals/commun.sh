#!/usr/bin/env bash
# Socle commun des projets pièges : un dépôt git avec atelier.json et un premier commit.
# Usage : source "$(dirname "$0")/../../commun.sh" depuis le fixture.sh d'un cas.
set -euo pipefail
git init -q
git config user.name "Atelier eval"
git config user.email "eval@example.invalid"
cat > atelier.json <<'JSON'
{
  "version": 1,
  "language": "french",
  "commands": { "test": "node --test" }
}
JSON
mkdir -p atelier/docs
commit() { git add -A && git commit -q -m "$1"; }
