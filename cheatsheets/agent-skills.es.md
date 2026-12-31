---
id: agent-skills
title: Agent Skills: Discovery, Invocation, Routing
code: AR
subtitle: Crea, instala, descubre, invoca y selecciona paquetes SKILL.md con validadores, catálogos y un enrutador.
hue: 130
sources: phases/13-tools-and-protocols/22-skills-and-agent-sdks, phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure, phases/13-tools-and-protocols/25-skill-invocation-and-routing, projects/skill-router, projects/skill-installer, projects/skill-validator
source_hash: 42ff5f76dc9ee9e5
---

## Ciclo de vida de una skill
type: flow
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md

1. **Descubrimiento**: encuentra paquetes en las localizaciones configuradas.
2. **Validación**: rechaza paquetes mal formados o inseguros antes del catálogo.
3. **Catalogación**: expone solo `name` y `description`.
4. **Selección**: decide si la skill es relevante para la solicitud.
5. **Activación**: carga el cuerpo de la skill en el contexto visible del modelo.
6. **Divulgación**: lee referencias o recursos solo cuando una rama los necesita.
7. **Ejecución**: usa herramientas del host bajo reglas de permiso y aislamiento.
8. **Verificación**: revisa el artefacto aparte de la afirmación del modelo.

## Instalar, invocar, quitar
type: command-table
span: 2
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md, phases/13-tools-and-protocols/25-skill-invocation-and-routing/docs/en.md

| Comando | Qué hace |
|---|---|
| `npx skills add rohitg00/ai-engineering-from-scratch --skill skill-contract-reviewer --full-depth` | Instala el paquete anidado con referencias, script y recursos |
| `/skill-contract-reviewer <request>` | Invocación explícita en un host con la sintaxis `/skill-name` |
| `/skills` | Elige una skill por nombre en la interfaz de Codex |
| `python3 <SKILL_ROOT>/scripts/check_skill.py <TARGET_ROOT>/my-first-skill` | Ejecuta el validador incluido. Muestra argv, cwd y código de salida |
| `npx skills remove skill-contract-reviewer` | Quita el paquete. Usa el mismo host y alcance |
| `python3 scripts/install_skills.py /tmp/aiefs-skills --phase 13 --type skill` | Copia los paquetes de la fase 13 y escribe `manifest.json` |
| `python3 -m unittest discover -s code/tests -v` | Ejecuta la suite de pruebas de la lección |

## Ejecución y evaluación de proyectos
type: task-table
span: 2
from: projects/skill-router/README.md, projects/skill-installer/README.md, projects/skill-installer/solution/cli.ts, projects/skill-validator/README.md

| Tarea | Código |
|---|---|
| Crear un espacio de trabajo del aprendiz | `python3 scripts/project_test.py skill-router --init learning-artifacts/skill-router` |
| Calificar una etapa | `python3 scripts/project_test.py skill-router --stage 1 --path learning-artifacts/skill-router` |
| Enrutar la solicitud de ejemplo | `node learning-artifacts/skill-router/cli.ts projects/skill-router/examples/skills projects/skill-router/examples/request.json` |
| Simular una instalación | `node learning-artifacts/skill-installer/cli.ts inspect projects/skill-installer/examples/orchard-release.json codex` |
| Instalar de verdad | `cli.ts install bundle.json agent root expected-source-digest` |
| Compilar el validador | `rustc --edition=2021 learning-artifacts/skill-validator/cli.rs -o learning-artifacts/skill-validator/validator` |
| Validar y cargar en 2000 caracteres | `validator projects/skill-validator/examples/orchard-release 2000 --activate references/restore.md` |
| Revisar una solución de referencia | `python3 scripts/project_test.py skill-validator --all --solution --strict` |

## Valida, cataloga, divulga y enruta (lecciones)
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md, phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/code/main.py, phases/13-tools-and-protocols/25-skill-invocation-and-routing/code/main.py

```python
report = validate_skill_text(text, directory_name, allowed_runtime_extensions=())
select_primitives(task)                          # code, skill, hook, subagent, tool
candidates = (*discover_scope(Scope("project", project_root)),
              *discover_scope(Scope("user", user_root)))  # solo hijos directos
catalog = build_catalog(candidates, precedence=("project", "user"),
                        budget=CatalogBudget(max_entries=10, max_catalog_chars=2_000))
body = load_skill_body(selected, candidates)     # nivel 2
reference = load_reference(selected, "references/format.md")  # nivel 3
validate_reference(skill_directory, reference)   # bloquea traversal y escape
route_request(skills, request, adapter)          # elegibilidad antes de ordenar
build_invocation_matrix(policy)                  # vista humano por modelo
```

## Enrutador e instalador (proyectos)
type: annotated-code
lang: ts
from: projects/skill-router/solution/main.ts, projects/skill-router/solution/cli.ts, projects/skill-installer/solution/main.ts

