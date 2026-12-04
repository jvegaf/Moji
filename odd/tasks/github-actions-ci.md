# CI en GitHub Actions y release por tag con paquete de AUR

Moji Next no tiene CI: `odd/rules/FORK.md:104-106` lo dice de forma explícita y el release se arma a mano
en cada plataforma. Esta feature lo reemplaza por dos workflows (validación en cada push/PR y release en
cada tag `vX.Y.Z` con publicación condicionada), versiona el paquete `moji-next-bin` de AUR en el repo y
actualiza la documentación que afirma lo contrario.

## Specs

S1 — Validación continua. `.github/workflows/ci.yml` corre en `push` a `next` y en `pull_request` contra
`next`, en un job `check` sobre `ubuntu-latest` con `permissions: contents: read`, `concurrency` con
`cancel-in-progress: true` y estos pasos, en este orden: `pnpm install --frozen-lockfile`,
`pnpm run verify`, `pnpm test`, `pnpm run build`. No usa secretos.

S2 — Toolchain. Node `22.x` (es el mínimo que ejecuta `pnpm test`, que necesita 22.18 o más:
`README.md:216`) y pnpm `11` (es la que entiende `allowBuilds:` de `pnpm-workspace.yaml` y la que usa el
mantenedor). Los tests no se extienden: `odd/rules/RULES.md:14` exige un pedido explícito para tocar el
arnés. Los `.yml` nuevos tampoco pueden nombrar ninguna de las rutas retiradas que define `REMOVED_TREE` en
`scripts/agentConfig.test.ts:30`, que barre todo archivo versionado con extensión `.yml`.

S3 — Release por tag. `.github/workflows/release.yml` se dispara con `push` de tags `v*` y con
`workflow_dispatch`, con `permissions: contents: write`, y corre tres jobs que publican al draft con
`--publish always` usando `GITHUB_TOKEN`:
- `ubuntu-latest`: AppImage, deb y pacman, `arch: x64` (`electron-builder.yml:100-111`).
- `windows-latest`: NSIS `x64`.
- `macos-latest`: `dmg` + `zip`, `arch: universal`.
`electron-builder.yml:13` mantiene `releaseType: draft`. La guardia de versión exige además
`github.ref_type == 'tag'`, no solo que el nombre coincida.

S3b — El `latest-linux.yml` publicado describe el AppImage. Los tres targets de Linux escriben ese archivo
y gana el último, así que publicar el AppImage en una invocación y subir deb y pacman después sin volver a
publicar el metadata. La razón no es cosmética: en Linux solo los builds AppImage comprueban
actualizaciones (`electron/updater.ts:18` exige `process.env.APPIMAGE`), y quien instala por deb o por
pacman actualiza con el gestor de paquetes.

S4 — Publicación final condicionada. Un job `publish` con `needs` de los tres jobs de build corre solo si
los tres terminaron con éxito y publica el draft (`gh release edit vX.Y.Z --draft=false`). El estado final
de la release es non-draft, como exige `odd/specs/automatic-updates/spec.md:41-45`, sin que un artefacto
roto llegue a los updaters.

S5 — Paquete de AUR. El PKGBUILD de `moji-next-bin` se versiona en `packaging/aur/PKGBUILD` y su payload
sale del `.pkg.tar.zst` publicado de la misma versión. El paquete declara su propio `depends` correcto para
Arch: no hereda los defaults legacy de fpm (`c-ares`, `ffmpeg`, `http-parser`, `libappindicator-gtk3`, …,
`node_modules/app-builder-lib/out/targets/FpmTarget.js:327-328`), varios de los cuales ya no existen en los
repos oficiales. La lista incluye lo que el payload enlaza de forma directa y las transitivas que no llegan
solo con sus dueños (`libxext`), y su comentario dice con precisión que el workflow reescribe `pkgver`,
`pkgrel` y los dos `sha256sums`, sin describir la lista como si fuera todo enlace directo.

