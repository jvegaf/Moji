# Presupuesto de rendimiento

Este documento define el presupuesto aprobado para el Moji Next. Se aplica a builds de producción, sin DevTools abiertas, con el corpus generado por `pnpm run benchmark:corpus`.

## Entorno de referencia

La primera captura debe hacerse tres veces, tras reiniciar la aplicación entre ejecuciones, en esta máquina de referencia:

| Elemento | Referencia |
| --- | --- |
| Sistema | Windows 11 Pro x64, versión 10.0.26200 |
| CPU | AMD Ryzen 7 5800X, 8 núcleos / 16 hilos |
| Memoria | 32 GB |
| GPU | NVIDIA GeForce RTX 3080 |
| Almacenamiento | SSD local; corpus fuera de directorio sincronizado o red |
| Aplicación | build empaquetado de producción, Electron definido en el `pnpm-lock.yaml` |

Cerrar procesos que consuman CPU, disco o GPU de forma relevante. Usar resolución de 1920 × 1080, escala de 100%, energía en modo equilibrado o mejor. Registrar versión de Windows, Electron, commit, perfil de energía y cualquier desviación junto a la captura.

## Captura de línea base

La línea base es la mediana de tres ejecuciones completas del corpus. Cada operación comienza con la aplicación recién abierta; descartar la primera apertura cuando incluya caché o compilación que no ocurra en release. Recoger `window.__mojiPerformance.getReport()` tras cada escenario, sin texto de documento ni rutas.

| Escenario | Operación | Medida |
| --- | --- | --- |
| `plain-1mb.md` | abrir en Editor | `document:open` y tiempo externo hasta editor utilizable |
| `rich-5mb.md` | abrir y mostrar Preview | `markdown:render` + `preview:mount` |
| `layout-tables.md` | montar 458 tablas | `preview:mount` + recuento `preview:dom` |
| `layout-images.md` | montar 565 imágenes y cargar solo la proximidad de la viewport | `preview:mount` + `preview:image-load` |
| `layout-code.md` | montar 585 bloques de código | `preview:mount` + recuento `preview:dom` |
| `layout-formulas.md` | montar 259 fórmulas KaTeX | `preview:mount` + recuento `preview:dom` |
| `plain-1mb.md` | 100 inserciones secuenciales | `editor:transaction-to-frame` p50 y p95 |
| `short-lines-20mb.md` | abrir en Editor | pico de memoria de renderer y main |
| `long-lines-50mb.md` | abrir, insertar, guardar | éxito y pico de memoria |
| `rich-5mb.md` | exportar HTML, PDF y PNG | duración y memoria de la ventana de exportación |
| `many-tabs/` | abrir 24 pestañas | memoria de renderer y main |

`docs/baseline-v1.json` contiene la primera captura observada en build de producción. Recréala con `pnpm run benchmark:record`; el comando graba exports transitorios en `.tmp/benchmark-exports/`. La futura comparación de CI (`PERF-703`) debe calcular media, p50, p95 y pico de memoria a partir de esas capturas. Los límites de abajo son contrato de producto.

Captura diagnóstica PERF-301 de 16/08/2026, en una ronda local: tablas 49,9 ms; imágenes 42,7 ms; código 124,3 ms; fórmulas 195,4 ms. Los valores miden `preview:mount`; sirven para validar composición e instrumentación, no sustituyen la mediana de tres rondas exigida para una línea base de regresión.

## Transporte de documento entre main y renderer

`pnpm run benchmark:ipc` compara los dos transportes posibles para entregar el contenido al renderer. Modela la etapa de clonado estructurado con `v8.serialize`/`v8.deserialize`, que es el mismo algoritmo que usa el IPC de Electron; no mide el pipe de Chromium, por lo tanto sirve para comparar transportes, no como tiempo de apertura de extremo a extremo.

Medición local de 16/08/2026, mediana de tres ejecuciones, chunk de 1 MiB, Node 25.4:

| Documento | Transporte | Total | Payload en el IPC | Pico en main |
| --- | --- | ---: | ---: | ---: |
| 1 MB | string (`invoke`) | 4 ms | 1,9 MB | 4,8 MB |
| 1 MB | bytes (`MessagePort`) | 2 ms | 1,0 MB | 2,0 MB |
| 5 MB | string (`invoke`) | 19 ms | 9,5 MB | 24,0 MB |
| 5 MB | bytes (`MessagePort`) | 11 ms | 5,0 MB | 2,0 MB |
| 20 MB | string (`invoke`) | 58 ms | 38,0 MB | 96,0 MB |
| 20 MB | bytes (`MessagePort`) | 47 ms | 20,1 MB | 2,0 MB |
| 50 MB | string (`invoke`) | 134 ms | 94,9 MB | 240,0 MB |
| 50 MB | bytes (`MessagePort`) | 95 ms | 50,1 MB | 2,0 MB |

