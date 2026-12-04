# Sistema de diseño

Este archivo describe el estándar visual actual de Moji.

Fuente de verdad de los tokens: [`src/styles/theme.css`](../../src/styles/theme.css). Los componentes y las pantallas deben usar estos tokens antes de crear nuevos colores, medidas o variantes.

## Principios

- Lectura primero: vista previa limpia, columna centrada y cromo discreto.
- Consistencia por tokens CSS; evitar valores sueltos en los componentes.
- Tema claro/oscuro único para toda la aplicación (cromo, editor, modales y vista previa), siguiendo el sistema por defecto; los archivos exportados siempre claros.
- Controles compactos, previsibles y hechos para uso repetido.
- Reutilizar componentes/clases existentes antes de crear nuevas variaciones.

## Estructura

La aplicación Electron usa un shell en capas:

- **Barra superior** (`.topbar`): dos líneas sobre `--chrome-bg`. La primera línea contiene acciones de archivo (*Nuevo*, *Abrir*, *Guardar*) y un campo de búsqueda con botón de reemplazo. La segunda línea contiene el selector segmentado *Vista previa / Editor / Exportar* y acciones de tema, ajustes y acerca de (icono de información). Los atajos globales enfocan búsqueda/reemplazo, alternan paneles o ejecutan acciones sin cambiar el diseño.
- **Pestañas de documentos** (`.document-tabs`): barra horizontal debajo de la barra superior, visible cuando hay documentos abiertos. Cada pestaña tiene un ancho estable, un marcador de cambios y un botón de cierre.
- **Menú de pestañas** (`.document-tab__menu`): menú contextual compacto que se abre con un botón de icono en la pestaña activa; ofrece cerrar otras pestañas, cerrar las pestañas a la derecha, cerrar las guardadas y cerrar todas.
- **Cuerpo** (`.body`): barra lateral + área principal.
- **Barra lateral** (`.sidebar`): columna de `--sidebar-w`, visible con un documento abierto. En los modos de vista previa y editor muestra el árbol de índice generado a partir de los encabezados (anidado por nivel); en la vista previa resalta el encabezado activo.
- **Principal/espacio de trabajo** (`.main`, `.workspace`): renderiza la bienvenida, la vista previa, el editor, el diálogo de exportación en línea, el panel de ajustes en línea o el panel de acerca de en línea.
- **Barra de estado** (`.statusbar`): pie de página de `--statusbar-h`. A la izquierda muestra la marca; a la derecha muestra el enlace de la guía de Markdown (abre la muestra integrada en el editor con la vista dividida activada, el código fuente de solo lectura a la izquierda y la vista previa a la derecha) y los recuentos de líneas, tokens y palabras del documento activo. La guía reutiliza el divisor, el desplazamiento sincronizado y el límite mínimo de ancho de la vista dividida; la búsqueda sigue disponible, con guardar y reemplazar deshabilitados.

## Temas

La preferencia `settings.appearance` acepta `system` (predeterminado), `light` o `dark`. El main la aplica en `nativeTheme.themeSource`, lo que también ajusta los controles nativos; el renderizador lee el tema resuelto mediante `prefers-color-scheme` y escribe `data-theme="light|dark"` en `<html>` antes del primer renderizado.

- `:root` define la paleta oscura completa (cromo + lectura).
- `:root[data-theme='light']` redefine todos los tokens de color para la paleta clara, incluidos `--modal-*`, `--nav-*`, `--segment-*`, las scrollbars, `--shadow` y `color-scheme`.
- El botón sol/luna de la barra superior alterna toda la aplicación y guarda la elección explícita; Ajustes > General > Tema ofrece Sistema / Claro / Oscuro.
- El logo (`logo-mark-light.png`) recibe `filter: invert(1) hue-rotate(180deg)` en el tema claro.

La vista previa usa `data-md-theme` igual al tema resuelto; la exportación usa siempre `data-md-theme="light"`, que sobrescribe solo los tokens de lectura sobre la raíz oscura:

- `--bg`
- `--bg-elevated`
- `--text`
- `--text-muted`
- `--border`
- `--border-strong`
- `--accent`
- `--code-bg`
- `--code-text`
- `--code-border`
- `--table-header-bg`
- `--table-stripe-bg`
- `--hl-*`


## Tokens

