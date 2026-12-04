# Reglas para IA

Este archivo es la fuente oficial de las reglas del proyecto.

Proyecto actual: Moji Next, aplicación de escritorio Electron + React + TypeScript para abrir, visualizar, editar y exportar archivos Markdown. Versión derivada de Moji, de Alex Ishida, y de Moji Plus, de João Melo.

## Reglas generales

- Responder y alterar con base en el estado real del repositorio.
- Antes de documentar una característica, confirmar si está integrada en el flujo principal, no sólo presente en un componente aislado.
- Mantener alteraciones pequeñas y alineadas al pedido.
- Preservar cambios locales del usuario; no revertir archivos fuera del alcance solicitado.
- Preferir `rg` para localizar archivos/texto.
- Usar `pnpm run typecheck` (o `pnpm run verify`, que ejecuta el typecheck y el `scripts/check-branding.cjs`) para validar TypeScript cuando haya alteración en código. Hay dos archivos de pruebas automatizadas: `electron/settingsMigration.test.ts`, sobre la migración de las definiciones, y `scripts/agentConfig.test.ts`, sobre la disposición de la configuración de agentes (reglas, specs, histórico y skills). Ejecutar los dos con `pnpm test` (necesita Node 22.18 o más reciente, porque ejecuta TypeScript sin build; en Node 20.19, que el `engines` también permite, `pnpm run verify` es la verificación que funciona). No presumir cobertura de pruebas para el resto de la app; extender el arnés exige una razón y un pedido explícito.

## Stack y Arquitectura

### Proceso principal (`electron/`)

- `main.ts`: ventana (`BrowserWindow` 1000x760, min 640x480, sin title bar nativa: `titleBarStyle: 'hidden'` con semáforos vía `trafficLightPosition` en macOS y `titleBarOverlay` en Windows/Linux; estado de fullscreen enviado al renderer por `IPC.fullscreenChanged`), single-instance lock con forward de argumentos de archivo, handlers IPC (vía wrapper que sólo acepta eventos venidos de la ventana de la app), apertura vía diálogo nativo, CLI (`process.argv`), evento `open-file` (macOS/Linux), drag-drop (vía `webUtils.getPathForFile`) y menú de aplicación (sólo en macOS; Windows y Linux quedan sin menú).
- `preload.ts`: expone API segura al renderer vía `contextBridge` con tipado completo (`RendererApi`).
- `shared.ts`: tipos y constantes compartidos entre main, preload y renderer (`Settings`, `ExportFormat`, `SUPPORTED_LANGUAGES`, canales `IPC`, formatos/tamaños de exportación, tipos de progreso de apertura/exportación/actualización, tipos de draft (`AutoSaveDraft`, `RestoredDraft`), sesión (`SessionState`, `SessionEntry`), alteraciones externas (`DocumentChangedEvent`, `SaveOptions`) y métricas de performance).
- `ipcInput.ts`: normaliza valores venidos del renderer por IPC (`sanitizeSettingsPatch`, `sanitizeSession`, `sanitizeDraft`, `suggestedMarkdownName`, `isMarkdown`). Todo payload del renderer pasa por aquí antes de ser persistido o usado en diálogo nativo.
- `assetPaths.ts` / `assetCache.ts`: autorización y caché del protocolo `moji-asset://` (`assetPathFromUrl`, `isPathWithin`, `authorizedAsset`, `assetContentType`, `AssetCache`). Resuelve por `realpath` y sólo sirve imagen dentro de directorio liberado por el documento abierto; la caché evita relectura de disco por metadato (tamaño/mtime).
- `documentStream.ts` / `documentDecoder.ts`: lectura de archivo en chunks (`readFileChunks`) entregada al renderer vía `MessagePort` como bytes UTF-8 (canal `file:read-path-stream`), evitando materializar la cadena entera en el main; `stripLeadingBom` remueve BOM de UTF-8 con firma.
- `documentWatcher.ts`: `DocumentWatcher` observa las carpetas de los documentos abiertos (no el archivo, para sobrevivir a guardado atómico por rename) y compara con la versión conocida por el renderer (`size`/`mtimeMs`/sha256 registrados al final del stream de lectura y después de cada save). Notifica `IPC.documentChanged` (`modified`/`deleted`) sólo cuando los bytes cambian, sin repetir el mismo estado; `checkAll` corre en el `focus` de la ventana como fallback para `fs.watch`.
- `openPool.ts`: `mapWithConcurrency` para abrir múltiples archivos en paralelo con límite de concurrencia, usado en el flujo de apertura en lote (`openManyProgress`/`openManyDone`).
- `fileCapabilities.ts`: detección de capacidades del sistema de archivos relevantes para apertura/grabación.
- `settings.ts`: persiste ajustes del usuario en `settings.json` en el `userData`; resuelve idioma inicial a partir del locale del SO; aplica límites numéricos (`boundedNumber`).
- `drafts.ts` / `draftStore.ts` / `draftJournal.ts` / `draftCapacity.ts`: persisten drafts internos de documentos sin ruta y de las alteraciones por guardar de archivos (con `path` y `baseHash`, el hash de la versión del disco sobre la que las ediciones fueron hechas) en `drafts/` en el `userData`. `draftJournal` graba un journal append-only de ediciones (`appendDraftEdits`) en vez de reescribir el draft entero a cada tick; `draftCapacity` calcula límites de memoria/disco (`DraftPersistProblem`) y rechaza la grabación cuando la máquina no soporta el resultado, siempre informando los números detrás del rechazo.
- `export.ts`: exporta documento activo como PDF (vía `printToPDF` en `BrowserWindow` oculta), PNG (vía captura en porciones + worker de PNG) u HTML (grabación directa). Soporta A4/Letter/Legal y portrait/landscape, con progreso por fase (`ExportPhase`) reportado al renderer.
- `png.ts` / `pngWorker.ts` / `pngScanlines.ts` / `pngScanlineConverter.ts`: codificación PNG de la exportación ejecutando el loop de píxeles (`toScanlines`) en `worker_threads`, aislado del encoder para poder ser reutilizado y probado aisladamente.
- `benchmark.ts` / `performance.ts`: recolección local de métricas de performance (`PerformanceMetric`/`PerformanceReport`, nunca con contenido de documento, rutas o datos del usuario) y scripts de benchmark (`benchmark:corpus`, `benchmark:ipc`, `benchmark:record`, `benchmark:compare`) fuera del bundle de la app.
- `updater.ts`: gestiona verificación, descarga e instalación de GitHub Releases con `electron-updater`; habilitado sólo en Windows NSIS empaquetado y Linux AppImage.

