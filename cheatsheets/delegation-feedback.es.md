---
id: delegation-feedback
title: Delegation, Isolation and Feedback Ratchets
code: DI
subtitle: Plan from evidence, split work by exclusive ownership, and promote each correction to the earliest owning layer.
hue: 280
sources: phases/14-agent-engineering/44-plan-from-evidence, phases/14-agent-engineering/45-delegate-with-isolation, phases/14-agent-engineering/46-turn-feedback-into-system, phases/14-agent-engineering/54-build-the-feedback-ratchet, projects/workflow-hooks
source_hash: f0b703417fb900be
---

## Plan, delega, integra
type: architecture
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md

```arch
node | plan | 1,1 | Approved plan | waves from dependencies | store
node | api | 2,1 | API work unit | owns its paths | process
node | docs | 2,2 | Docs work unit | owns its paths | process
node | h1 | 3,1 | Proof and handoff | API unit | store
node | h2 | 3,2 | Proof and handoff | docs unit | store
node | rev | 4,1 | Integration review | read only | model
node | gate | 4,2 | Full verification gate | cross-unit | process
edge | plan | api |
edge | plan | docs |
edge | api | h1 |
edge | docs | h2 |
edge | h1 | rev |
edge | h2 | rev |
edge | rev | gate |
```

## El loop del ratchet
type: flow
from: phases/14-agent-engineering/54-build-the-feedback-ratchet/docs/en.md

1. **Observe**: registra una señal concreta.
2. **Connect**: llárela con un outcome, restricción o supuesto.
3. **Locate**: encuentra la capa del sistema más temprana que posee la causa.
4. **Change**: crea un cambio acotado con un solo owner.
5. **Verify**: prueba que la recurrencia se vuelve menos probable.
6. **Review**: decide mantener, revisar o jubilar el control.

## Cinco compromisos por work item
type: concepts
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/14-agent-engineering/44-plan-from-evidence/code/main.py

- **Identifier**: referencia estable para dependencias y handoff.
- **Change**: el cambio de comportamiento o contrato más pequeño.
- **Evidence**: hechos del repositorio que justifican el cambio.
- **Dependencies**: trabajo que debe ser verdad primero.
- **Proof**: el chequeo exacto que cierra el ítem.
- **Wave**: ítems cuyas dependencias están todas completas. Corren juntos.
- **Contrato primero**: la implementación y los docs esperan al contrato.

## Delegar o mantener serial
type: comparison
from: phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md

| Factor | Delegar | Mantener serial |
|---|---|---|
| Archivos | Archivos y contratos disjuntos | Los mismos archivos |
| Decisiones | Incógnitas distintas | La misma decisión sin resolver |
| Ambiente | Worktrees o sandboxes separados | El mismo ambiente mutable |
| Ejemplo de lab | Unidades API y docs, paths disjuntos | La unidad docs posee app/, el plan bloquea |

## Tres capas de aislamiento
type: concepts
from: phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md

- **Filesystem**: worktrees o sandboxes separados detienen ediciones compartidas accidentales.
- **Ownership**: los contratos evitan que dos workers editen el mismo path.
- **State**: logs y outputs separados conservan la evidencia de cada worker.
- **Límite**: dos worktrees limpios pueden aún así producir diseños en conflicto.
- **Integrator**: lee el output de proof, mergea en orden de dependencia, corre el gate completo.

## Rutea una señal a su capa
type: concepts
from: phases/14-agent-engineering/46-turn-feedback-into-system/docs/en.md, phases/14-agent-engineering/54-build-the-feedback-ratchet/docs/en.md, phases/14-agent-engineering/54-build-the-feedback-ratchet/code/main.py

- **Resultado equivocado, regresión, falso positivo**: evaluación o test.
- **Contexto faltante, trabajo duplicado, fact obsoleto**: fuente de contexto.
- **Acción fuera de scope o insegura**: scope o política de permisos.
- **Timeout, tormenta de retries**: control de runtime.
- **Setup repetido o error de comando**: automatización o herramienta.
- **Error de formato de output**: ejemplo canónico más validator.
- **Desacuerdo de producto**: decision record humano o backlog estructurado.
- **Prioridad**: severidad por frecuencia. La severidad va de 1 a 5.

## Funciones de la lección
type: task-table
from: phases/14-agent-engineering/44-plan-from-evidence/code/main.py, phases/14-agent-engineering/45-delegate-with-isolation/code/main.py, phases/14-agent-engineering/46-turn-feedback-into-system/code/main.py, phases/14-agent-engineering/54-build-the-feedback-ratchet/code/main.py

| Tarea | Código |
|---|---|
| Chequea los receipts del plan | `validate(items)` |
| Calcula las waves del plan | `execution_waves(items)` |
| Status del plan ready o blocked | `plan_document(items)` |
| Detecta overlap de paths padre | `paths_overlap(left, right)` |
| Status de delegación | `delegation_plan(units)` |
| Corrección a control | `promote(correction)` |
| Dedupe por fingerprint | `ratchet(corrections)` |
| Señales a acciones ordenadas | `backlog(signals)` |

