# Compuertas de verificación

> El agente no puede marcar su propio trabajo como terminado. Una compuerta de verificación lee el contrato de alcance, el registro de retroalimentación, el informe de reglas y el diff, y responde a una sola pregunta: ¿está realmente completa esta tarea? Si la compuerta dice que no, la tarea no está terminada, sin importar lo que diga el chat.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 33 (Reglas), Fase 14 · 36 (Alcance), Fase 14 · 37 (Retroalimentación)
**Tiempo:** ~55 minutos

## Objetivos de aprendizaje

- Definir una compuerta de verificación como una función determinista sobre los artefactos del workbench.
- Combinar el informe de reglas, el informe de alcance, los registros de retroalimentación y el diff en un único veredicto.
- Emitir un `verification_report.json` que tanto el agente revisor como CI puedan leer.
- Negarse a avanzar una tarea ante cualquier fallo de severidad de bloqueo, sin excepciones.

## El problema

Los agentes declaran éxito con demasiada facilidad. Tres formas de fallo dominan:

- "Se ve bien." El modelo leyó su propio diff y decidió que era correcto.
- "Las pruebas pasaron." Dicho con confianza. Sin registro de que la prueba se haya ejecutado realmente.
- "Aceptación cumplida." Criterios de aceptación interpretados con la laxitud suficiente para significar "cualquier cosa que se parezca a hecho."

La solución del workbench es una única compuerta de verificación que lee los artefactos que el agente ya produjo y toma la decisión. La compuerta es determinista. La compuerta está en el control de versiones. La compuerta está integrada en CI. El agente no puede sobornarla.

## El concepto

```mermaid
flowchart TD
  Diff[Cambios] --> Gate[verify_agent.py]
  Scope[scope_report.json] --> Gate
  Rules[rule_report.json] --> Gate
  Feedback[feedback_record.jsonl] --> Gate
  Gate --> Verdict[verification_report.json]
  Verdict --> Pass{¿Superó las pruebas?}
  Pass -- Sí --> Review[Agente revisor]
  Pass -- No --> Refuse[No dar por terminado<br/>y avisar al usuario]
```

### Qué comprueba la compuerta

| Comprobación | Artefacto de origen | Severidad |
|-------|-----------------|----------|
| Todos los comandos de aceptación se ejecutaron | `feedback_record.jsonl` | bloqueo |
| Todos los comandos de aceptación salieron con código cero | `feedback_record.jsonl` | bloqueo |
| La comprobación de alcance no registra escrituras prohibidas | `scope_report.json` | bloqueo |
| La comprobación de alcance no registra escrituras fuera de alcance | `scope_report.json` | bloqueo o aviso |
| Todas las reglas de severidad de bloqueo pasan | `rule_report.json` | bloqueo |
| Sin códigos de salida `null` en la retroalimentación | `feedback_record.jsonl` | bloqueo |
| Los archivos modificados coinciden con `scope.allowed_files` | ambos | aviso |

Un hallazgo `warn` anota el veredicto; un hallazgo `block` impide `passed: true`.

### Determinista, no probabilística

La compuerta debe producir el mismo veredicto para el mismo conjunto de artefactos siempre. Sin jueces LLM. Los jueces LLM pertenecen al lado del revisor (Fase 14 · 39), donde el objetivo es la evaluación cualitativa, no el estado.

### Un informe, una ruta

La compuerta emite un `verification_report.json` por cierre de tarea, escrito en `outputs/verification/<task_id>.json`. CI consume la misma ruta. Varias compuertas con rutas distintas bifurcan la fuente de verdad.

### Negarse sin excepción

Los hallazgos de severidad de bloqueo no pueden ser anulados por el agente. Solo un humano puede anularlos, con un `override_reason` registrado y un id de usuario `overridden_by`. La anulación es un cambio firmado, no una decisión del agente.

```figure
wb-gate-sequence
```

## Constrúyelo

`code/main.py` implementa:

- Un cargador para cada artefacto de entrada, todos con stubs locales para que la lección sea autocontenida.
- Una función pura `verify(task_id, artifacts) -> VerdictReport`.
- Un impresor que muestra los resultados de cada comprobación y el resultado final de aprobación/fallo.
- Una demo con tres escenarios de tarea: aprobación limpia, expansión de alcance, aceptación faltante.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: tres informes de veredicto, cada uno guardado junto al script.

## Patrones de producción en el mundo real

Cinco patrones elevan la compuerta de "otro job de lint" a "la frontera que decide".

**Defensa en profundidad, no una única compuerta.** Hook de pre-commit → verificación de estado en CI → hook de autorización previo a las herramientas → compuerta previa al merge. Cada capa es determinista, de modo que un fallo en una capa es detectado por la siguiente. El playbook de marzo de 2026 de microservices.io es explícito: el hook de pre-commit es ineludible porque, a diferencia de una skill del lado del modelo, no depende de que el agente siga instrucciones. La compuerta de verificación se sitúa en la capa CI / pre-merge.