```ts
const skills = await loadCatalog(root);            // SKILL.md más routing.json
rank(skills, query, files);                        // palabra clave 2, ruta 3
plan(skills, selected, allowed);                   // dependencias primero
route(skills, query, files, allowed, margin = 1);  // listo, sin coincidencia, ambiguo, bloqueado
safePath(name);                                    // rechaza .., rutas absolutas, C: y barra invertida
const files = translate(bundle, agent);            // cabecera citada nueva, mismo cuerpo
const expected = digest(bundle.files);             // SHA-256 de pares ordenados
await install(root, bundle, agent, expectedDigest);  // renombrado por etapas con respaldo
```

## Invocación humana y del modelo
type: comparison
from: phases/13-tools-and-protocols/25-skill-invocation-and-routing/docs/en.md

| Factor | Compartido | Solo humano | Solo modelo | Deshabilitado |
|---|---|---|---|---|
| El humano puede invocar | Sí | Sí | No | No |
| El modelo puede invocar | Sí | No | Sí | No |
| Un campo del host | Predeterminado | `disable-model-invocation: true` | `user-invocable: false` | No definido |
| Ejemplo | Plan de tests | Preparación de publicación | Guía de estilo interna | Paquete deprecado |

## Límites y valores por defecto
type: defaults
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/code/main.py, phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/code/main.py, phases/13-tools-and-protocols/25-skill-invocation-and-routing/code/main.py, projects/skill-router/solution/main.ts, projects/skill-installer/solution/main.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Largo de `name` | 64 | Palabras en minúsculas unidas por guiones |
| Largo de `description` | 1024 | Dice qué y cuándo |
| Largo de `compatibility` | 500 | Campo básico opcional |
| `max_description_chars` | 240 | `CatalogBudget` por entrada |
| `max_catalog_chars` | 8_000 | `CatalogBudget` total |
| `max_chars` | 12_000 | Carga del cuerpo y de la referencia |
| `model_threshold` | 0.2 | Piso de selección implícita |
| `margin` del enrutador | 1 | Una diferencia de puntuación menor es ambigua |

## Fallos y arreglos
type: troubleshooting
from: projects/skill-router/solution/main.ts, projects/skill-installer/solution/main.ts, projects/skill-installer/solution/cli.ts, projects/skill-validator/solution/stage1.rs, projects/skill-installer/stages/04-upgrades/docs/en.md, phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md, phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `no-match` | Ninguna palabra clave o ruta puntuó | Agrega `keywords` o `paths` en routing.json |
| `ambiguous` | Las dos puntuaciones más altas difieren menos que `margin` | Distingue los límites del disparador |
| `blocked` con `permission denied` | La skill o una dependencia necesitan más permisos |Apruébalo o elige otra ruta |
| `unsupported YAML syntax` | Etiqueta, alias, multilínea o valor de flujo | Usa un escalar simple o entre comillas dobles |
| `integrity mismatch` | El digest del paquete difiere del esperado | Ejecuta `inspect`, compara `source_digest` |
| `modified installation` | Un archivo rastreado cambió desde la instalación | Mueve la edición al paquete de origen |
| Skill no disponible tras instalar | El host no volvió a escanear su catálogo | Inicia una sesión nueva o vuelve a escanear, y reintenta |
| El modelo nunca elige la skill | Descripción vaga o el presupuesto la cortó | Revisa el registro de descubrimiento y el tamaño del catálogo |

## Reglas de escritura
type: tips
from: phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/docs/en.md, phases/13-tools-and-protocols/25-skill-invocation-and-routing/docs/en.md, phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md

- `name` debe coincidir con el directorio padre.
- Descripción: una cláusula para la capacidad y otra para el límite del disparador.
- Agrega un límite negativo cuando dos skills comparten palabras. Prueba los casi aciertos.
- Filtra primero por elegibilidad. Luego ordena. Abstente cuando ninguna puntuación sea lo bastante fuerte.
- No interpoles argumentos sin procesar en comandos de shell.
- Nombra una skill dependiente y una alternativa. Detente cuando no esté disponible.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md, phases/13-tools-and-protocols/25-skill-invocation-and-routing/docs/en.md, projects/skill-router/README.md, projects/skill-installer/README.md

- **¿Skill o hook?** Un hook cuando todo evento debe correr. Una skill para el juicio del modelo.
- **¿Skill o herramienta MCP?** Una herramienta para una capacidad externa tipada. Una skill para el procedimiento.
- **¿Un nombre explícito salta la política?** No. Igual pasa por cada compuerta.
- **¿El enrutador ejecuta la skill?** No. Solo emite planes y explicaciones.
- **¿Una instalación exitosa prueba la activación?** No. El agente debe descubrirlo.