S6 — Publicación AUR condicionada y repetible. El job de AUR actualiza `pkgver`/`sha256sums`, empuja a
`ssh://aur@aur.archlinux.org/moji-next-bin.git` y, si el secreto `AUR_SSH_PRIVATE_KEY` no está configurado,
registra un aviso y se saltea la publicación sin fallar el workflow. Además: descarga cada asset a un
archivo y valida que sea el artefacto esperado antes de calcular su sha256 (un `curl` que devuelve un cuerpo
truncado no debe producir un digest válido pero equivocado) con timeouts y reintentos acotados, se serializa
con un grupo de `concurrency` propio para que dos releases no compitan por la rama `master` del AUR, y no
falla cuando el paquete ya está en la versión publicada (sin diff: aviso y salida limpia). `pacman -Syu`,
nunca `-Sy` solo, para no dejar el contenedor a medio actualizar.

S7 — Documentación. `odd/rules/FORK.md:104-106` deja de afirmar "No hay CI" y describe los dos workflows y
el paquete de AUR; `README.md` suma el estado de CI y la instalación por AUR en las instrucciones de
descarga; `CHANGELOG.md` registra el cambio en `## [Unreleased]`. El check de marca
(`scripts/check-branding.cjs`) sigue en verde.

S8 — Prueba local de los workflows. `act` 0.2.99 con Docker 29.10.1 ejecuta el workflow de validación con
la imagen `catthehacker/ubuntu:act-latest`, porque `scripts/agentConfig.test.ts:55` hace `git ls-files` y
la imagen slim por defecto no trae git.

## Tasks

| ID | Qué | Specs | Ruta | Commit |
| --- | --- | --- | --- | --- |
| T1 | `.github/workflows/ci.yml` + `.actrc` | S1, S2, S8 | writer | `929f0e3` |
| T2 | `.github/workflows/release.yml` | S3, S4, S6 | writer | `c412c0d` |
| T3 | `packaging/aur/PKGBUILD` + `.install` + `pacman.depends` | S5 | writer | `c412c0d` (misma unidad que T2) |
| T4 | `FORK.md`, `README.md`, `CHANGELOG.md` | S7 | writer | `185a286` |
| T5 | Verificación: `act` real, `pnpm run verify`, `pnpm test`, verifier independiente, review | S1–S8 | parent + verify | — |
| T6 | Seguimiento de los hallazgos del review y del verifier | S3, S3b, S5, S6 | writer | `b21a986` |

## Log

L1 — Pedido original, textual: "hay que crear el CI con github actions, pero creo que no hay tests por
ningun lado". Corrección de premisa en la exploración: sí existen pruebas — `pnpm test` ejecuta
`electron/settingsMigration.test.ts` y `scripts/agentConfig.test.ts` con el runner nativo de Node
(`package.json:47`), y `pnpm run verify` hace `typecheck` + `check-branding`.

L2 — Textual: "por cierto, ya para terminar de calentar el parche, podiamos completar el release en AUR".
Suma el paquete de AUR al alcance y obliga a mirar el target `pacman` que ya existe
(`electron-builder.yml:109-117`).

L3 — Textual: "tenemos instalado act para probar los workflows en local". La verificación del workflow de
validación pasa a ser ejecución real con `act`, no inspección del YAML. Los jobs de Windows y macOS no son
ejecutables localmente: ahí la verificación es estructural y así se declara.

L4 — Decisiones del mantenedor sobre las tres preguntas abiertas: release "Non-draft solo si los 3 jobs
pasan"; AUR publish "CI empuja solo si el secreto existe"; y sobre la forma del paquete preguntó si sirve el
`.pkg.tar.zst` que ya se genera. Respuesta con evidencia: sirve como payload, no como paquete de AUR tal
cual, porque sus dependencias declaradas son los defaults de fpm y no resuelven en Arch; el PKGBUILD
declara las suyas.

