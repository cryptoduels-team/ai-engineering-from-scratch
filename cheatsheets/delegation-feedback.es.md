---
id: delegation-feedback
title: Delegation, Isolation and Feedback Ratchets
code: DI
subtitle: Planifica con evidencia, asigna responsables y corrige cada problema en la primera etapa donde se origina.
hue: 280
sources: phases/14-agent-engineering/44-plan-from-evidence, phases/14-agent-engineering/45-delegate-with-isolation, phases/14-agent-engineering/46-turn-feedback-into-system, phases/14-agent-engineering/54-build-the-feedback-ratchet, projects/workflow-hooks
source_hash: f0b703417fb900be
---

## Ciclo de mejora continua
type: flow
from: phases/14-agent-engineering/54-build-the-feedback-ratchet/docs/en.md

1. **Observa**: registra una señal concreta.
2. **Relaciona**: vincula la señal con un resultado, una restricción o un supuesto.
3. **Localiza**: busca la primera capa donde surge el problema.
4. **Cambia**: limita el alcance y asigna un único responsable.
5. **Verifica**: comprueba que sea menos probable que se repita.
6. **Revisa**: decide si conservar, ajustar o retirar el control.

## Cinco compromisos por tarea
type: concepts
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/code/main.py

- **Identificador**: referencia estable para dependencias y traspasos.
- **Cambio**: ajuste mínimo del comportamiento o del contrato.
- **Evidencia**: datos del repositorio que justifican el cambio.
- **Dependencias**: lo que debe estar listo antes de empezar.
- **Prueba**: comprobación exacta que permite cerrar la tarea.
- **Grupo de ejecución**: tareas sin dependencias pendientes que pueden avanzar juntas.
- **Primero el contrato**: la implementación y la documentación esperan a que se defina.

## Cuándo delegar
type: comparison
from: phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md

| Factor | Delegar | Trabajar en serie |
|---|---|---|
| Archivos | Archivos y contratos disjuntos | Los mismos archivos |
| Decisiones | Incógnitas distintas | La misma decisión sin resolver |
| Entorno | Árboles de trabajo o entornos aislados | Entorno mutable compartido |
| Ejemplo | API y documentación en rutas distintas | La documentación abarca app/ y bloquea el plan |

## Tres capas de aislamiento
type: concepts
from: phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md

- **Archivos**: separa los árboles de trabajo para evitar ediciones accidentales.
- **Responsabilidad**: los contratos evitan que dos agentes editen la misma ruta.
- **Estado**: separa registros y resultados para conservar la evidencia de cada agente.
- **Límite**: dos árboles de trabajo limpios aún pueden producir diseños incompatibles.
- **Integración**: revisa las pruebas, integra según las dependencias y valida el conjunto.

## Dónde corregir cada problema
type: concepts
from: phases/14-agent-engineering/46-turn-feedback-into-system/docs/en.md, phases/14-agent-engineering/54-build-the-feedback-ratchet/docs/en.md, phases/14-agent-engineering/54-build-the-feedback-ratchet/code/main.py

- **Resultado incorrecto, regresión o falso positivo**: evaluación o prueba.
- **Datos ausentes, duplicados u obsoletos**: fuente de contexto.
- **Acción no prevista o insegura**: alcance o permisos.
- **Tiempo agotado o exceso de reintentos**: control de ejecución.
- **Configuración repetida o comando fallido**: automatización o herramienta.
- **Formato de salida incorrecto**: ejemplo de referencia y validador.
- **Desacuerdo sobre el producto**: registro de decisiones o lista de tareas.
- **Prioridad**: gravedad de 1 a 5 multiplicada por la frecuencia.

## Funciones de la lección
type: task-table
from: phases/14-agent-engineering/44-plan-from-evidence/code/main.py, phases/14-agent-engineering/45-delegate-with-isolation/code/main.py, phases/14-agent-engineering/46-turn-feedback-into-system/code/main.py, phases/14-agent-engineering/54-build-the-feedback-ratchet/code/main.py

| Tarea | Código |
|---|---|
| Valida los comprobantes del plan | `validate(items)` |
| Agrupa las tareas por dependencias | `execution_waves(items)` |
| Estado del plan: ready o blocked | `plan_document(items)` |
| Detecta rutas anidadas en conflicto | `paths_overlap(left, right)` |
| Estado de la delegación | `delegation_plan(units)` |
| Convierte correcciones en controles | `promote(correction)` |
| Elimina duplicados por huella | `ratchet(corrections)` |
| Ordena las señales por prioridad | `backlog(signals)` |

## Planifica, delega e integra
type: architecture
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md

```arch
node | plan | 1,1 | Plan aprobado | grupos según dependencias | store
node | api | 2,1 | Unidad de API | gestiona sus rutas | process
node | docs | 2,2 | Documentación | gestiona sus rutas | process
node | h1 | 3,1 | Pruebas y entrega | unidad de API | store
node | h2 | 3,2 | Pruebas y entrega | documentación | store
node | rev | 4,1 | Revisión de integración | solo lectura | model
node | gate | 4,2 | Verificación completa | entre unidades | process
edge | plan | api |
edge | plan | docs |
edge | api | h1 |
edge | docs | h2 |
edge | h1 | rev |
edge | h2 | rev |
edge | rev | gate |
```

