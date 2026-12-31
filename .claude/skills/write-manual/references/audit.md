# La auditoría

La auditoría lee cada documento, figura, listado y cita de un manual e imprime una línea por hallazgo. Termina con `TOTAL <n>` y un recuento por regla. Un manual no se integra hasta que imprime `TOTAL 0`. Corrige el texto, la figura o la captura. Nunca subas un límite para pasar.

## Dentro del repositorio AI Engineering from Scratch

Ejecuta esto desde la raíz del repositorio, en este orden:

```bash
node --test site/test_manuals.js
node site/build-manuals.js
node manuals/_shared/figkit.js build manuals/<id>
node scripts/audit_manuals.js --manual <id>
node site/build-manuals.js --print dist/manuals
npx --yes pagedjs-cli@0.4.3 dist/manuals/<id>/print.html -o dist/manuals/aiefs-manual-<id>.pdf
```

- `build-manuals.js` valida `manual.json` contra el esquema, analiza cada sección y escribe `site/manual-<id>.html`, `site/manuals.html` y `site/manuals-data.js`. Nunca confirmes esos tres archivos.
- Añade `--drafts` para listar los manuales en borrador cuando previsualices en local.
- Añade `--skip-capture` a la auditoría para saltarte la comprobación de captura mientras escribes prosa.
- CI construye el PDF y lo adjunta a cada release como `aiefs-manual-<id>.pdf`.

## Reglas

Cada hallazgo nombra su regla. Reproduce estas comprobaciones en tu propio script cuando trabajes fuera del repositorio.

| Regla | Falla cuando |
|---|---|
| `dash` | la prosa lleva una raya o una semirraya |
| `semicolon` | la prosa lleva un punto y coma |
| `may` | la prosa lleva la palabra `may` |
| `contraction` | la prosa lleva una contracción |
| `lexicon` | la prosa lleva una palabra prohibida de [prose-rules.md](prose-rules.md) |
| `tell` | una frase tiene un intensificador, inflación, una forma `not X but Y` o un preámbulo escenificado |
| `long-sentence` | una frase tiene más de 25 palabras |
| `long-step` | una conclusión tiene más de 20 palabras |
| `thesis` | un documento no tiene tesis, o la tesis tiene más de una frase o más de 30 palabras |
| `figure-claim` | una afirmación tiene más de una frase o más de 28 palabras, o no termina en punto |
| `long-paragraph` | un párrafo tiene más de 6 frases |
| `outcome` | los dos primeros párrafos de una sección no tienen «When you finish this section, you can» |
| `takeaways` | una sección tiene cero bloques de conclusiones o más de uno |
| `sources` | el último bloque no es un párrafo que empieza por `Sources: ` |
| `listing-fence` | un cerco `json`, `jsonl`, `http` o `sse` no es un `listing` |
| `provenance` | una línea de listado, o un trozo suyo alrededor de `…`, no está en su archivo de origen |
| `quote-key` | una cita cita una clave que `quoteSources` no declara |
| `quote` | una cita de 24 caracteres o más no se encuentra palabra por palabra en su archivo incluido |
| `figure-orphan` | ningún documento ni la placa usa un SVG de `figures/` |
| `figure-drift` | un SVG confirmado difiere de lo que construye su script de origen |
| `capture-drift` | `capture.check` sale con un estado distinto de cero o pasa su límite de tiempo |

El lint de figuras añade sus propias reglas de legibilidad y estructura SVG. La habilidad hermana `blueprint-figure` las lista.

## Cómo leen las comprobaciones el texto

- Antes de las comprobaciones de prosa, quita el código en línea, las referencias y el texto entre comillas. Conserva el texto del enlace y descarta su destino.
- Parte las frases en `.`, `!` o `?` cuando siga un espacio y una mayúscula, un dígito, una comilla, un paréntesis o `§`.
- No partas después de `e.g.`, `i.e.`, `vs.`, `etc.` ni `Fig.`.
- Antes de la comprobación de citas, quita los destinos de enlace, `*` y las comillas invertidas, cambia las comillas tipográficas por comillas rectas y une el espacio en blanco. Haz lo mismo con el archivo incluido.

## Comprobaciones de construcción

La construcción falla antes de que corra la auditoría cuando:

- `manual.json` no coincide con el esquema, o falta un archivo de sección.
- Un documento usa HTML crudo, una regla horizontal, una lista anidada, un encabezado `####` o un bloque de cita extra.
- Un cerco de código no tiene etiqueta de lenguaje.
- Un cerco `figure` carece de una clave, usa un tipo desconocido o nombra una figura que no existe.
- Un cerco `listing` o `rule` no tiene una línea `---`, o no tiene cuerpo.
- Un bloque `takeaways` tiene menos de dos elementos.
- Un bloque `parts`, `palette`, `figure-index` o `contents` tiene cuerpo.
- Un bloque `rule` cita una clave que `quoteSources` no declara, o falta un archivo incluido declarado.

## Estado

- Un manual `draft` se construye en `/manual-<id>.html` con `noindex`, y el índice no lo lista.
- Un manual `ready` se lista en el índice, necesita un `README.md` y añade un PDF a cada release.