### Renderer (`src/`)

- `App.tsx`: estado principal (documentos, pestaña activa, modo view/edit/split/search/export, tema Markdown, drag-drop, outline scroll-spy, conteo de palabras/líneas/tokens, progreso de apertura/exportación, estado de actualización).
- `src/components/`: componentes React incluyendo `AboutDialog`, `ConfirmDialog`, `DocumentTabs`, `Editor`, `ExportDialog`, `ExternalChangeDialog`, `ExportProgress`, `FontSizeButton`, `MermaidDiagramDialog`, `OpenProgress`, `OutlineTree`, `Preview`, `SettingsButton`, `SettingsDialog`, `Sidebar`, `SplitView`, `StatusBar`, `TopBar`, `UpdateNotice`, `Welcome`, `icons`.
- `SplitView.tsx`: muestra editor y preview lado a lado durante la edición (controlado por `settings.splitView`), con divisor ajustable (`settings.splitRatio`, 20-80%) y ancho mínimo de workspace (`SPLIT_MIN_WIDTH_PX`) por debajo del cual el split no cabe.
- `src/lib/`: utilitarios incluyendo `draftEdits`, `draftFailure`, `editorIndent`, `exportHtml`, `markdown`, `markdownCore`, `markdownWorkerClient`/`markdownWorkerProtocol` (renderización Markdown en worker), `mermaid`/`mermaidGuide`, `outline`, `performanceMetrics`, `previewLayoutMetrics`, `previewSchedule`, `previewScroll`, `previewSearch`, `previewSelection`, `previewVirtualization`, `search`, `splitScroll` (sincroniza scroll entre editor y preview en el split view), `useDebounced`.
- `src/locales/`: archivos JSON de traducción para todos los idiomas definidos en `SUPPORTED_LANGUAGES`.
- `src/styles/`: `theme.css` (tokens), `markdown.css` (preview/exportación), `app.css` (layout).
- `src/types/`: `api.d.ts` (tipado de la API del preload), `vite-env.d.ts`.