| Token | Valor actual |
|-------|-------------|
| `--font-sans` | `'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, Ubuntu, Cantarell, sans-serif` |
| `--font-mono` | `'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace` |
| `--reading-width` | `760px` |
| `--reading-width-min` | `480px` |
| `--reading-width-fluid` | `100%` |
| `--radius` | `8px` |
| `--radius-sm` | `5px` |
| `--space-1..6` | `4, 8, 12, 16, 24, 32px` |
| `--toolbar-h` | `44px` |
| `--topbar-h` | `52px` |
| `--traffic-lights-w` | `68px` |
| `--statusbar-h` | `34px` |
| `--sidebar-w` | `260px` |
| `--shadow` | sombra leve para el popover de reemplazo y los diálogos |

## Colores

### Tema oscuro (`:root`)

| Token | Valor |
|-------|-------|
| `--bg` | `#1e1e1e` |
| `--bg-elevated` | `#252526` |
| `--bg-inset` | `#2b2b2b` |
| `--text` | `#e7e7e7` |
| `--text-muted` | `#9aa0a6` |
| `--border` | `#3a3a3a` |
| `--border-strong` | `#4a4a4a` |
| `--accent` | `#4c9aff` |
| `--accent-hover` | `#63a9ff` |
| `--accent-contrast` | `#0b1a33` |
| `--code-bg` | `#282c34` |
| `--code-text` | `#abb2bf` |
| `--code-border` | `#3a404b` |
| `--table-header-bg` | `#252526` |
| `--table-stripe-bg` | `#252526` |
| `--danger` | `#ff6b6b` |
| `--brand` | `#6ea8ff` |
| `--sidebar-bg` | `#1a1a1b` |
| `--chrome-bg` | `#202021` |
| `--nav-hover-bg` | `#2a2a2c` |
| `--nav-active-bg` | `#24314a` |
| `--nav-active-text` | `#7cb0ff` |
| `--segment-track` | `#2a2a2c` |
| `--segment-active-bg` | `#38383a` |
| `--scrollbar-track` | `#202021` |
| `--scrollbar-thumb` | `#4c9aff` |
| `--scrollbar-thumb-hover` | `#63a9ff` |

### Tema claro (`:root[data-theme='light']`)

Tokens de lectura iguales a los de la tabla `data-md-theme='light'` de más abajo, más:

| Token | Valor |
|-------|-------|
| `--bg-inset` | `#eceff3` |
| `--accent-hover` | `#1f5dd6` |
| `--accent-contrast` | `#ffffff` |
| `--danger` | `#cf222e` |
| `--brand` | `#2f6fed` |
| `--sidebar-bg` | `#f6f7f9` |
| `--chrome-bg` | `#f3f4f6` |
| `--nav-hover-bg` | `#e8ebef` |
| `--nav-active-bg` | `#dde8fc` |
| `--nav-active-text` | `#1f5dd6` |
| `--segment-track` | `#e8ebef` |
| `--segment-active-bg` | `#ffffff` |
| `--scrollbar-track` | `#f3f4f6` |
| `--modal-bg` / `--modal-surface` / `--modal-inset` | `#ffffff` / `#f6f7f9` / `#eceff3` |
| `--modal-text` / `--modal-text-muted` / `--modal-border` | `#1f2328` / `#656d76` / `#d5dae0` |

### Markdown claro (`[data-md-theme='light']`, usado en la exportación)

| Token | Valor |
|-------|-------|
| `--bg` | `#ffffff` |
| `--bg-elevated` | `#f6f7f9` |
| `--text` | `#1f2328` |
| `--text-muted` | `#656d76` |
| `--border` | `#d5dae0` |
| `--border-strong` | `#c2c9d1` |
| `--accent` | `#2f6fed` |
| `--code-bg` | `#f4f6f8` |
| `--code-text` | `#24292f` |
| `--code-border` | `#d8dee4` |
| `--table-header-bg` | `#f8fafc` |
| `--table-stripe-bg` | `#f5f7fa` |
| `--scrollbar-track` | `#f6f7f9` |
| `--scrollbar-thumb` | `#2f6fed` |
| `--scrollbar-thumb-hover` | `#1f5dd6` |

## Componentes

