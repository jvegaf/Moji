# Paquete Nix instalable desde el flake

Completar `flake.nix` para que el repositorio se pueda consumir como flake input y la app se instale
como paquete, sin que el consumidor compile nada. Hoy el flake sólo ofrece `devShells`.

## Specs

S1 — Paquete y app instalables. El flake expone `packages.x86_64-linux.default` (con alias
`packages.x86_64-linux.moji-next`), `apps.x86_64-linux.default` y `overlays.default`, de modo que estas
tres formas de consumo funcionen y estén documentadas textualmente:

```nix
# como input del sistema
inputs.moji-next.url = "github:jvegaf/Moji/next";
environment.systemPackages = [ inputs.moji-next.packages.${pkgs.system}.default ];
```

```nix
# con overlay
nixpkgs.overlays = [ inputs.moji-next.overlays.default ];
environment.systemPackages = [ pkgs.moji-next ];
```

```sh
nix profile install github:jvegaf/Moji/next
```

`overlays.default` no debe romper la evaluación en un sistema donde el paquete no existe.

S2 — Sin compilación en el consumidor. El paquete envuelve el AppImage ya publicado en el release, fijado
por hash SRI. La instalación no compila JS, no ejecuta `pnpm install`, no descarga Electron y no usa
`electron` de nixpkgs. En consecuencia, `packages` existe sólo para `x86_64-linux`: es la única arquitectura
para la que el CI produce binario Linux, y la ausencia en el resto de los sistemas se documenta en vez de
simularse.

S3 — Una sola fuente de versión. La versión sale de `package.json` (`version`), no se repite a mano en el
flake, y la URL del asset se deriva de ella:
`https://github.com/jvegaf/Moji/releases/download/v<version>/Moji-Next-<version>-x86_64.AppImage`.
El único dato que se actualiza por versión es el hash del AppImage.

S4 — El devShell no cambia. El bloque `devShells` queda igual: `nix develop` sigue ofreciendo Node 22, pnpm 11, just y git en
`x86_64-linux`, `aarch64-linux`, `x86_64-darwin` y `aarch64-darwin`, con el mismo `shellHook`. La descripción del flake no está
congelada: S1 exige que el flake anuncie el paquete, así que puede y debe nombrarlo.

S5 — Paquete de escritorio completo. El resultado instala el ejecutable `moji-next` en `$out/bin`, una
entrada `.desktop` con `StartupWMClass` y `MimeType` de Markdown, los iconos de `build/next/icons` y el
metainfo `build/metainfo/dev.jvegaf.mojinext.metainfo.xml` en `share/metainfo`, y declara `meta` con
`description`, `homepage`, `license = lib.licenses.mit`, `platforms = [ "x86_64-linux" ]` y
`mainProgram = "moji-next"`. Se verifica con `find` sobre el resultado; se agrega sólo lo que la
herramienta de empaquetado no aporte por sí sola.

S6 — Verificación observada. En este host (`x86_64-linux`) corren y se reportan con su resultado:
`nix build .#default`, `nix flake check`, `nix develop --command node --version`,
`find result -maxdepth 4` sobre el contenido instalado y un arranque de humo del binario bajo `xvfb-run`
con timeout, si `xvfb-run` está disponible. Un arranque no verificable se declara como tal, no se supone.

S7 — Documentación. `odd/rules/FORK.md` deja de afirmar que el flake "no empaqueta ni distribuye la app" y
describe el paquete, la limitación a `x86_64-linux` y el procedimiento de bump (versión en `package.json`,
después del release, hash del AppImage). `README.md` suma la instalación por Nix con los snippets de S1.
`CHANGELOG.md` registra el cambio en `## [Unreleased]`.

S8 — Marca y checks actuales. `pnpm run verify` sigue en verde: `scripts/check-branding.cjs` ya escanea los
`.nix` de la raíz, así que ningún texto nuevo puede introducir marca de otro proyecto ni un email.

S9 — `nix build` no ensucia el repositorio. `.gitignore` ignora `/result`.