### Otros directorios

- `samples/`: documentos Markdown de referencia empaquetados con la app.
- `scripts/`: scripts auxiliares para `electron-vite`, instalación del binario de Electron y benchmarks (`generate-benchmark-corpus`, `measure-ipc-transport`, `run-benchmark`, `compare-benchmark`).
- `build/`: íconos y recursos para `electron-builder`.
- `odd/specs/`: especificaciones de comportamiento actuales.

### Stack técnica

- Markdown renderizado por `markdown-it` con plugins (`markdown-it-anchor`, `markdown-it-task-lists`, `markdown-it-footnote`, `markdown-it-deflist`, `markdown-it-sub`, `markdown-it-sup`, `markdown-it-mark`, `markdown-it-ins`, `markdown-it-abbr`, `markdown-it-emoji`, `markdown-it-texmath`), fórmulas LaTeX vía `katex`, código destacado con `highlight.js`, diagramas con `mermaid` y HTML sanitizado con `DOMPurify`. La renderización corre en worker (`markdownWorkerClient`/`markdownWorkerProtocol`) para no bloquear la UI en documentos grandes.
- Editor basado en CodeMirror 6 (`@codemirror/commands`, `@codemirror/lang-markdown`, `@codemirror/search`).
- Internacionalización con `i18next` + `react-i18next`.
- Build/desarrollo con `electron-vite`.
- Empaquetado con `electron-builder` (NSIS para Windows, AppImage/deb para Linux, DMG/ZIP universal para macOS).
- Actualización automática con `electron-updater` y metadatos publicados en GitHub Releases. Indisponible en macOS: builds no firmadas no pueden autoactualizarse.
- Node exigido: `^20.19.0 || >=22.12.0` (Vite 7 / electron-vite 5, y `require()` de ESM en el empaquetado). Declarado en `engines` en el `package.json`.

### Formatos de exportación soportados

`pdf`, `html`, `png` (definido en `ExportFormat` en `electron/shared.ts`).

### Idiomas soportados

`en`, `en-GB`, `pt-BR`, `pt-PT`, `es`, `fr`, `de`, `it`, `nl`, `ar`, `hi`, `ja`, `zh`, `zh-TW`, `ru` (definido en `SUPPORTED_LANGUAGES` en `electron/shared.ts`).

## Reglas de Código