- **Barra superior** (`.topbar`): columna flexible, `--chrome-bg`, ocupa la parte superior de la ventana (sin barra de título nativa). El espacio vacío arrastra la ventana (`-webkit-app-region: drag`); los botones, inputs, grupos y popovers internos usan `no-drag`. La primera línea reserva espacio para los controles nativos: `--traffic-lights-w` a la izquierda en macOS (eliminado en pantalla completa mediante `data-fullscreen`) y el ancho del overlay (`env(titlebar-area-*)`) a la derecha en Windows/Linux.
- **Botones de archivo** (`.filegroup`, `.filegroup__btn`): altura 30px, icono + texto, borde `--border`, hover en `--bg-inset`.
- **Búsqueda/reemplazo** (`.topbar__search`, `.topbar__replace-popover`): la búsqueda mantiene una altura de 30px, fondo `--bg`, borde `--border` y tipografía de 13px. Al buscar en la vista previa, un popover compacto muestra la ocurrencia actual/total y la navegación anterior/siguiente. En el editor, el mismo popover muestra el campo de destino y el contador; la navegación anterior/siguiente ocupa una línea propia, seguida de la línea de reemplazar una ocurrencia o reemplazar todas. La coincidencia activa usa amarillo con contorno; las demás coincidencias permanecen en el color de acento.
- **Segmento** (`.segment`, `.segment__btn`): riel `--segment-track`, botones de 30px, activo en `--segment-active-bg`.
- **Botón de icono** (`.iconbtn`): 34x34px, sin borde visible por defecto, hover en `--bg-inset`, activo con `--accent`.
- **Tamaño de fuente** (`.font-size-control`, `.font-size-popover`): botón de icono antes del tema, disponible en la lectura y en el editor. Abre un popover compacto con acciones de reducir/aumentar, restaurar el valor predeterminado (16px en la vista previa, 14px en el editor) y el valor actual entre 12px y 24px. La vista previa y el editor tienen tamaños separados; en la vista dividida el control sigue al panel tocado por última vez. El tamaño se guarda en los ajustes y se mantiene entre sesiones.
- **Ancho de lectura** (`.markdown-body--fluid`): el panel de ajustes define el ancho de lectura en porcentaje (20-100%, pasos de 5%, persistido, 60% predeterminado), aplicado mediante `--reading-width` en el elemento; la vista previa mantiene un piso legible de `--reading-width-min`, limitado al espacio disponible en ventanas estrechas. El botón de icono disponible solo en la vista previa alterna entre el ancho configurado y el ancho total del panel. El estado activo usa `--accent`; en Moji Next la alternancia persiste y se restaura en el arranque, igual que el modo y los temas.
- **Pestañas de documentos** (`.document-tabs`, `.document-tab`): altura 35px; la pestaña activa usa `--bg` y un filete superior `--accent`; el marcador de cambios usa `--accent`; el menú de la pestaña activa usa un popover en `--bg-elevated`, borde `--border`, sombra `--shadow` y acciones compactas de 30px.
- **Barra lateral / índice** (`.sidebar`, `.outline-tree`, `.outline-item`): el índice aparece en los modos de vista previa y editor como un árbol anidado por nivel de encabezado. Cada grupo (`.outline-tree__children`) tiene una línea guía vertical `--border`. Los encabezados con hijos son plegables mediante un chevron; el botón en la parte superior del panel (`.outline-head__toggle`) expande/colapsa todo. Los prefijos `Requirement:`/`Scenario:` se convierten en iconos (`IconBlock`/`IconFlow`) y salen del texto; Requirement usa un peso mayor y `--text`, Scenario se sangra con `--text-muted`. Los títulos largos se parten en hasta 2 líneas con el `title` completo al pasar el cursor. El elemento activo usa `--nav-active-text`, fondo tenue `--nav-active-bg` y barra `inset 2px --accent`. En la vista previa, el elemento activo acompaña el desplazamiento mediante scroll-spy (`getActivePreviewHeadingId` en `src/lib/previewScroll.ts`); al hacer clic se desplaza suavemente hasta el encabezado. En el editor, al hacer clic se mueve el cursor y el desplazamiento hasta la línea Markdown del encabezado.
- **Vista previa** (`.markdown-body`): ancho `--reading-width` (porcentaje configurado en el panel, 60% predeterminado), con piso responsivo `--reading-width-min`, o `--reading-width-fluid` cuando el alternador de la barra superior está activo; padding `--space-6 --space-5`, tipografía configurable desde el panel de ajustes (16px predeterminado, línea 1.7), encabezados con jerarquía clara y código en `--code-bg`. Los bloques de código usan `.code-block` y muestran `.code-copy-button` en hover/foco; el botón desaparece durante la selección de texto.
- **Modales y diálogos**: todos usan el cromo del tema activo con `--modal-bg`/`--modal-surface`, borde `--modal-border`, radio `--radius` y sombra `--shadow`. El encabezado compacto tiene un título claro, un icono neutro y un cierre separado de las acciones; los botones de icono mantienen un color neutro y usan hover/foco predecible. Las asas invisibles y los cursores permiten redimensionar por los cuatro bordes y las cuatro esquinas; el tamaño mínimo y los límites de la ventana evitan la pérdida de contenido, y las asas izquierda/superior preservan el borde opuesto. El backdrop, cuando existe, oscurece el fondo y cierra solo en flujos seguros.
- **Visor Mermaid** (`.diagram-modal`): especialización del patrón de modal. Al hacer clic en el diagrama se abre un área de trabajo punteada en el tema actual de la vista previa y un SVG Mermaid en la paleta clara/oscura correspondiente. Encabezado: nombre del diagrama a la izquierda; navegación central compacta `< actual/total >`, con flechas neutras y gruesas; acciones a la derecha. Los controles de zoom son `−`, un selector con niveles fijos de 10% a 1000%, `+` y *Ajustar a la vista*. La descarga de PNG queda separada por un espacio pequeño y el cierre por un espacio mayor. El pan es libre por arrastre; `Escape` o un clic en el fondo cierran el modal. El minimapa aparece solo por encima de 100%, representa el diagrama + el viewport + el margen del lienzo, y acepta clic/arrastre horizontal y vertical. La descarga sugiere `nombre-de-archivo-del-diagrama-n.png`.
- **Editor** (`.editor-pane`, `.cm-editor`): ocupa toda el área principal, fuente mono de 14px, ajuste de línea y tema de CodeMirror del tema activo (One Dark Pro en el oscuro, GitHub light en el claro). El keymap incluye acciones de Markdown para negrita, cursiva, enlace, lista, lista de tareas y bloque de código.
- **Diálogo de exportación** (`.export-dialog`): diálogo en línea centrado, ancho `min(760px, calc(100vw - 32px))`, lista de formatos PDF/HTML/PNG, ajustes de página para PDF.
- **Diálogo de ajustes** (`.settings-dialog`): panel en línea centrado con el mismo patrón que el de exportación, ancho máximo 680px. Las pestañas (`.settings-tabs`) separan General (idioma, tema Sistema/Claro/Oscuro, mantener los documentos nuevos y los cambios sin guardar entre sesiones, reabrir los archivos abiertos al iniciar), Vista previa, Editor y Atajos. Cada grupo (`.settings-section`) es una tarjeta en `--bg-elevated` con encabezado (`.settings-section__heading`) en `--bg-inset`; General y Vista previa usan campos apilados (`.settings-field`) separados por un filete `--border`, con la etiqueta a la izquierda y el control de 36px a la derecha. Los atajos usan una cuadrícula de dos columnas (`.settings-shortcuts`), reducida a una en pantallas estrechas, con las teclas en `.settings-shortcut__key`. Idiomas embarcados actuales: inglés (Estados Unidos y Reino Unido), portugués (Brasil y Portugal), español, francés, alemán, italiano, neerlandés, árabe, hindi, japonés, chino simplificado y tradicional (Taiwán) y ruso; son 15 y la fuente es `electron/shared.ts`.
- **Diálogo Acerca de** (`.about-dialog`): panel en línea centrado que reutiliza la estructura de `.export-dialog`; muestra el nombre de la app, la versión (de `package.json`), el autor, el correo electrónico, el enlace del repositorio y la explicación del nombre. El pie (`.about-dialog__update`) muestra el estado del actualizador y un botón con icono para buscar actualizaciones. Se abre con el botón de información de la barra superior.
- **Diálogo de confirmación** (`.dialog`): modal con fondo oscurecido, ancho `min(420px, 90vw)`, usado para los cambios sin guardar. `.dialog__actions` rompe la línea (`flex-wrap`) cuando los botones no caben.
- **Diálogo de cambio externo** (`ExternalChangeDialog`, reutiliza `.dialog`): avisa que el archivo se modificó en otra aplicación, se eliminó o cambió en el disco antes de guardar. Acciones según el caso: Mantener/Cancelar (también con `Escape` o un clic en el fondo), Recargar o Guardar, Reemplazar (solo en el conflicto al guardar) y Guardar como… como acción principal.
- **Aviso: toast inferior sobre la barra de estado** (`.notice`): el error usa `--danger`.
- **Aviso de actualización** (`.update-notice`): tarjeta compacta fija por encima de la barra de estado, con los estados de versión disponible, progreso, reinicio y error. Usa solo tokens existentes, barra de progreso con `--accent` y error con `--danger`.
- **Botón** (`.btn`, `.btn--primary`): botón de acción estándar usado en la bienvenida. `.btn` tiene borde `--border` y fondo `--bg-elevated`; `.btn--primary` usa `--accent`. Acepta icono + texto.
- **Bienvenida** (`.welcome`): pantalla vacía centrada que se muestra sin documento abierto. Apila el logo (`.welcome__logo`, `src/assets/logo-mark-light.png`), el eslogan (`.welcome__tagline`), el título (`.welcome__title`), las acciones de abrir/crear (`.welcome__actions` con `.btn`/`.btn--primary`), la sugerencia para arrastrar un archivo (`.welcome__hint`) y la lista de archivos recientes cuando existe.
- **Archivos recientes** (`.welcome__recent`): tarjeta opcional de ancho máximo 480px, con fondo `--bg-elevated`, borde `--border`, radio `--radius` y padding `--space-3`. Lista los documentos abiertos recientemente (persistidos en `settings.recentFiles`, límite `MAX_RECENT_FILES`). Cada fila (`.welcome__recent-item`) tiene un botón de abrir (`.welcome__recent-open`: icono, nombre del archivo y ruta truncada) y un botón de eliminar (`.welcome__recent-remove`, visible en el hover). Solo aparece cuando hay entradas.
- **Superposición de arrastre** (`.drop-overlay`): superposición a pantalla completa al arrastrar un archivo Markdown a la ventana.