## CLI de automatización del flujo de trabajo
type: command-table
span: 2
from: projects/workflow-hooks/README.md, projects/workflow-hooks/solution/cli.ts, projects/workflow-hooks/stages/03-policy/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py workflow-hooks --init learning-artifacts/workflow-hooks` | Crea el espacio de trabajo del estudiante |
| `python3 scripts/project_test.py workflow-hooks --stage <n> --path learning-artifacts/workflow-hooks` | Prueba una etapa |
| `python3 scripts/project_test.py workflow-hooks --all --solution --strict` | Verifica la solución de referencia |
| `node <dir>/cli.ts capture <store> <corrections.jsonl>` | Incorpora y guarda las correcciones |
| `node <dir>/cli.ts inspect <store>` | Lista reglas con `approval_digest` |
| `node <dir>/cli.ts approve <store> <digest>` | Aprueba la regla con la huella actual |
| `node <dir>/cli.ts emit <store> <scope>` | Imprime `additional_context` para las reglas aprobadas en ese ámbito |
| `node <dir>/cli.ts retire <store> <digest>` | Deja de emitir la regla y conserva la evidencia |

## Ciclo de vida de la regla en código
type: annotated-code
lang: typescript
from: projects/workflow-hooks/solution/main.ts, projects/workflow-hooks/solution/cli.ts

```typescript
const c = ingest(raw);                       // ámbito en minúsculas, regla intacta
const rules = consolidate(corrections);      // agrupa por ámbito y texto de la regla
rule.sessions.length                         // sesiones distintas, no eventos
transition(rule, "approve");                 // requiere minimumSessions = 2
transition(rule, "retire");                  // una regla retirada no se aprueba
hook(rules, "orchard");                      // aprobada, del ámbito o global
ruleDigest(rule);                            // sha256 del ámbito, texto y evidencia
await save("rules.json", rules);             // archivo temporal y luego fs.rename
await load("rules.json");                    // ENOENT devuelve una lista vacía
```

## Valores por defecto y límites
type: defaults
from: projects/workflow-hooks/solution/main.ts, phases/14-agent-engineering/46-turn-feedback-into-system/code/main.py, phases/14-agent-engineering/54-build-the-feedback-ratchet/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `minimumSessions` | 2 | Sesiones independientes para aprobar |
| `c.rule.length` | 500 | Una regla más larga es "too large" |
| `c.source.length` | 2000 | Una fuente más larga es "too large" |
| `version` del almacén | 1 | Otras versiones dan "invalid store" |
| `mode` del archivo temporal | 0o600 | Permisos solo para el propietario |
| Mínimo de `recurrence` | 1 | Por debajo se salta la corrección |
| Huella del control | 12 | Caracteres hexadecimales de sha256 |
| `severity` de la señal | range(1, 6) | La frecuencia debe ser positiva |

## Errores y arreglos
type: troubleshooting
span: 2
from: phases/14-agent-engineering/44-plan-from-evidence/code/main.py, phases/14-agent-engineering/45-delegate-with-isolation/code/main.py, phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md, projects/workflow-hooks/solution/main.ts, projects/workflow-hooks/solution/cli.ts

| Síntoma | Causa | Arreglo |
|---|---|---|
| `has no repository evidence` | Falta evidencia | Indica archivo y línea |
| `has no proof command` | Falta la prueba | Indica el comando de verificación |
| `dependency cycle among` | Los ítems se esperan entre sí | Busca el desacuerdo de producto oculto |
| `overlap at` en `conflicts` | La documentación abarca la ruta superior `app/` | Asigna rutas exclusivas |
| `insufficient independent sessions` | Una sesión, muchos eventos | Espera una segunda sesión |
| `exact current rule digest required` | La evidencia cambió la huella | Ejecuta inspect y aprueba la nueva huella |
| `credential-like content` | Parece una credencial | Oculta el dato antes de incorporarlo |
| `conflicting correction id` | Mismo ID, distinto contenido | Usa otro ID para el contenido nuevo |

## Preguntas
type: qa
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md, phases/14-agent-engineering/46-turn-feedback-into-system/docs/en.md, projects/workflow-hooks/stages/02-consolidate/docs/en.md

- **¿Cuándo la evidencia es real?** Cuando puede cambiar el plan.
- **¿Hay que reescribir casi todo al integrar?** La división del trabajo no fue adecuada.
- **¿Por qué contar sesiones y no eventos?** Repetir un evento no aporta evidencia independiente.
- **¿Toda corrección se convierte en regla?** Solo si su frecuencia o su impacto lo justifican.
- **¿Quién decide los cambios de comportamiento público?** La persona responsable. Los agentes tienen un alcance limitado.

## Consejos
type: tips
from: phases/14-agent-engineering/46-turn-feedback-into-system/docs/en.md, phases/14-agent-engineering/54-build-the-feedback-ratchet/docs/en.md, projects/workflow-hooks/README.md

- Arregla la causa, no el síntoma; "el agente editó el README" es un síntoma.
- Una prueba específica es más eficaz que un recordatorio.
- Asigna a cada control un responsable, una prueba y una condición de retirada.
- Retira un control solo si la evidencia lo justifica, no por su antigüedad.
- Respeta las mayúsculas de API_KEY en la regla.