- Escribir código claro, organizado y de fácil mantenimiento.
- Respetar la estructura actual: `electron/main.ts` para ventana/IPC/ciclo de vida; `electron/preload.ts` para puente seguro; `electron/shared.ts` para tipos/contratos; `electron/settings.ts` para persistencia; `electron/export.ts` para exportación; `src/` para renderer/componentes/libs/estilos/locales.
- Mantener `nodeIntegration: false`, `contextIsolation: true` y `sandbox: true` en el renderer.
- Sanitizar HTML renderizado antes de usar `dangerouslySetInnerHTML`.
- Abrir links externos en el navegador del sistema (`shell.openExternal`), no dentro de la app.
- Tratar archivos soportados como `.md` y `.markdown`.
- Proteger cierre de documento/app cuando haya alteraciones no guardadas (flujo `requestClose` -> `confirmClose` -> `forceQuit`).
- Distinguir cerrar ventana de terminar app: en macOS la ventana cerrada no termina el proceso. Toda salida (Cmd+Q, Quit del Dock, `before-quit`) pasa por `requestQuit` -> guarda de no guardados -> `app.quit()`.
- Menú de aplicación existe sólo en macOS, donde el sistema enruta los atajos de área de transferencia (Cmd+C/V/X/A) por el menú; sin él el renderer nunca los recibe. Mantener los roles por defecto de Edit al tocar el menú.
- Al agregar formato de exportación, actualizar `ExportFormat` en `electron/shared.ts`, filtros en `electron/export.ts`, UI en `ExportDialog.tsx`, traducciones en los locales y documentación.
- Al agregar idioma, actualizar `SUPPORTED_LANGUAGES` en `electron/shared.ts`, crear locale JSON en `src/locales/` y documentar.
- Paneles inline del workspace (exportación, ajustes, acerca de) comparten la estructura de `.export-dialog`; reutilizar ese patrón al crear nuevos.
- Mostrar la versión de la app a partir de `package.json`, no con string fija.
- Al modificar `electron/shared.ts`, verificar consistencia con `electron/preload.ts` (API expuesta) y handlers en `electron/main.ts`.
- Ajustes de usuario persisten vía `electron/settings.ts` en JSON; agregar nuevos campos con valores default y validación de límites (`boundedNumber`).
- Lista de archivos recientes usa `settings.recentFiles`, límite `MAX_RECENT_FILES` en `electron/shared.ts`, y debe mantener rutas deduplicadas en orden más-reciente primero.
- Diálogos nativos de abrir, guardar como y exportar usan `settings.lastDialogDirectory`; recordar directorio después de operación concluida o ruta elegida.
- Guías Markdown en `samples/` abren en el modo editor con split view activado, mostrando código fuente sólo lectura y preview lado a lado cuando haya ancho suficiente. Permitir selección, copia, búsqueda y scroll sincronizado; no permitir edición, sustitución, atajos de formato, guardar o guardar como sobre recursos empaquetados.
- Documentos nuevos sin archivo deben recibir título localizado: el primero usa `app.untitled`; los siguientes usan el mismo título con secuencia creciente.
- Documentos sin archivo usan draft interno de recuperación por defecto (`settings.autoSave`); reabren en la próxima sesión y remueven el draft al guardar como archivo, cerrar la pestaña o descartar. Cerrar la pestaña de un documento con contenido pregunta siempre (guardar/descartar/cancelar), incluso con draft grabado; sólo salir confía en el draft y no pregunta. Las ediciones se graban vía journal append-only (`draftJournal.ts`) siempre que sea posible; caer a grabación integral del draft sólo cuando el journal reporte `out-of-sync` o `unknown-draft`.
- Archivos con alteraciones por guardar también usan draft con `settings.autoSave`: salir no pregunta y reabren con las alteraciones, incluso con `settings.reopenFiles` desactivado; cerrar la pestaña sigue preguntando. Cuando el archivo vuelve a quedar igual al disco (guardar, recargar o deshacer), el draft es removido y el documento recibe un `draftId` nuevo (el `DraftStore` nunca reutiliza ids).
- Sesión: `settings.session` guarda las pestañas (`path` y/o `draftId`) y la activa; el arranque las restaura por ese orden. Archivos sin draft sólo reabren con `settings.reopenFiles`. Nunca grabar la sesión antes de restaurarla.
- Disposición: `settings.viewMode` (grabado sólo con documentos abiertos), `settings.outlineVisible`, `settings.previewFluidWidth` y `settings.windowMaximized` (este grabado por el main) son restaurados en el arranque.
- Posición de lectura por documento: línea del código fuente (fraccionaria) en la parte superior de la vista, la misma coordenada de `splitScroll.ts`, guardada en `session.documents[].scrollLine` (con debounce y al salir) y repuesta al activar la pestaña. Durante la reposición, ignorar el scroll de esa pestaña.
- Estado alterado compara el texto con `savedContent` (normalizado a `\n`, como el CodeMirror), sólo cuando la longitud coincide, para que deshacer hasta el original limpie la marca.
- Rechazo de grabación de draft (`DraftPersistProblem`) debe siempre informar la razón (`memory-budget`/`disk-space`) y los números involucrados (`requiredBytes`/`availableBytes`) a la UI, nunca un error genérico.
- Alteraciones externas a documentos abiertos: documento sin alteraciones locales recarga en silencio con aviso; con alteraciones locales o archivo removido, `ExternalChangeDialog` pregunta (recargar/guardar/guardar como/mantener) sólo para la pestaña activa, nunca cambiando de pestaña sola. `IPC.save` rechaza con `error: 'conflict'` cuando el disco divergió de la versión conocida; sólo escribir por encima con `{ overwrite: true }` después de confirmación explícita. Guías en `samples/` no son observadas.
- Apertura de documentos grandes usa lectura en stream por chunks (`documentStream.ts`) vía `MessagePort`; apertura de múltiples archivos usa `mapWithConcurrency` (`openPool.ts`) y reporta progreso incremental (`openManyProgress`/`openManyDone`).
- Atajos globales deben respetar composición de texto, prevenir comportamiento por defecto cuando accionados y tener referencia localizada en Ajustes.
- Atajos de formato Markdown pertenecen al keymap del CodeMirror; preservar selección y foco después de aplicar la transformación.
- Exportaciones PDF y PNG deben dividir líneas largas de bloques de código, sin cortar contenido horizontalmente. La exportación PNG usa porciones (`slice`/`slices`) codificadas por worker thread (`pngWorker.ts`), reportando progreso por fase (`ExportPhase`).
- Métricas de performance (`PerformanceMetric`) nunca pueden contener contenido de documento, rutas de archivo u otros datos del usuario.