## CLI de workflow hooks
type: command-table
span: 2
from: projects/workflow-hooks/README.md, projects/workflow-hooks/solution/cli.ts, projects/workflow-hooks/stages/03-policy/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 scripts/project_test.py workflow-hooks --init learning-artifacts/workflow-hooks` | Crea el workspace del aprendiz |
| `python3 scripts/project_test.py workflow-hooks --stage <n> --path learning-artifacts/workflow-hooks` | Testea una etapa |
| `python3 scripts/project_test.py workflow-hooks --all --solution --strict` | Verifica la solución de referencia |
| `node <dir>/cli.ts capture <store> <corrections.jsonl>` | Ingresa correcciones y guarda el store |
| `node <dir>/cli.ts inspect <store>` | Lista reglas con `approval_digest` |
| `node <dir>/cli.ts approve <store> <digest>` | Aprueba la regla con el digest actual exacto |
| `node <dir>/cli.ts emit <store> <scope>` | Imprime `additional_context` para las reglas aprobadas en scope |
| `node <dir>/cli.ts retire <store> <digest>` | Quita la regla de los emits. La evidencia queda |

## Ciclo de vida de la regla en código
type: annotated-code
lang: typescript
from: projects/workflow-hooks/solution/main.ts, projects/workflow-hooks/solution/cli.ts

```typescript
const c = ingest(raw);                       // scope lowercased, rule case kept
const rules = consolidate(corrections);      // group by scope and rule text
rule.sessions.length                         // unique sessions, not events
transition(rule, "approve");                 // needs minimumSessions = 2
transition(rule, "retire");                  // retired cannot be approved
hook(rules, "orchard");                      // approved, scope or global
ruleDigest(rule);                            // sha256 of scope, text, evidence
await save("rules.json", rules);             // temp file, then fs.rename
await load("rules.json");                    // ENOENT gives an empty list
```

## Valores por defecto y límites
type: defaults
from: projects/workflow-hooks/solution/main.ts, phases/14-agent-engineering/46-turn-feedback-into-system/code/main.py, phases/14-agent-engineering/54-build-the-feedback-ratchet/code/main.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `minimumSessions` | 2 | Sesiones independientes para aprobar |
| `c.rule.length` | 500 | Una regla más larga es "too large" |
| `c.source.length` | 2000 | Una fuente más larga es "too large" |
| `version` del store | 1 | Otras versiones dan "invalid store" |
| `mode` del archivo temporal | 0o600 | Permisos solo del owner |
| Piso de `recurrence` | 1 | Por debajo se salta la corrección |
| Fingerprint del control | 12 | Caracteres hex de sha256 |
| `severity` de la señal | range(1, 6) | La frecuencia debe ser positiva |

## Errores y arreglos
type: troubleshooting
span: 2
from: phases/14-agent-engineering/44-plan-from-evidence/code/main.py, phases/14-agent-engineering/45-delegate-with-isolation/code/main.py, phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md, projects/workflow-hooks/solution/main.ts, projects/workflow-hooks/solution/cli.ts

| Síntoma | Causa | Arreglo |
|---|---|---|
| `has no repository evidence` | Un work item no tiene receipt | Agrega un path de archivo y línea |
| `has no proof command` | Proof vacío | Nombra el chequeo exacto que lo cierra |
| `dependency cycle among` | Los ítems se esperan entre sí | Encuentra el desacuerdo de producto oculto |
| `overlap at` en `conflicts` | La unidad docs posee `app/`, un path padre | Dale a cada unidad paths exclusivos |
| `insufficient independent sessions` | Una sesión, muchos eventos | Espera una segunda sesión |
| `exact current rule digest required` | El digest es viejo tras evidencia nueva | Corre inspect, aprueba el digest nuevo |
| `credential-like content` | La regla o la fuente traen forma de key | Redacta antes de ingestar |
| `conflicting correction id` | Mismo id, contenido distinto | Nunca reuses un id para contenido nuevo |

## Preguntas
type: qa
from: phases/14-agent-engineering/44-plan-from-evidence/docs/en.md, phases/14-agent-engineering/45-delegate-with-isolation/docs/en.md, phases/14-agent-engineering/46-turn-feedback-into-system/docs/en.md, projects/workflow-hooks/stages/02-consolidate/docs/en.md

- **¿Cuándo la evidencia es real?** Cuando puede cambiar el plan.
- **¿El integrator reescribe la mayor parte de un resultado?** La descomposición fue equivocada.
- **¿Por qué contar sesiones, y no eventos?** La entrega repetida del hook no es evidencia independiente.
- **¿Promueve toda corrección?** No. Solo cuando la recurrencia o la consecuencia lo justifican.
- **¿Quién posee los cambios de comportamiento público?** El humano. Los agentes poseen trabajo acotado.

## Consejos
type: tips
from: phases/14-agent-engineering/46-turn-feedback-into-system/docs/en.md, phases/14-agent-engineering/54-build-the-feedback-ratchet/docs/en.md, projects/workflow-hooks/README.md

- Arregla la causa, no el síntoma. "El agente editó el README" es un síntoma.
- Un test focado es más fuerte que un párrafo que le pide al agente que lo recuerde.
- Dale a cada control un owner, una verificación y una condición de retiro.
- Júbila un control solo con evidencia. No lo borres porque se sienta viejo.
- Conserva el case exacto de API_KEY dentro de una regla.