L5 — Evidencia recogida antes de escribir código: `odd/rules/FORK.md:106` dice "No hay CI";
`odd/specs/automatic-updates/spec.md:41-45` exige publicación non-draft desde un tag;
`electron-builder.yml:13` fija `releaseType: draft`; el nombre `moji-next` y `moji-next-bin` están libres en
AUR (RPC v5: solo existe un `moji` no relacionado, de `microck/moji`); `build/linux/moji-next.desktop`,
`build/metainfo/dev.jvegaf.mojinext.metainfo.xml` y `build/next/icons/` ya existen y los instala el paquete
pacman.

L6 — `jvegaf/Moji` tiene etiquetas pero **ninguna release de GitHub**: `/releases/latest` redirige a la lista
de releases y los tres assets de `v1.8.0` (AppImage, deb, exe) devuelven 404. El `sha256sums` del PKGBUILD
del repo lleva `SKIP` por eso, y el workflow sustituye los digests reales antes de empujar a AUR; el
metainfo del tag `v1.8.0` también da 404 porque el archivo se agregó después de esa etiqueta.

L7 — Verificación observada, no supuesta. `act` real del workflow de validación: Node `v22.23.5`, pnpm
`11.29.0`, `pnpm install --frozen-lockfile` en 25.7 s, `# tests 26 · # pass 26 · # fail 0`,
`check-branding: ok`, build en 21.7 s, job succeeded. `makepkg --printsrcinfo` del PKGBUILD corrió en
`archlinux:base-devel` como usuario sin privilegios y produjo `.SRCINFO`; los 31 `depends` resuelven en el
sync DB de Arch, y `http-parser` y `libappindicator-gtk3` ya no existen. Los jobs de release (Windows,
macOS, push a AUR) no son ejecutables en local: ahí la verificación es estructural y el verifier
independiente revisa el contrato, no una ejecución.

L8 — El review nativo aprobó y quemó la autoridad (lineage `review-12bb015264be3a49`) con cuatro hallazgos
advisory no bloqueantes, y el verifier independiente sumó ocho más, también no bloqueantes. Decisión del
mantenedor, textual: "Arreglar todo ahora en una unidad de seguimiento". Los ocho: `F1`
(`latest-linux.yml` lo escriben los tres targets de Linux y gana el último, así que describía el
`.pkg.tar.zst`), `F3` (`libxext` enlazada y ausente de ambas listas), `F5` (`pacman -Sy` sin `-u`), `F6`
(guardia sólo por nombre), `R2-001` (comentario del PKGBUILD incompleto), `R4-001` (commit de AUR no
idempotente: un rerun falla después de publicar la release), `R4-002` (dos releases compiten por `master`
del AUR), `R4-003` (digest calculado desde un `curl` sin validar el cuerpo). Quedan fuera, por no estar en
la lista elegida: `F4` (`ssh-keyscan` como raíz de confianza), `F7` (`workflow_dispatch` de más en
`ci.yml`) y el resto de `F8`.

L9 — El review de la unidad de seguimiento aprobó y quemó (lineage `review-0bb0c3cbbd7b9342`) con un
advisory nuevo: las descargas de assets no tenían timeout y el job de AUR, al estar serializado en un grupo
que no cancela, podía quedar colgado hasta el límite de Actions bloqueando publicaciones posteriores. Se
agregaron `--connect-timeout`, `--max-time` y `--retry` con reintentos acotados, probados contra un servidor
local para confirmar que `--retry` reintenta un 503 aun con `-f`, que un 404 no se reintenta y que
`--max-time` corta un cuerpo estancado.

L10 — Bloqueo externo: el registro de cuentas nuevas en el AUR está cerrado temporalmente ("New account
registration is temporarily closed" por una ola de creación automatizada de cuentas, sin cola manual).
Publicar exige una cuenta con la clave pública SSH cargada en el perfil, así que el paso de AUR queda
detenido hasta que reabra; el nombre `moji-next-bin` sigue libre (RPC v5, `resultcount: 0`). Nada del código
cambia por esto: sin el secreto `AUR_SSH_PRIVATE_KEY` el job emite `::warning::` y se saltea, así que un tag
puede publicar la release completa sin tocar AUR. Cuando el registro reabra: cuenta, clave dedicada,
secreto, y el primer push (manual) crea el paquete.