## Split View

- El split view (editor + preview lado a lado) sólo aparece durante edición y es controlado por `settings.splitView`; la proporción entre los paneles usa `settings.splitRatio` (20-80%, por defecto 50%) y no puede ser aplicada cuando el workspace sea menor que `SPLIT_MIN_WIDTH_PX`.
- Scroll del editor y del preview debe permanecer sincronizado en el split view (`src/lib/splitScroll.ts`); la sincronización usa la posición lógica en el documento, no sólo píxeles, para mantenerse correcta después de re-render del preview (ej.: cambio de tema).
- La dirección de la sincronización acompaña la interacción del usuario, incluso clic en la barra sin desplazamiento, sin timeout que permita a eventos de layout atrasados tomar el control. Reutilizar las posiciones de los headings mientras el layout no cambie y preservar las barras nativas.
- Al llegar al fin del scroll del editor, alinear el preview al fin también, incluso después de tipear o insertar líneas. Considerar la fracción visible de líneas partidas y aguardar la medición del CodeMirror al sincronizar desde el preview, evitando saltos en la edición siguiente.
- Patches de DOM del preview (tema, highlight, mermaid) deben ser reaplicados después de cualquier re-render que sustituya el HTML, incluso dentro del split view.

## Modales y Diálogos

- Todo modal, incluyendo los actuales y futuros, sigue el chrome del tema activo (claro u oscuro), superficie `--modal-surface`, borde `--modal-border`, sombra `--shadow` y controles compactos neutros.
- Encabezados de modal usan título claro, ícono sin color de acento, acción de cerrar separada de las demás acciones y espacios definidos por tokens. Controles de navegación o acciones auxiliares permanecen neutros hasta hover/foco.
- Todo modal debe aceptar arrastre por los cuatro bordes y cuatro esquinas, respetar tamaño mínimo y límites de la ventana y mantener el borde opuesto fijo al redimensionar por izquierda o arriba.
- Cuando haya backdrop, `Escape` y clic fuera del contenido cierran/cancelan sólo cuando esto sea seguro para el flujo; interacciones internas no pueden propagarse al backdrop.
- Modales y diálogos deben tener `role="dialog"`, rótulo accesible, botones icónicos con `title`/`aria-label` y contraste AA.

## Diagramas Mermaid

- Todo bloque Mermaid válido debe renderizar en el preview, sin filtro por tipo de diagrama; usar tema Mermaid `default` en el preview claro y `dark` en el preview oscuro.
- Clic en un diagrama abre el visualizador `.diagram-modal`. El encabezado muestra nombre declarado del diagrama (o su tipo), ícono neutro, navegación central `< actual/total >` y controles de zoom, ajuste, descarga y cierre.
- La navegación entre diagramas debe preservar posición en la colección, deshabilitar la flecha cuando no haya anterior/siguiente y no aplicar color de acento a esas flechas ni al ícono del título.
- Zoom del visualizador usa sólo niveles fijos de 10% a 1000%, incluye `Ajustar a la vista`, permite pan libre por arrastre y muestra el minimapa sólo por encima de 100%.
- El minimapa representa el área de trabajo (diagrama, viewport y margen vacío), acepta clic/arrastre en los dos ejes y no debe imponer límites al pan del canvas.
- El visualizador hereda el patrón global de modales y usa mínimo de 480x360px.
- Exportación individual del diagrama genera PNG por el IPC seguro y sugiere nombre `archivo-nombre-del-diagrama-n.png`; remover caracteres inválidos de nombre de archivo antes de enviar al diálogo nativo.
- El área de trabajo y el SVG siguen el tema actual del preview, sin alterar artificialmente colores del diagrama más allá del tema Mermaid correspondiente.

