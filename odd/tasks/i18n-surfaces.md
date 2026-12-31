# Inventario cerrado de superficies i18n (autoritativo)

Fuente de verdad: el servidor de vista previa sirve `site/` como raíz en `localhost:8235`.
Todo byte visible al usuario pertenece a una superficie de esta lista. Si una captura
o render muestra un residuo fuera de estas clases, su clase se AÑADE aquí en el mismo
ciclo y se barre con las mismas reglas.

| # | Superficie | Alcance | Extracción (detector) |
|---|------------|---------|------------------------|
| S1 | Páginas HTML servidas | 36 `site/*.html` + rutas dinámicas (lesson?, learning-paths, certification, manuals, playground, 404) | curl headless de cada ruta + extracción de nodos de texto del DOM (headless Chrome `--dump-dom` o fetch + parse); strings EN visibles |
| S2 | Datos horneados JSON | `site/*.json` consumidos por la UI: lesson-seo, certification-seo, og-cards, interviews, cheatsheet-map, practice-map, stats, i18n-es-ui, ui-strings, playground-map, data-names (`i18n/es/site/data-names.json`) | leer valores que la UI renderiza (titles, summaries, descriptions) |
| S3 | SVGs estáticos | `site/assets/figures/*.svg` (8) + `manuals/*/figures/*.svg` (394, horneados) + SVG inline en HTML | `<text>` y `<tspan>` de la FUENTE (un `<img src=*.svg>` no expone texto al DOM) |
| S4 | Providers JS de figuras | `site/figures-*.js` (77) + `site/figures/projects/*.js` (80) | strings literales visibles (labels, títulos, botones, notas), respetando invariantes |
| S5 | Markdown servido | `site/i18n/es/phases/**` (542 es.md + quiz.es.json) + `site/i18n/es/manuals/**` + certifications | prosa + fences mermaid/diagramas; invariantes de código |
| S6 | Playground | `site/playground/src/**` (index.js, ui/, runtime/) | literales visibles del bundle servido |
| S7 | Chrome runtime | `site/header.js`, `theme-menu.js`, `tts.js`, `code-copy.js`, `lang-picker.js`, `lesson-markdown.js`, `lesson-figures.js`, modales, aria-labels, mensajes de estado/error | literales + uiChrome() |

## Invariantes (nunca traducir)

- Código, wire formats, fórmulas, ids de nodo mermaid, JSON keys, funciones.
- Triggers canónicos entrecomillados («let us reason step by step»).
- Nombres de benchmark/producto (GSM8K, HotpotQA, PagedAttention, DPM-Solver++…).
- Capturas/logs verbatim, RFC 2119, «404 Not Found», `SCRATCH_TEXT`, `^Figure \d+$`.
- Ánglicismos de `site/i18n/es/GLOSSARY.md` usados por la prosa (prompt, token, embedding…).
- Conteo de líneas, balance de cercados ``` y sintaxis 1:1.

## Reglas del ciclo

- Detectores: 5 concurrentes, por superficie disjunta, SIN listas previas; entrega con
  ruta+línea+cita+clasificación justificada; autoconfesión de cobertura obligatoria.
- Traductores: hasta 5 concurrentes, superficies de edición disjuntas, razonando línea
  a línea; PROHIBIDO script de traducción; preservar invariantes.
- Verificadores: 5 concurrentes tras `node site/build.js` del dueño del ciclo;
  re-extracción del texto SERVIDO, re-barrido de la superficie ENTERA (verificar solo
  la lista del traductor es inválido) + batería `node --test site/` +
  `scripts/interviews/validate.js` (excepción: 3 EPERM symlink Windows).
- Registro: cada clase/decisión en `odd/tasks/i18n-es-full-translation.md`.
- Cierre: dos ciclos consecutivos con 0 hallazgos nuevos en todas las superficies +
  smoke headless de home + 5 páginas de muestra.
- Nunca commit ni push. Scratch fuera del repo se borra tras cada revisión.