## Markdown renderizado

La vista previa debe mantener soporte visual para:

- encabezados con anclas
- enlaces
- listas y listas de tareas
- tablas con desbordamiento horizontal
- front matter YAML al inicio del documento como bloque de código `pre.hljs.front-matter` con resaltado YAML
- citas en bloque
- código en línea y bloques con highlight.js
- botón de copiar en los bloques de código, oculto durante la selección del bloque
- diagramas Mermaid renderizados en el tema actual, clicables para abrir el visor `.diagram-modal`
- imágenes responsivas
- resaltado de búsqueda mediante `.search-highlight` cuando la búsqueda está conectada

## Responsividad

- Ventana mínima actual: 640x480.
- El diálogo de exportación pasa a una columna por debajo de 720px.
- La cuadrícula de atajos de los ajustes pasa a una columna por debajo de 720px.
- El texto en las pestañas y el nombre del archivo deben truncarse con puntos suspensivos; en el índice, los encabezados largos se parten en hasta 2 líneas.
- Los controles fijos no deben cambiar de dimensión con el hover, el foco, el marcador de cambios o las etiquetas largas.

## Accesibilidad

- Contraste mínimo AA para el texto principal en los temas claro y oscuro.
- Los objetivos clicables principales con 30px o más.
- Los estados hover/foco deben ser visibles.
- Los botones de icono necesitan `title` o `aria-label`.
- Las acciones principales quedan accesibles desde la barra superior con `title` o `aria-label` en los botones de icono.

## Moji Next: Apple HIG

El fork superpone estos tokens y parte de la estructura anterior en `src/styles/plus-hig.css` (ver `odd/rules/FORK.md`, "Interfaz alineada con las Apple HIG"). En macOS: fuente del sistema (`--font-ui`) con la escala `--text-title1..footnote` (22/17/15/13/12/11px), colores dinámicos del sistema con alfa, material `sidebar` de la ventana detrás del cromo, barra de herramientas unificada de una línea, separadores solo con dos o más documentos, scrollbars nativas y cursor de flecha. En todas las plataformas: acento del sistema (`--system-accent`), anillo de foco `--focus-ring`, `prefers-reduced-motion`, `prefers-contrast`, menús contextuales y alertas nativas, Exportar como sheet y Ajustes en una ventana propia.
