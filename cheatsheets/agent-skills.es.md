---
id: agent-skills
title: Agent Skills: Discovery, Invocation, Routing
code: AR
subtitle: Write, install, discover, invoke and route SKILL.md packages. Validators, catalogs, router and installer projects.
hue: 130
sources: phases/13-tools-and-protocols/22-skills-and-agent-sdks, phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure, phases/13-tools-and-protocols/25-skill-invocation-and-routing, projects/skill-router, projects/skill-installer, projects/skill-validator
source_hash: 42ff5f76dc9ee9e5
---

## Ciclo de vida de una skill
type: flow
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md

1. **Discovery**: encuentra paquetes en las localizaciones configuradas.
2. **Validation**: rechaza paquetes mal formados o inseguros antes del catálogo.
3. **Cataloging**: expone solo `name` y `description`.
4. **Selection**: decide si la skill es relevante para el request.
5. **Activation**: carga el body al contexto visible del modelo.
6. **Disclosure**: lee referencias o assets solo cuando una rama los necesita.
7. **Execution**: usa herramientas del host bajo reglas de permiso y aislamiento del host.
8. **Verification**: revisa el artifact aparte de la afirmación del modelo.

## Instala, invoca, remueve
type: command-table
span: 2
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md, phases/13-tools-and-protocols/25-skill-invocation-and-routing/docs/en.md

| Comando | Qué hace |
|---|---|
| `npx skills add rohitg00/ai-engineering-from-scratch --skill skill-contract-reviewer --full-depth` | Instala el bundle anidado con references, script y asset |
| `/skill-contract-reviewer <request>` | Invocación explícita en un host con sintaxis `/skill-name` |
| `/skills` | Elige una skill por nombre en la interfaz de Codex |
| `python3 <SKILL_ROOT>/scripts/check_skill.py <TARGET_ROOT>/my-first-skill` | Corre el validator incluido. Muestra argv, cwd y exit code |
| `npx skills remove skill-contract-reviewer` | Remueve el bundle. Usa el mismo host y scope |
| `python3 scripts/install_skills.py /tmp/aiefs-skills --phase 13 --type skill` | Copia los bundles de la Phase 13 y escribe `manifest.json` |
| `python3 -m unittest discover -s code/tests -v` | Corre una suite de tests de la lección |

## Runs y calificación de proyectos
type: task-table
span: 2
from: projects/skill-router/README.md, projects/skill-installer/README.md, projects/skill-installer/solution/cli.ts, projects/skill-validator/README.md

| Tarea | Código |
|---|---|
| Crear un workspace del aprendiz | `python3 scripts/project_test.py skill-router --init learning-artifacts/skill-router` |
| Calificar una etapa | `python3 scripts/project_test.py skill-router --stage 1 --path learning-artifacts/skill-router` |
| Routear el request de ejemplo | `node learning-artifacts/skill-router/cli.ts projects/skill-router/examples/skills projects/skill-router/examples/request.json` |
| Dry run de una instalación | `node learning-artifacts/skill-installer/cli.ts inspect projects/skill-installer/examples/orchard-release.json codex` |
| Instalar de verdad | `cli.ts install bundle.json agent root expected-source-digest` |
| Construir el validator | `rustc --edition=2021 learning-artifacts/skill-validator/cli.rs -o learning-artifacts/skill-validator/validator` |
| Validar y cargar en 2000 caracteres | `validator projects/skill-validator/examples/orchard-release 2000 --activate references/restore.md` |
| Revisar una solución de referencia | `python3 scripts/project_test.py skill-validator --all --solution --strict` |

## Valida, cataloga, divulga, route (lecciones)
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md, phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/code/main.py, phases/13-tools-and-protocols/25-skill-invocation-and-routing/code/main.py

```python
report = validate_skill_text(text, directory_name, allowed_runtime_extensions=())
select_primitives(task)                          # code, skill, hook, subagent, tool
candidates = (*discover_scope(Scope("project", project_root)),
              *discover_scope(Scope("user", user_root)))  # immediate children only
catalog = build_catalog(candidates, precedence=("project", "user"),
                        budget=CatalogBudget(max_entries=10, max_catalog_chars=2_000))
body = load_skill_body(selected, candidates)     # level 2
reference = load_reference(selected, "references/format.md")  # level 3
validate_reference(skill_directory, reference)   # blocks traversal and escape
route_request(skills, request, adapter)          # eligibility before ranking
build_invocation_matrix(policy)                  # human by model view
```

## Router e installer (proyectos)
type: annotated-code
lang: ts
from: projects/skill-router/solution/main.ts, projects/skill-router/solution/cli.ts, projects/skill-installer/solution/main.ts