La ganancia dominante es memoria, no tiempo. El clonado estructurado de una cadena con acentuación usa dos bytes por carácter, así que el payload cae aproximadamente a la mitad al enviar UTF-8. El pico en main deja de acompañar el tamaño del documento y pasa a ser constante —un chunk más su copia serializada— porque main nunca materializa la cadena completa.

Medición en la aplicación empaquetada, misma ronda de `pnpm run benchmark:record`. `document:open-stream` mide el lado del main; `document:ipc-delivery` mide el camino completo visto por el renderer, incluyendo IPC, decodificación en streaming y context bridge:

| Escenario | Tamaño | Chunks | `document:open-stream` | `document:ipc-delivery` |
| --- | ---: | ---: | ---: | ---: |
| `plain-1mb.md` | 1 MB | 1 | 2 ms | 3 ms |
| `rich-5mb.md` | 5 MB | 5 | 7 ms | 9 ms |
| `short-lines-20mb.md` | 20 MB | 20 | 28 ms | 36 ms |
| `long-lines-50mb.md` | 50 MB | 50 | 65 ms | 73 ms |

## Límites absolutos

| Área | Escenario | Límite |
| --- | --- | ---: |
| Apertura | `plain-1mb.md` hasta editor utilizable, p95 | 1 s |
| Apertura | `rich-5mb.md` hasta editor utilizable, p95 | 3 s |
| Apertura | `short-lines-20mb.md` hasta editor utilizable, p95 | 8 s |
| Apertura | `long-lines-50mb.md` hasta editor utilizable, p95 | 15 s |
| Digitación | `editor:transaction-to-frame`, p95 en 1 MB | 50 ms |
| Digitación | `editor:transaction-to-frame`, p95 en 20 MB | 100 ms |
| Preview | `markdown:render` + `preview:mount`, p95 en 1 MB | 1.5 s |
| Preview | `markdown:render` + `preview:mount`, p95 en 5 MB | 5 s |
| Memoria | renderer en documento de 20 MB | 1.2 GB |
| Memoria | renderer + main + exportación durante escenario de 5 MB | 2.0 GB |
| Exportación | HTML de 5 MB, p95 | 5 s |
| Exportación | PDF de 5 MB, p95 | 15 s |
| Exportación | PNG de 5 MB, p95 | 20 s |
| Resistencia | 50 MB: abrir, editar y guardar | sin crash, sin pérdida de contenido |

La memoria usa el mayor valor disponible entre `usedJSHeapBytes`, memoria del proceso y proceso de exportación. Si la plataforma no expone el contador necesario, el escenario registra `unsupported` y no convierte la ausencia en cero.

## Política de regresión en CI

El benchmark corre fuera de la suite unitaria rápida, en un ejecutor Windows dedicado y estable. Cada escenario corre tres veces; CI compara la mediana de duración y el mayor pico de memoria contra `baseline-v1.json` generado en la misma clase de ejecutor.

- Duración: regresión relativa máxima de 15%.
- Memoria: regresión relativa máxima de 10%.
- Los picos de 0 a 50 ms tienen margen fija de 10 ms para evitar fluctuación del reloj.
- CI falla solo si la métrica supera el límite absoluto **y** la tolerancia relativa. Esto mantiene el presupuesto firme sin bloquear por ruido del ejecutor.
- Una nueva línea base exige un PR explícito, el resultado completo adjunto y justificación. No actualizar la línea base para enmascarar una regresión.
- Una falla por entorno no disponible, métrica ausente o corpus inválido es error de infraestructura, no una aprobación automática.

## Formato mínimo de `baseline-v1.json`

```json
{
  "schemaVersion": 1,
  "commit": "<git-sha>",
  "environment": {
    "os": "Windows 11 Pro 10.0.26200 x64",
    "cpu": "AMD Ryzen 7 5800X",
    "memoryBytes": 34269659136,
    "electron": "<version>",
    "appVersion": "<version>"
  },
  "scenarios": {
    "plain-1mb/open": { "medianMs": 0, "p95Ms": 0, "peakMemoryBytes": 0 }
  }
}
```
