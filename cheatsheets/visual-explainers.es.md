---
id: visual-explainers
title: Diagram, Chart and Infrastructure Explainers
code: DE
subtitle: Ejecuta cuatro proyectos locales de explicación visual, prepara los datos, interpreta las salidas y corrige errores.
hue: 262
sources: projects/chart-storyboard-builder, projects/diagram-reading-companion, projects/infrastructure-plan-explainer, projects/service-ownership-navigator
source_hash: 6fb01345df287c0d
---

## Cuatro proyectos lado a lado
type: comparison
span: 3
from: projects/chart-storyboard-builder/README.md, projects/chart-storyboard-builder/solution/cli.py, projects/diagram-reading-companion/README.md, projects/diagram-reading-companion/solution/cli.ts, projects/infrastructure-plan-explainer/README.md, projects/infrastructure-plan-explainer/solution/cli.py, projects/service-ownership-navigator/README.md, projects/service-ownership-navigator/solution/cli.ts

| Factor | Chart Storyboard Builder | Diagram Reading Companion | Infrastructure Plan Explainer | Service Ownership Navigator |
|---|---|---|---|---|
| Lenguaje | Python 3.10+ | Node 22.18 o más nuevo | Python 3.10+ | Node 22.18 o más nuevo |
| Entrada | `csv`, `roles`, `periods`, `charts` | `svg`, `graph` | JSON de plan Terraform | `catalog`, `path` |
| Salidas | `chart-N.svg`, `chart-specs.json`, `storyboard.html` | `graph.json`, `analysis.json`, `report.html` | `change-brief.md`, `resource-impact.json`, `review.html` | `handoff.json`, `catalog.json`, `report.html` |
| Archivo de revisión | ninguno | tercer argumento, orden revisado | ninguno | ninguno |
| Nunca hace | Inferir fechas ni causalidad | Leer significado de la geometría SVG | Aplicar un plan | Enviar notificaciones |

## Ejecuta la referencia
type: command-table
from: projects/chart-storyboard-builder/README.md, projects/infrastructure-plan-explainer/README.md, projects/diagram-reading-companion/README.md, projects/service-ownership-navigator/README.md, projects/diagram-reading-companion/solution/cli.ts

| Comando | Qué hace |
|---|---|
| `python3 cli.py samples/input.json --output demo-output` | Muestra de gráficos o de infraestructura |
| `node cli.ts sample.json output` | Muestra de diagramas o de propiedad |
| `node cli.ts <input.json> <dir> <review.json>` | Diagrama con tu orden revisado |
| `node cli.ts --help` | Imprime la línea de argumentos |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Califica la referencia |
| `python3 scripts/project_test.py <project> --init <dir>` | Crea un proyecto inicial |

## Explica un plan Terraform real
type: annotated-code
lang: bash
from: projects/infrastructure-plan-explainer/README.md, projects/infrastructure-plan-explainer/solution/cli.py

```bash
terraform show -json saved.plan > input.json  # plan guardado como JSON
python3 cli.py input.json --output review  # nunca aplica el plan
# review/change-brief.md        direcciones con anclas locales
# review/resource-impact.json   graph.edges y recursos
# review/review.html            cambios, aristas, sin resolver
```

## Pipeline del explicador de planes
type: flow
from: projects/infrastructure-plan-explainer/API.md, projects/infrastructure-plan-explainer/solution/main.py

1. **load_plan**: solo acepta el número mayor de formato 1. Guarda las acciones y los `before` y `after` enmascarados.
2. **load_plan**: muestra los valores sensibles como `[sensitive]` y los calculados como `[unknown]`.
3. **classify**: mapea cada secuencia exacta de acciones a un nombre de acción.
4. **impact_graph**: enlaza referencias y `depends_on` por el prefijo de dirección más largo.
5. **impact_graph**: salta `var`, `local`, `path`, `count`, `each`, `terraform` y `self`.
6. **explain**: escribe Markdown con un ancla por dirección y las dependencias declaradas.

## Secuencias de acciones
type: command-table
from: projects/infrastructure-plan-explainer/solution/main.py, projects/infrastructure-plan-explainer/API.md

| Comando | Qué hace |
|---|---|
| `["create"]` | create |
| `["update"]` | update, in situ |
| `["delete", "create"]` | replace |
| `["create", "delete"]` | replace |
| `["delete"]` | delete |
| `["read"]`, `["no-op"]`, `["forget"]` | read, no-op, forget |
| cualquier otra lista | `unsupported action sequence` |

## Compañero de diagramas
type: architecture
from: projects/diagram-reading-companion/solution/main.ts, projects/diagram-reading-companion/solution/cli.ts

```arch
node | in | 1,1 | sample.json | svg, graph | client
node | load | 2,1 | loadDiagram() | ID de nodo = ID de SVG | process
node | an | 3,1 | analyzeGraph() | orden, ramas y ciclos | process
node | rev | 3,2 | reviewGraph() | orden, revisado | process
node | graph | 2,2 | graph.json | manifiesto revisado | store
node | html | 1,2 | report.html | recorrido con teclado | store
edge | in | load | svg, graph
edge | load | an | grafo
edge | an | rev | orden
edge | rev | graph | guarda
edge | graph | html | dibuja
```

## Reglas de gráficos
type: concepts
from: projects/chart-storyboard-builder/API.md, projects/chart-storyboard-builder/solution/main.py, projects/chart-storyboard-builder/README.md