```ts
const skills = await loadCatalog(root);            // SKILL.md plus routing.json
rank(skills, query, files);                        // keyword 2, path 3
plan(skills, selected, allowed);                   // dependencies first
route(skills, query, files, allowed, margin = 1);  // ready, no-match, ambiguous, blocked
safePath(name);                                    // rejects .., absolute, C:, backslash
const files = translate(bundle, agent);            // new quoted header, same body
const expected = digest(bundle.files);             // SHA-256 of sorted pairs
await install(root, bundle, agent, expectedDigest);  // staged rename with backup
```

## Invocación humana y del modelo
type: comparison
from: phases/13-tools-and-protocols/25-skill-invocation-and-routing/docs/en.md

| Factor | Compartido | Solo humano | Solo modelo | Deshabilitado |
|---|---|---|---|---|
| El humano puede invocar | Sí | Sí | No | No |
| El modelo puede invocar | Sí | No | Sí | No |
| Un campo del host | Default | `disable-model-invocation: true` | `user-invocable: false` | No definido |
| Ejemplo | Plan de tests | Preparación de publicación | Guía de estilo interna | Paquete deprecado |

## Límites y valores por defecto
type: defaults
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/code/main.py, phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/code/main.py, phases/13-tools-and-protocols/25-skill-invocation-and-routing/code/main.py, projects/skill-router/solution/main.ts, projects/skill-installer/solution/main.ts

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| largo de `name` | 64 | Palabras en minúsculas unidas por guiones |
| largo de `description` | 1024 | Dice qué y cuándo |
| largo de `compatibility` | 500 | Campo core opcional |
| `max_description_chars` | 240 | `CatalogBudget` por entrada |
| `max_catalog_chars` | 8_000 | `CatalogBudget` total |
| `max_chars` | 12_000 | Cargas de body y reference |
| `model_threshold` | 0.2 | Piso de selección implícita |
| `margin` del router | 1 | Una brecha de score menor es ambigua |

## Fallos y arreglos
type: troubleshooting
from: projects/skill-router/solution/main.ts, projects/skill-installer/solution/main.ts, projects/skill-installer/solution/cli.ts, projects/skill-validator/solution/stage1.rs, projects/skill-installer/stages/04-upgrades/docs/en.md, phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md, phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `no-match` | Ningún keyword o path puntuó | Agrega `keywords` o `paths` en routing.json |
| `ambiguous` | Los dos scores top difieren menos que `margin` | Distintifica los límites del trigger |
| `blocked` con `permission denied` | La skill o una dependencia necesitan más permisos |Aprobalo o elige otra ruta |
| `unsupported YAML syntax` | Tag, alias, multiline o valor flow | Usa un scalar plain o entre comillas dobles |
| `integrity mismatch` | El digest del bundle difiere del esperado | Corre `inspect`, compara `source_digest` |
| `modified installation` | Un archivo trackeado cambió desde la instalación | Mueve la edición al bundle de origen |
| Skill no disponible tras instalar | El host no re-escaneó su catálogo | Inicia una sesión nueva o re-escanea, y reintenta |
| El modelo nunca elige la skill | Descripción vaga o el budget la cortó | Revisa el log de discovery y el tamaño del catálogo |

## Reglas de escritura
type: tips
from: phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/docs/en.md, phases/13-tools-and-protocols/25-skill-invocation-and-routing/docs/en.md, phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md

- `name` debe coincidir con el directorio padre.
- Descripción: una cláusula para la capacidad, una para el límite del trigger.
- Agrega un límite negativo cuando dos skills comparten palabras. Testea los near misses.
- Filtra primero por elegibilidad. Luego rankea. Abstente cuando ningún score sea lo suficientemente fuerte.
- No interpoles argumentos crudos en comandos de shell.
- Nombra una skill dependiente y un fallback. Para cuando no esté disponible.

## Preguntas
type: qa
from: phases/13-tools-and-protocols/22-skills-and-agent-sdks/docs/en.md, phases/13-tools-and-protocols/25-skill-invocation-and-routing/docs/en.md, projects/skill-router/README.md, projects/skill-installer/README.md

- **¿Skill o hook?** Un hook cuando todo evento debe correr. Una skill para el juicio del modelo.
- **¿Skill o herramienta MCP?** Una herramienta para una capacidad externa tipada. Una skill para el procedimiento.
- **¿Un nombre explícito salta la política?** No. Igual pasa por cada gate.
- **¿El router corre la skill?** No. Solo emite planes y explicaciones.
- **¿Una instalación exitosa prueba la activación?** No. El agente debe descubrirlo.