## Búsqueda y Sustitución

- Campos de búsqueda y de sustituir usan `type="search"` con botón X nativo para limpiar el texto (estilizado vía `::-webkit-search-cancel-button` en `src/styles/app.css`).
- Búsqueda en el preview abre popover con contador actual/total y acciones anterior/siguiente; al alternar a editar, el popover asume modo de sustitución con campo de destino, línea de navegación anterior/siguiente y línea separada para sustituir/sustituir todo.
- El match activo usa resaltado amarillo en el preview (`search-highlight--active`) y editor (`cm-external-searchMatch--active`); los demás matches usan color accent por defecto. Anterior/siguiente mueve el resaltado activo junto con el contador y el scroll.
- El flujo pasa `searchTerm`/`activeSearchIndex` al preview y al editor; `activeSearchIndex` controla el resaltado del match activo.

## Reglas de Layout y Diseño

El patrón visual está documentado en `odd/rules/DESIGN.md`.

- Usar `src/styles/theme.css` como fuente de tokens.
- El tema vale para la aplicación entera (chrome, editor, modales y preview). La preferencia `settings.appearance` (`system`/`light`/`dark`, por defecto `system`) es aplicada en `nativeTheme.themeSource` en el main; el renderer lee el tema resuelto por `prefers-color-scheme` y graba `data-theme` en el `<html>`. El botón sol/luna de la top bar graba la elección explícita opuesta al tema actual; Ajustes > General permite volver a `Sistema`. Exportación (HTML/PDF/PNG) siempre usa el tema claro.
- Todo token de color del chrome necesita valor en las dos paletas de `theme.css` (`:root` oscuro y `:root[data-theme='light']`).
- La fuente por defecto de visualización es `Inter`; no alterar el valor por defecto, removerla de los ajustes o cambiarla por las fuentes del sistema sin pedido explícito del usuario.
- Reutilizar clases/componentes existentes antes de crear variaciones.
- La ventana no tiene title bar nativa; la top bar ocupa la parte superior y debe mantener libre el área de los controles nativos (`data-platform`/`data-fullscreen` en `<html>`). Todo elemento interactivo nuevo en la top bar necesita `-webkit-app-region: no-drag`. En Windows/Linux los colores del overlay de los controles (`titleBarOverlay()` en `electron/main.ts`) reflejan `--chrome-bg` y `--text-muted` del tema resuelto y son actualizados en `nativeTheme` `updated`; mantener en sincronía al cambiar esos tokens.
- Mantener layout compacto: top bar, pestañas de documentos, sidebar/outline, workspace (editor, preview o split view) y status bar.
- Priorizar lectura, contraste, truncamiento de textos largos y estados visuales previsibles.
- No usar colores, sombras, radios o espaciados sueltos cuando haya token existente.
- Garantizar que textos no desborden botones, pestañas, popovers o diálogos.
- Crear nuevas soluciones visuales sólo cuando haya necesidad real de producto, usabilidad o escala.

## Documentación

- `README.md` debe describir uso, recursos y comandos reales del proyecto.
- `odd/rules/DESIGN.md` debe reflejar tokens y componentes implementados.
- Actualizar la versión mostrada en el README, `package.json` y CHANGELOG al preparar una nueva versión; `pnpm-lock.yaml` no registra la versión del proyecto y no cambia por eso.
- Actualizar referencias de versión visibles en el HTML y en los locales al preparar una nueva versión, mientras la pantalla Acerca de sigue leyendo `package.json`.
- No prometer recursos incompletos como listos; si es necesario, marcar como en curso.
- Actualizar README, DESIGN y reglas cuando cambie arquitectura, exportación, temas, idiomas o flujo principal.

## Guard Rails

- No ejecutar comandos directamente en ambiente de producción.
- No hacer alteraciones destructivas o irreversibles sin confirmación explícita y explicación del impacto.
- No introducir dependencias, abstracciones, estilos o estructuras sólo por preferencia personal.
- No ignorar impacto en seguridad, desempeño, usabilidad, mantenimiento o consistencia visual.
- No editar archivos generados o lockfiles sin necesidad ligada al pedido.
