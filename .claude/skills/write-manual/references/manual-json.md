# manual.json

`manual.json` es el manifiesto de un manual. Guarda la identidad, la fijación, la paleta, las fuentes jerarquizadas y el orden de partes y secciones. La construcción lo valida contra un JSON Schema (draft 2020-12) y rechaza cualquier campo que el esquema no defina.

## Disposición de directorios

```text
manuals/<id>/
  manual.json                 metadata, pin, palette, part and section order
  README.md                   required before status "ready"
  front.md                    "How to read this manual"
  sections/<n>-<m>-<slug>.md  one file per section
  sections/r-<n>-<slug>.md    reference sections
  figures/<figure-id>.svg     the static figures every edition uses
  figures/src/<figure-id>.js  optional figure source for each figure
  capture/                    the capture kit, and its output in capture/out/
  research/                   the fact briefs and research notes
  research/sources/           vendored primary sources, with their license
```

El `<id>` va en minúscula y con guiones, como `a2a-101`, y es igual al nombre del directorio.

## Campos

| Campo | Obligatorio | Regla |
|---|---|---|
| `id` | sí | coincide con `^[a-z0-9]+(?:-[a-z0-9]+)*$` |
| `title`, `subtitle`, `summary` | sí | el nombre, el alcance en una línea y una presentación de un párrafo |
| `audience` | sí | quién es el lector y qué sabe ya |
| `edition` | sí | `YYYY.MM` |
| `status` | sí | `draft` construye la página pero no la lista. `ready` la lista y añade el PDF a cada release. |
| `pin` | sí | `subject`, `version`, `source` (una URL `https://`), `commit` (7 caracteres o más), `date`, `verified` (ambos `YYYY-MM-DD`) |
| `outcomes` | sí | al menos 3 cosas que el lector puede hacer después del manual |
| `palette` | sí | al menos 3 entradas de `hue` y `meaning` |
| `sources` | sí | la lista jerarquizada, cada una con `name`, `path`, `usedFor` |
| `quoteSources` | no | clave de cita a archivo incluido, o `null` para una clave cuyas citas no se pueden comprobar |
| `capture` | no | listas de argv `run` y `check`, ejecutadas desde el directorio del manual, y `timeoutSeconds` opcional (300 por defecto) |
| `front` | no | el archivo de front matter, como `front.md` |
| `plate` | no | la figura de cubierta: `figure`, `title`, `caption` |
| `parts` | sí | partes ordenadas: `number`, `title`, `thesis`, `summary` opcional, `accent`, `sections` |
| `reference` | no | `title`, `thesis`, `summary`, `accent` y `sections` |
| `related` | no | rutas del repositorio de lecciones que profundizan |

Los ids de sección son `<part>.<n>` en orden, como `3.2`. Los ids de referencia son `R.<n>`. Cada entrada de sección es `{ "id": "3.2", "file": "sections/3-2-part.md" }`.

Las claves de cita coinciden con `^[a-z][a-z0-9-]*$`, como `spec`, `proto`, `docs`, `sdk` o `spec-main`.

## Tonos

Los diez tonos son `grey`, `blue`, `teal`, `violet`, `green`, `amber`, `plum`, `olive`, `indigo` y `rose`. Cuatro tienen el mismo significado en todo manual:

| Tono | Significado fijo |
|---|---|
| `rose` | fallo: errores, caídas, abortos, trabajo perdido |
| `grey` | fuera del tema: el host, el operador, fuera de alcance |
| `amber` | ciclo de vida: tareas, fases, máquinas de estados |
| `teal` | estado duradero: almacenamiento y registros confirmados |

Dales a `blue`, `violet`, `green`, `plum`, `olive` e `indigo` un significado cada uno para tu manual. Un tono conserva ese significado en cada figura del manual.

## Archivo de inicio

Sustituye cada valor. Mantén los nombres de campo y las formas.

```json
{
  "id": "example-101",
  "title": "Example 101",
  "subtitle": "The Example protocol, from its purpose to each request and response",
  "summary": "How a client asks an Example server for work. Each request and response in this manual comes from a recorded run.",
  "audience": "You know HTTP and JSON. You have not read the Example specification.",
  "edition": "2026.10",
  "status": "draft",
  "pin": {
    "subject": "Example protocol",
    "version": "1.0.0",
    "source": "https://example.org/example-spec",
    "commit": "0000000",
    "date": "2026-01-01",
    "verified": "2026-01-02"
  },
  "outcomes": [
    "Read a discovery document and say what the server offers.",
    "Predict the state of a job at any point of a run.",
    "Name the errors a client must handle."
  ],
  "palette": [
    { "hue": "violet", "meaning": "the client and what it sends" },
    { "hue": "blue", "meaning": "the server and what it sends back" },
    { "hue": "amber", "meaning": "jobs, job states, and transitions" },
    { "hue": "teal", "meaning": "stored records" },
    { "hue": "rose", "meaning": "errors and failure" },
    { "hue": "grey", "meaning": "the operator, the host, and anything outside the protocol" }
  ],
  "sources": [
    { "name": "Schema", "path": "schema/example.proto at v1.0.0", "usedFor": "every object, field, and method; cited as proto" },
    { "name": "Specification", "path": "docs/spec.md at v1.0.0", "usedFor": "every rule, quoted exactly; cited as spec §N" },
    { "name": "Reference SDK", "path": "example-sdk v1.0.0", "usedFor": "behavior where the spec is silent; cited as sdk" },
    { "name": "Capture kit", "path": "manuals/example-101/capture/", "usedFor": "every request and response shown; cited by file" }
  ],
  "quoteSources": {
    "spec": "research/sources/spec.md",
    "proto": "research/sources/example.proto",
    "sdk": null
  },
  "capture": {
    "run": ["python3", "capture/run.py"],
    "check": ["python3", "capture/run.py", "--check"]
  },
  "front": "front.md",
  "parts": [
    {
      "number": 1,
      "title": "The Protocol on One Page",
      "thesis": "Example defines a data model and a set of operations, and leaves the server internals open.",
      "accent": "violet",
      "sections": [
        { "id": "1.1", "file": "sections/1-1-what-example-standardizes.md" },
        { "id": "1.2", "file": "sections/1-2-one-job-request-by-request.md" }
      ]
    }
  ],
  "reference": {
    "title": "Reference",
    "thesis": "Lookup tables for every name in the manual.",
    "accent": "grey",
    "sections": [
      { "id": "R.1", "file": "sections/r-1-sources.md" }
    ]
  },
  "related": []
}
```

Dentro del repositorio AI Engineering from Scratch, el esquema es `manuals/manual.schema.json`, y `manuals/a2a-101/manual.json` es un ejemplo completo.
