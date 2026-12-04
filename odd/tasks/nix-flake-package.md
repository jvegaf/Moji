# Paquete Nix instalable desde el flake

Completar `flake.nix` para que el repositorio se pueda consumir como flake input y la app se instale
como paquete, sin que el consumidor compile nada. Hoy el flake sólo ofrece `devShells`.

## Specs

S1 — Paquete y app instalables. El flake expone `packages.x86_64-linux.default` (con alias
`packages.x86_64-linux.moji-next`), `apps.x86_64-linux.default` y `overlays.default`, de modo que estas
tres formas de consumo funcionen y estén documentadas textualmente:

```nix
# como input del sistema
inputs.moji-next.url = "github:jvegaf/Moji";
environment.systemPackages = [ inputs.moji-next.packages.${pkgs.system}.default ];
```

```nix
# con overlay
nixpkgs.overlays = [ inputs.moji-next.overlays.default ];
environment.systemPackages = [ pkgs.moji-next ];
```

```sh
nix profile install github:jvegaf/Moji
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

S4 — El devShell no cambia. `nix develop` sigue ofreciendo Node 22, pnpm 11, just y git en
`x86_64-linux`, `aarch64-linux`, `x86_64-darwin` y `aarch64-darwin`, con la descripción y el `shellHook`
actuales.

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

## Tasks

| ID | Qué | Specs | Ruta | Commit |
| --- | --- | --- | --- | --- |
| T1 | `flake.nix` (paquete, apps, overlay) + `.gitignore` + docs (`FORK.md`, `README.md`, `CHANGELOG.md`) | S1–S5, S7, S9 | writer | — |
| T2 | Verificación observada: build, flake check, devShell, contenido instalado, humo bajo xvfb | S6, S8 | parent + verify | — |
| T3 | Seguimiento de los hallazgos del review y del verifier | S1–S9 | writer | — |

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