S10 — Refs de consumo. Todo comando de instalación y snippet que publique la documentación apunta a un ref
que contiene el paquete. Hoy es `github:jvegaf/Moji/next`, porque la rama por omisión `main` no tiene el
paquete y ninguna etiqueta anterior tampoco; esto fija el ref de los tres snippets de S1, que conservan su
forma. La forma inmutable (`github:jvegaf/Moji/vX.Y.Z`) se documenta con su condición real: sirve cuando una
etiqueta de release apunta a un commit que contiene el flake con el paquete, y la primera que lo cumple es la
del próximo release, así que no se presenta como si funcionara hoy. El ref se verifica con
`git ls-remote --heads origin next` antes de publicarlo, no se supone, y un `nix profile install` contra el
remoto no se declara exitoso mientras el mantenedor no haya empujado el commit.

## Tasks

| ID | Qué | Specs | Ruta | Commit |
| --- | --- | --- | --- | --- |
| T1 | `flake.nix` (paquete, apps, overlay) + `.gitignore` + docs (`FORK.md`, `README.md`, `CHANGELOG.md`) | S1–S5, S7, S9 | writer | `2db3046` |
| T2 | Verificación observada: build, flake check, devShell, contenido instalado, humo bajo xvfb | S6, S8 | parent + verify | `2db3046` (verificación observada sobre ese commit) |
| T3 | Corrección de los hallazgos del verificador independiente: recursión del overlay y refs de consumo | S1, S7, S10 | writer | pendiente |

Pronóstico de líneas tocadas a mano (adiciones + borrados, sin archivos generados): ~125, una sola unidad de
entrega.

## Log

L1 — Pedido, textual: "falta por completar el flake, para que la gente se pueda instalar la app poniendo
nuestro repo como flake input".

L2 — Pregunta del mantenedor sobre la estrategia, textual: "cual es menos dolorosa para el usuario en tema de
compilacion?". Decisión: repaquetar el AppImage publicado, no compilar desde el código. El build hermético
(`fetchPnpmDeps` + `electron` de nixpkgs) obligaría a cada consumidor a compilar `electron-vite` salvo cache
hit, y no publicamos binary cache; el repackage baja 188 MB una vez y no compila nada. Contrapartida
aceptada: `x86_64-linux` únicamente, porque el CI no produce binario Linux para otras arquitecturas.

L3 — Evidencia previa recogida: `flake.nix` sólo define `devShells` (36 líneas) y `flake.lock` fija
`nixpkgs` en `nixos-26.05`; `dfe27d0` agregó el shell y hizo que `scripts/check-branding.cjs:147` escanee
los `.nix` de la raíz; el release `v1.9.1` publica `Moji-Next-1.9.1-x86_64.AppImage` (188 562 894 bytes)
junto a deb, pacman, universal zip y exe; el host tiene Nix 2.36.0 con `flakes` y `nix-command` habilitados
y `appimageTools` existe en `nixpkgs` de 26.05; `package.json:3` declara `version: 1.9.1`; `electron-builder.yml:86-115`
fija `executableName: moji-next`, los `mimeTypes` y el `.desktop` de `build/linux/`.

L4 — El primer candidato, `2db3046`, fue aprobado y quedó quemado por el review nativo (linaje
`review-b707b1cefb3e0c4b`). El verificador independiente encontró dos defectos. (1) `overlays.default`
forzaba `prev.system` dentro del cuerpo del overlay; en nixpkgs 26.05 (`system` reemplazado por
`stdenv.hostPlatform.system`) eso recursa. La expresión de reproducción
`(import (builtins.getFlake "path:$PWD") { system = "x86_64-linux"; overlays = [ (builtins.getFlake "path:$PWD").overlays.default ]; }).hello.name`
falla antes con `path '…-source/default.nix' does not exist`, porque `import` no acepta el attrset de un
flake; con la forma correcta,
`let f = builtins.getFlake "path:$PWD"; in (import f.inputs.nixpkgs { system = "x86_64-linux"; overlays = [ f.overlays.default ]; }).hello.name`,
se observa `error: infinite recursion encountered` en `pkgs/top-level/aliases.nix:19`. El guard corregido es
`prev.stdenv.hostPlatform.system or prev.system or null`, que además tolera un `prev` sin atributos de
nixpkgs. (2) La documentación publicaba `github:jvegaf/Moji`, que resuelve a `main`, donde el flake no tiene
paquete, y ninguna etiqueta existente lo tiene: el ref verdadero hoy es `github:jvegaf/Moji/next`. Se agregó
S10 y se reescribió S4.