**Defensa por comprobación determinista, juez de modelo solo para el matiz.** El emparejamiento del Hybrid Norm de Anthropic de 2026: las recompensas verificables (pruebas unitarias, comprobaciones de esquema, códigos de salida) responden "¿el código resolvió el problema?" — las rúbricas LLM responden "¿el código es legible, seguro y conforme al estilo?" La compuerta ejecuta la primera clase; el revisor (Fase 14 · 39) ejecuta la segunda. Mezclarlas colapsa la señal.

**Registro de anulaciones firmado, no hilos de Slack.** Cada anulación emite una fila en `outputs/verification/overrides.jsonl` con: marca de tiempo, código de hallazgo, motivo, usuario firmante, commit HEAD actual. El runtime rechaza cualquier anulación que carezca de firma; la pista de auditoría está versionada en git. Esa es la línea entre una política de anulación y un teatro de anulaciones.

**Piso de cobertura como comprobación de primera clase.** Un `coverage_report.json` alimenta una comprobación de `coverage_floor` (80% por defecto). La compuerta falla si la cobertura medida cae por debajo del piso o por debajo del piso del merge anterior en más de 1 punto porcentual. Sin esta comprobación, los agentes borran en silencio las pruebas que fallan y los informes de verificación se quedan en verde.

**El modo `--strict` promueve los avisos a bloqueos.** Para las ramas de release, los PR que bloquean el envío o el triage posincidente, `--strict` convierte cada advertencia en un fallo duro. La flag es opt-in por rama; no es el valor predeterminado global, porque ser estricto en todo corroe el flujo del día a día.

## Úsalo

Patrones de producción:

- **Paso de CI.** Un job `verify_agent` ejecuta la compuerta contra los artefactos finales del agente. La protección de merge se niega sin `passed: true`.
- **Hook previo a la entrega.** El runtime del agente invoca la compuerta antes de generar el documento de entrega. Sin veredicto verde, no hay entrega.
- **Triage manual.** Los operadores leen el informe cuando un agente declara éxito y un humano lo sospecha.

La compuerta es la frontera que decide en el flujo del workbench. Toda otra superficie está aguas arriba de ella.

## Ponlo en producción

`outputs/skill-verification-gate.md` conecta la compuerta a un proyecto concreto: qué comandos de aceptación la alimentan, qué reglas son de severidad de bloqueo, qué escrituras fuera de alcance se toleran y cómo se almacena la pista de auditoría de anulaciones.

## Ejercicios

1. Agrega una comprobación `coverage_floor`: el comando de prueba debe producir un informe de cobertura con al menos 80%. Decide qué artefacto define el piso.
2. Implementa un modo `--strict` que promueva cada `warn` a `block`. Documenta los casos en los que el modo estricto es el valor predeterminado correcto.
3. Haz que la compuerta produzca un resumen en Markdown además del JSON. Justifica qué campos deben ir en el resumen.
4. Agrega una comprobación `time_since_last_human_touch`: cualquier archivo editado dentro de los 60 segundos posteriores a una pulsación de tecla humana queda exento de los avisos fuera de alcance.
5. Ejecuta la compuerta sobre un diff real de un agente de tu producto. ¿Cuántos hallazgos son reales y cuántos son ruido? ¿Dónde necesita crecer la compuerta?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Compuerta de verificación | "La comprobación que detiene las cosas" | Función determinista sobre los artefactos del workbench que produce un veredicto de aprobación/fallo |
| Severidad de bloqueo | "Fallo duro" | Un hallazgo que impide `passed: true` y requiere una anulación firmada |
| Registro de anulaciones | "Por qué la dejamos pasar" | Entradas firmadas con motivo e id de usuario, auditadas en la revisión |
| Comando de aceptación | "La prueba" | Un comando de shell cuyo código de salida cero es lo que `done` significa |
| Una única ruta de informe | "Fuente de verdad" | `outputs/verification/<task_id>.json`, que consumen por igual CI y los humanos |

## Lecturas adicionales

- [Anthropic, Harness design for long-running application development](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [OpenAI Agents SDK guardrails](https://openai.github.io/openai-agents-python/guardrails/)
- [microservices.io, GenAI dev platform: guardrails](https://microservices.io/post/architecture/2026/03/09/genai-development-platform-part-1-development-guardrails.html) — defensa en profundidad entre pre-commit y CI
- [ICMD, The 2026 Playbook for Agentic AI Ops](https://icmd.app/article/the-2026-playbook-for-agentic-ai-ops-guardrails-costs-and-reliability-at-scale-1776661990431) — escalera de compuertas de aprobación (borrador → aprobación → automático por debajo de los umbrales)
- [Type-Checked Compliance: Deterministic Guardrails (arXiv 2604.01483)](https://arxiv.org/pdf/2604.01483) — Lean 4 como límite superior del gating determinista
- [logi-cmd/agent-guardrails — merge gate spec](https://github.com/logi-cmd/agent-guardrails) — compuertas de alcance + pruebas de mutación
- [Guardrails AI x MLflow](https://guardrailsai.com/blog/guardrails-mlflow) — validadores deterministas como scorers de CI
- Fase 14 · 27 — defensas contra la inyección de prompts (el par adversarial de la compuerta)
- Fase 14 · 36 — el contrato de alcance que esta compuerta hace cumplir
- Fase 14 · 37 — el registro de retroalimentación que esta compuerta puntúa
- Fase 14 · 39 — el agente revisor al que la compuerta entrega