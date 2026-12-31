# Goal: 100% español neutro — cero inglés visible en el sitio servido

Contrato de trabajo referenciado por /goal. Este archivo es la instrucción autoritativa.

## Objetivo

El sitio servido de `ai-engineering-from-scratch` (repo `Y:/ai-from-scratching`, rama `changeset/i18n-es-full`, servidor local `localhost:8235`) queda **100% en español neutro con cero inglés visible al usuario**, respetando:

- Glosario: `site/i18n/es/GLOSSARY.md` (obligatorio; sus anglicismos son invariables).
- Tuteo neutro, sin voseo ni regionalismos.
- **Regla de traducción mixta**: primera mención de un término técnico = palabra en español seguida del concepto en inglés entre paréntesis (p. ej. «inyección de prompt (prompt injection)», «mensaje del sistema (system prompt)»); menciones sucesivas solo en español.

**Método**: se traduce razonando línea a línea. PROHIBIDO cualquier script de traducción automática o reemplazo determinista masivo: los scripts solo se permiten como DETECTORES de candidatos y VERIFICADORES estructurales, nunca como traductores.

## Definición operacional de «cubierto» (inventario cerrado obligatorio)

Antes de traducir nada, enumerar TODAS las superficies que producen bytes visibles en la UI y documentarlas en `odd/tasks/i18n-surfaces.md` con la lista y el comando que extrae su texto de cada una:

1. **Rutas servidas**: todas las páginas del servidor local (home, ~542 lecciones, learning paths, certificaciones, manuales, glosario, proyectos, entrevistas, 404, sponsors, whats-new, cheatsheets), leídas en modo headless extrayendo CADA nodo de texto visible del DOM.
2. **Datos horneados**: `site/*.json`, `ui-strings.json`, `og-cards`, `data-names` — los valores que la UI consume.
3. **Activos estáticos con texto**: `site/assets/figures/*.svg` y cualquier SVG inline horneado, extrayendo `<text>`/`<tspan>` de la FUENTE del SVG. Un SVG vía `<img>` NO expone texto al DOM: si no está en el inventario, no existe para el verificador.
4. **Providers de figuras**: `site/figures-*.js` y `figures/projects/*.js` — literales visibles, con sus invariantes (datos wire, fórmulas, ids, triggers canónicos entrecomillados, nombres de benchmark/producto = EN).
5. **Markdown servido**: `site/i18n/es/**` — prosa y bloques cercados de diagramas (mermaid incluido), con invariantes de código.
6. **Playground**: bundle y fuentes `site/playground/src/**`.
7. **Chrome runtime**: header, tema, TTS, modal, aria-labels, estados de botón, mensajes de error.

Nada fuera del inventario se considera «imposible»: si aparece un residuo en captura o render, su clase se AÑADE al inventario en ese mismo ciclo y se barre con las mismas reglas.

## Ciclo (iterar sin límite de intentos hasta el cierre)

1. **DETECCIÓN** — 5 sub-agentes concurrentes «verificadores-cazadores» que NO reciben ninguna lista del ciclo anterior: cada uno barre un subconjunto disjunto del inventario (por superficie, no por archivo traducido) y devuelve cada string EN visible con ruta+línea+cita de contexto y clasificación propuesta (traducir / invariante-de-glosario / invariante técnica), justificada línea a línea. Un detector que devuelve 0 hallazgos debe adjuntar las consultas exactas y el tamaño del corpus barrido (autoconfesión de cobertura).
2. **TRADUCCIÓN** — hasta 5 sub-agentes concurrentes con superficies de edición disjuntas (archivos exactos, sin solaparse), que traducen a mano cada hallazgo aceptado respetando glosario, tuteo, traducción mixta de primera mención e invariantes (fórmulas, wire formats, ids de nodo, triggers entrecomillados, capturas/logs verbatim). Cada cambio preserva conteo de líneas, balance de cercados y sintaxis.
3. **VERIFICACIÓN** — otros 5 sub-agentes concurrentes que re-extraen el texto SERVIDO (rebuild con `node site/build.js` y refresco sin caché) y confirman por superficie: traducciones correctas según glosario, cero EN visible nuevo, invariantes intactos, y batería de pruebas (`node --test site/`, `scripts/interviews/validate.js`) en su estado base conocido (única excepción documentada: los 3 fallos EPERM de symlink de Windows). Un verificador que solo comprueba la lista del traductor es inválido: debe re-barrer la superficie entera.
4. **REGISTRO** — en `odd/tasks/i18n-es-full-translation.md`: clase de residuo, archivos, decisión de invariante, evidencia (comando + salida literal).

## Criterio de cierre

Dos ciclos consecutivos con **0 hallazgos nuevos** en TODAS las superficies del inventario cerrado (incluye SVGs estáticos y datos horneados), batería de pruebas en estado base, y confirmación visual headless del home + 5 páginas de muestra. Los restos EN deliberados por decisión registrada (código, wire, benchmarks, triggers canónicos) no cuentan como hallazgo.

## Reglas transversales

- Nunca commit ni push (decisión del dueño).
- Artefactos generados (`site/data.js`, sitemaps, bundles): solo `node site/build.js` del dueño del ciclo; CI los regenera al merge. Los workers de traducción NO ejecutan build.
- El servidor de vista previa sirve `site/` como raíz (`site/i18n/es` es el árbol servido; el top-level `i18n/es` solo alimenta metadatos de catálogo vía `data-names.json`).
- Trabajo dentro del repo; hasta 5 sub-agentes simultáneos; borrar scratch tras cada revisión.
- Velocidad: ejecutar los tres roles del ciclo en paralelo cuando las superficies lo permitan (detectores siempre, traductores con superficies disjuntas), sin sacrificar el razonamiento línea a línea.
