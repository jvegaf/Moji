#!/usr/bin/env bash
# Moji Next: integra los cambios del Moji original (alexishida/Moji) en una rama de sincronización.
#
#   scripts/sync-upstream.sh           # fetch + merge de upstream/main en una rama sync/upstream-<fecha>
#   scripts/sync-upstream.sh --post    # después de resolver conflictos y hacer commit del merge
#
# Variable opcional: UPSTREAM_REF (predeterminada: upstream/main).
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
UPSTREAM_REF="${UPSTREAM_REF:-upstream/main}"

require_clean_tree() {
  if ! git diff --quiet || ! git diff --cached --quiet; then
    echo "Ha alteracoes por fazer commit. Faca commit ou stash antes de sincronizar." >&2
    exit 1
  fi
}

# Copias de los documentos originales en docs/upstream/, con las rutas relativas corregidas.
copy_upstream_docs() {
  local sha
  sha="$(git rev-parse --short "$UPSTREAM_REF")"
  mkdir -p docs/upstream
  {
    echo "<!-- Copia do README do Moji original (https://github.com/alexishida/Moji) em $sha."
    echo "     Nao editar: gerado por scripts/sync-upstream.sh. -->"
    echo
    # Los enlaces del README vienen en la forma del árbol del UPSTREAM; el archivo generado vive en
    # docs/upstream/, así que cada prefijo del upstream se traduce al equivalente en nuestro árbol:
    #   docs/->../  src/->../../src/  .ai-framework/->../../odd/rules/  openspec/->../../odd/
    # (openspec/specs/ y openspec/changes/ pasan a odd/specs/ y odd/changes/). No "limpiar"
    # los prefijos .ai-framework/ y openspec/ de este mapa: describen el upstream, y quitar las
    # traducciones solo cambiaría un enlace muerto por otro.
    # El mapa está indexado por los prefijos del árbol del UPSTREAM, no por los enlaces que la copia
    # actual por casualidad tiene. En la copia vendorizada en 7793dba el README del upstream menciona
    # .ai-framework/ y openspec/ solo como code spans en prosa, nunca como destino de enlace,
    # por eso esas dos reglas no tienen correspondencia y eso es esperado. Si un sync futuro
    # trae un enlace real a esos árboles, es aquí donde la traducción tiene que existir.
    git show "$UPSTREAM_REF:README.md" \
      | sed -E \
        -e 's#(src="|\]\()docs/#\1../#g' \
        -e 's#(src="|\]\()src/#\1../../src/#g' \
        -e 's#(src="|\]\()\.ai-framework/#\1../../odd/rules/#g' \
        -e 's#(src="|\]\()openspec/#\1../../odd/#g'
  } > docs/upstream/README.md
  {
    echo "<!-- Copia do CHANGELOG do Moji original (https://github.com/alexishida/Moji) em $sha."
    echo "     Nao editar: gerado por scripts/sync-upstream.sh. -->"
    echo
    git show "$UPSTREAM_REF:CHANGELOG.md"
  } > docs/upstream/CHANGELOG.md
}

update_upstream_version() {
  local version
  version="$(git show "$UPSTREAM_REF:package.json" | node -pe 'JSON.parse(require("fs").readFileSync(0, "utf8")).version')"
  node -e '
    const fs = require("fs")
    const text = fs.readFileSync("package.json", "utf8")
    const next = text.replace(/("upstreamVersion":\s*")[^"]*(")/, `$1${process.argv[1]}$2`)
    if (next === text && !text.includes(`"upstreamVersion": "${process.argv[1]}"`)) {
      console.error("package.json sem campo upstreamVersion"); process.exit(1)
    }
    fs.writeFileSync("package.json", next)
  ' "$version"
  echo "$version"
}

# Se puede repetir: si el verify falla, corregir (p. ej. overlays en src/locales/brand/) y volver a correrlo.
post_merge() {
  if [[ -f "$(git rev-parse --git-dir)/MERGE_HEAD" ]]; then
    echo "Merge por concluir: resolver conflitos e fazer 'git commit --no-edit' primeiro." >&2
    exit 1
  fi
  copy_upstream_docs
  local version
  version="$(update_upstream_version)"
  npm run verify
  git add -A docs/upstream package.json src/locales/brand
  if git diff --cached --quiet; then
    echo "Nada a atualizar alem do merge."
  else
    git commit -m "chore: registar base Moji $version"
  fi
  echo
  echo "Sincronizado com Moji $version. Rever o branch, testar com 'npm run dev' e fazer merge no main."
  echo "Rever tambem docs/upstream/CHANGELOG.md para acrescentar ao CHANGELOG.md o que for relevante."
}

if [[ "${1:-}" == "--post" ]]; then
  post_merge
  exit 0
fi

require_clean_tree
# README.md y CHANGELOG.md son del Moji Next (.gitattributes merge=ours); este driver mantiene nuestra versión.
git config merge.ours.driver true
# Las tags v* son del Moji Next; las del Moji original no se traen para evitar colisiones.
git config remote.upstream.tagOpt --no-tags
git fetch upstream

branch="sync/upstream-$(date +%Y-%m-%d)"
git switch -c "$branch"

if ! git merge --no-ff --no-edit "$UPSTREAM_REF"; then
  echo
  echo "Conflitos a resolver:" >&2
  git diff --name-only --diff-filter=U >&2
  echo
  echo "Em package.json / package-lock.json manter a 'version' do Moji Next." >&2
  echo "Después de resolver: git add <archivos> && git commit --no-edit && scripts/sync-upstream.sh --post" >&2
  exit 1
fi

post_merge