- **roles**: `group`, `value` y `unit` nombran columnas CSV y una unidad de presentación.
- **Reductores**: `sum`, `mean` y `count`. `count` usa valores no vacíos, unidad `records`.
- **Gramática**: `bar` para categorías, `line` para períodos ordenados.
- **Valor vacío**: falta, no es cero. La línea se rompe ahí.
- **periods**: fija el orden. Un período ausente se dibuja como nulo.
- **Eje**: siempre incluye el cero.
- **Anotación**: necesita un punto dibujado. El texto recibe el valor y la unidad exactos.

## Reglas de propiedad
type: concepts
from: projects/service-ownership-navigator/solution/main.ts, projects/service-ownership-navigator/README.md

- **Gana la última coincidencia**: la última regla que coincide fija los propietarios efectivos.
- **Anclada**: un patrón que empieza con `/` o que contiene un `/` coincide desde la raíz.
- **Comodines**: `*` se queda en un segmento, `**/` cruza carpetas, `?` es un carácter.
- **Directorio**: una `/` final coincide con la carpeta y todo lo que contiene.
- **Servicio**: la `root` del servicio más larga que contiene la ruta.
- **Propietarios**: solo nombres `@user` o `@org/team`.
- **Enlaces de runbook**: los enlaces locales deben apuntar a un archivo de runbook proporcionado.

## Valores por defecto y límites
type: defaults
from: projects/chart-storyboard-builder/solution/main.py, projects/chart-storyboard-builder/solution/cli.py, projects/diagram-reading-companion/solution/main.ts, projects/service-ownership-navigator/solution/main.ts, projects/diagram-reading-companion/solution/cli.ts, projects/infrastructure-plan-explainer/solution/main.py

| Ajuste | Defecto | Nota |
|---|---|---|
| `reducer` | `sum` | por gráfico en `charts` |
| `grammar` | `bar` | o `line` |
| `schema_version` | 1 | especificaciones de gráficos y resumen del plan |
| Tamaño SVG | 500000 | caracteres a lo sumo |
| Origen de las reglas | `CODEOWNERS` | nombre en las filas de evidencia |
| Carpeta de salida | `output` | segundo argumento de las CLI de Node |
| Ancho de gráfico | 640 | ancho mínimo de SVG en píxeles |

## Mensajes de error y arreglos
type: troubleshooting
from: projects/infrastructure-plan-explainer/solution/main.py, projects/chart-storyboard-builder/solution/main.py, projects/diagram-reading-companion/solution/main.ts, projects/service-ownership-navigator/solution/main.ts

| Síntoma | Causa | Arreglo |
|---|---|---|
| `unsupported Terraform JSON format major` | No es un archivo `terraform show -json` | Exporta el plan guardado como JSON |
| `periods omit data or duplicate a group` | Un grupo de datos no está en `periods` | Lista cada grupo una vez |
| `annotation needs a unique plotted point` | Nota sobre un grupo vacío o desconocido | Anota un punto con valor |
| `Node missing from SVG or duplicated` | El id del manifiesto no tiene `id` SVG | Añade el `id` al elemento SVG |
| `Unsupported SVG element` | Etiqueta fuera del subconjunto seguro | Usa formas, texto, `g`, `title`, `desc` |
| `Review order must contain every node exactly once` | Orden viejo o parcial | Lista cada id de nodo una vez |
| `Earlier matching rules name different owners; last matching rule wins` | Las reglas se solapan | Comprueba que la última regla sea la correcta |
| `Missing local runbook link` | Un runbook enlaza un archivo no proporcionado | Añade el archivo a `runbooks` |

## Ejemplos trabajados
type: qa
from: projects/chart-storyboard-builder/solution/samples/input.json, projects/chart-storyboard-builder/README.md, projects/infrastructure-plan-explainer/solution/samples/input.json, projects/infrastructure-plan-explainer/README.md, projects/service-ownership-navigator/solution/sample.json, projects/diagram-reading-companion/solution/sample.json

- **¿Qué dibuja W1 con sum?** 18. Sus filas guardan 8 y 10.
- **¿Qué pasa con W2 y W3?** W2 está vacío y W3 ausente. Ambos se dibujan como faltantes.
- **¿Por qué la base de datos es un reemplazo?** Sus acciones son `delete` y luego `create`.
- **¿Qué muestra el resumen para la contraseña?** `[sensitive]`, también dentro de arreglos.
- **¿Quién posee `services/images/cache/store.ts`?** `@fictional/cache`, desde la última regla.
- **¿Dónde se ramifica el diagrama?** En `check`, hacia `share` y `clarify`.

## Consejos
type: tips
from: projects/infrastructure-plan-explainer/README.md, projects/infrastructure-plan-explainer/API.md, projects/diagram-reading-companion/README.md, projects/chart-storyboard-builder/API.md, projects/service-ownership-navigator/README.md

- Las aristas del grafo son dependencias declaradas, no el orden de ejecución del proveedor.
- La herramienta de planes no predice tiempo de caída, coste ni orden completo de ejecución.
- Un orden de lectura es un candidato para revisión, no una prueba de pedagogía.
- Los SVG de gráficos llevan `title` y `desc` y ningún JavaScript.
- El formato de propiedad es un subconjunto local, no el formato CODEOWNERS completo.
