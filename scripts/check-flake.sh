#!/bin/sh
# Moji Next: regression guard for the Nix package in flake.nix.
#
# Asserts that overlays.default applies cleanly (no recursion on nixpkgs 26.05), adds nothing
# where the package does not exist, and that every ref published in the docs points at an
# origin ref whose flake.nix offers packages. Needs nix; it is not part of `just verify`.
set -eu

cd "$(git rev-parse --show-toplevel)"

fail() {
  echo "check-flake: FAIL: $*" >&2
  exit 1
}

# Names that `prev` gains from the overlay.
overlay_added() {
  nix eval --impure --raw --expr "
    let
      f = builtins.getFlake \"path:$PWD\";
    in builtins.concatStringsSep \" \" (builtins.attrNames (f.overlays.default { } $1))
  "
}

# The package only exists on x86_64-linux, so applying the overlay there must not recurse.
version=$(nix eval --impure --raw --expr "(builtins.fromJSON (builtins.readFile \"$PWD/package.json\")).version")
pkg_name=$(nix eval --impure --raw --expr "
  let
    f = builtins.getFlake \"path:$PWD\";
    pkgs = import f.inputs.nixpkgs { system = \"x86_64-linux\"; overlays = [ f.overlays.default ]; };
  in pkgs.moji-next.name
")
[ "$pkg_name" = "moji-next-$version" ] ||
  fail "overlay x86_64-linux produced '$pkg_name', expected 'moji-next-$version'"
echo "check-flake: overlay x86_64-linux -> $pkg_name"

darwin_added=$(overlay_added '{ stdenv.hostPlatform.system = "aarch64-darwin"; }')
[ -z "$darwin_added" ] || fail "overlay aarch64-darwin added '$darwin_added'"
echo "check-flake: overlay aarch64-darwin -> nothing"

empty_added=$(overlay_added '{ }')
[ -z "$empty_added" ] || fail "overlay without nixpkgs attributes added '$empty_added'"
echo "check-flake: overlay without nixpkgs attributes -> nothing"

# Ref placeholders such as `v<version>` and `vX.Y.Z` are not published refs; the token boundary
# keeps them out while accepting real branch and tag names.
refs=$(grep -ohE 'github:jvegaf/Moji/[a-z][a-z0-9._-]*([^A-Za-z0-9._/<>-]|$)' \
  README.md CHANGELOG.md odd/rules/FORK.md |
  sed 's#^github:jvegaf/Moji/\([a-z0-9._-]*\).*#\1#' | sort -u)

for ref in $refs; do
  git ls-remote --exit-code --heads --tags origin "$ref" >/dev/null 2>&1 ||
    fail "ref '$ref' does not exist in origin"
  git fetch --quiet origin "$ref"
  sha=$(git rev-parse FETCH_HEAD)
  packages=$(nix eval --impure --raw --expr "
    let
      f = builtins.getFlake \"git+file://$PWD?rev=$sha\";
    in builtins.concatStringsSep \" \" (builtins.attrNames (f.packages or { }))
  " 2>/dev/null) || fail "ref '$ref' has no readable flake"
  [ -n "$packages" ] || fail "ref '$ref' has no nixpkgs package"
  echo "check-flake: ref '$ref' exists in origin and offers packages"
done

echo "check-flake: ok"
