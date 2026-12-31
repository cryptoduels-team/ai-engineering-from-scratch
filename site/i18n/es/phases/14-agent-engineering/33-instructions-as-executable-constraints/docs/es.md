# Instrucciones de agente como restricciones ejecutables

> Las instrucciones escritas como prosa son deseos. Las instrucciones escritas como restricciones son pruebas. El workbench convierte cada regla en algo que un agente puede comprobar en tiempo de ejecución y un revisor puede verificar a posteriori.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 32 (Minimal Workbench)
**Tiempo:** ~50 minutos

## Objetivos de aprendizaje

- Separar la prosa de enrutamiento de las reglas operativas.
- Expresar las reglas de arranque, las acciones prohibidas, la definición de terminado, el manejo de la incertidumbre y los límites de aprobación como restricciones verificables por máquina.
- Implementar un verificador de reglas que evalúe una ejecución contra el conjunto de reglas.
- Hacer que el conjunto de reglas sea diff-friendly para que la revisión pueda ver qué cambió.

## El problema

Un `AGENTS.md` típico se lee como documentación de incorporación. Le dice al agente que «tenga cuidado», que «pruebe a fondo» y que «pregunte si no está seguro». Tres días después, el agente entrega un cambio sin pruebas, escribe en un directorio prohibido y nunca pregunta porque nunca supo dónde estaba la línea.

Las instrucciones son potentes cuando son operativas y débiles cuando son aspiracionales. La solución es escribir reglas que el workbench pueda interpretar y el revisor pueda evaluar.

## El concepto

Las reglas pertenecen a `docs/agent-rules.md`, lejos del router raíz corto. Cada regla tiene un nombre, una categoría y una comprobación.

```mermaid
flowchart LR
  Router[AGENTS.md] --> Rules[docs/agent-rules.md]
  Rules --> Checker[rule_checker.py]
  Checker --> Report[rule_report.json]
  Report --> Reviewer[Revisor]
```

### Cinco categorías que cubren la mayoría de las reglas

| Categoría | Pregunta que responde la regla | Ejemplo |
|----------|---------------------------|---------|
| Arranque | ¿Qué debe ser cierto antes de empezar el trabajo? | "el archivo de estado existe y está actualizado" |
| Prohibiciones | ¿Qué nunca debe suceder? | "no editar `scripts/release.sh`" |
| Definición de terminado | ¿Qué demuestra que la tarea está completa? | "pytest termina con código 0 y la línea de aceptación pasa" |
| Incertidumbre | ¿Qué hace el agente cuando no está seguro? | "abrir una nota de pregunta en lugar de adivinar" |
| Aprobación | ¿Qué requiere aprobación humana? | "cualquier dependencia nueva, cualquier escritura en producción" |

Una regla que no encaja en ninguna de estas cinco categorías normalmente quiere ser dos reglas. Fuerza la división.

### Las reglas son legibles por máquina

Cada regla tiene un slug, una categoría, una descripción de una línea y un campo `check` que nombra una función en `rule_checker.py`. Añadir una regla significa añadir una comprobación; el verificador crece con el workbench.

### Las reglas son diff-friendly

Las reglas viven una por encabezado en un único archivo markdown. Los cambios de nombre son visibles en los diffs. Las reglas nuevas se colocan al principio de su categoría. Las reglas obsoletas se eliminan, no se dejan comentadas, porque el workbench es la fuente de verdad, no el registro del chat sobre cómo se sentía el equipo el trimestre pasado.

### Reglas frente a salvaguardas del framework

Las salvaguardas del framework (salvaguardas del SDK de agentes de OpenAI e interrupciones de LangGraph) hacen cumplir las reglas durante la ejecución. El conjunto de reglas de esta lección es el contrato legible por humanos y revisable que esos salvaguardas implementan. Necesitas ambos: el runtime detecta violaciones durante un turno, y el conjunto de reglas demuestra que el runtime está haciendo lo correcto.

### Divulgación progresiva: un mapa, no una enciclopedia

La razón por la que `AGENTS.md` sigue creciendo es que cada incidente añade una regla y ningún incidente elimina una. Al cabo de un año, el archivo tiene dos mil líneas, y el agente lee la primera pantalla, se queda sin presupuesto de atención y actúa sobre una fracción de lo que se le dijo. Un archivo de instrucciones gigante falla por la misma razón que falla un documento de incorporación de cuarenta páginas: el lector lo hojea una vez y nunca vuelve a la parte que importaba.

La solución no es un archivo más corto. Es un archivo en capas. El router raíz se mantiene lo bastante pequeño para leerse en cada sesión y no contiene nada más que punteros. La profundidad vive en archivos de tema que el agente carga solo cuando la tarea los toca. Dale al agente un mapa, no la enciclopedia entera, y deja que camine hasta la página que necesita.

```
AGENTS.md                  # router, < 50 líneas: qué es este repo, dónde mirar, las 5 reglas duras
docs/
  agent-rules.md           # el conjunto completo de reglas (esta lección)
  architecture.md          # se carga cuando la tarea toca límites de módulo
  testing.md               # se carga cuando la tarea escribe o ejecuta pruebas
  deploy.md                # se carga solo para trabajo de release, protegido por una regla de aprobación
feature_list.json          # el backlog (Fase 14 · 36)
```

| Nivel | Vive en | Cuándo se lee | Presupuesto de tamaño |
|------|----------|-----------|-------------|
| Router | `AGENTS.md` | En cada sesión, siempre | Menos de ~50 líneas |
| Reglas | `docs/agent-rules.md` | En cada sesión, al arrancar | Una pantalla por categoría |
| Documentos de tema | `docs/<topic>.md` | Solo cuando la tarea toca ese tema | Tan profundo como haga falta |

Dos pruebas mantienen honesta la estratificación. La prueba de alcanzabilidad: un agente debe poder llegar a cualquier regla en dos saltos como máximo desde el router, así que el router debe enlazar cada documento de tema por su ruta, no describirlo en prosa. La prueba de frescura: el router es lo bastante corto para que un revisor lo relea en cada PR, que es lo único que impide que vuelva a crecer en silencio hasta convertirse en la enciclopedia que sustituyó. Un puntero que ya no resuelve es un fallo peor que una regla ausente, así que un enlace roto en el router es en sí mismo una violación de la comprobación de arranque.

```figure
wb-rule-checkoff
```

## Constrúyelo

`code/main.py` incluye:

- Un `agent-rules.md` parser que carga las reglas en una dataclass.
- Funciones de comprobación al estilo `rule_checker.py`, una por cada referencia `check`.
- Una ejecución de demostración del agente que viola dos reglas y una pasada de comprobación que las detecta.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: conjunto de reglas procesado, traza de la ejecución, éxito/fallo por regla y un `rule_report.json` guardado junto al script.

## Patrones de producción en el mundo real

Tres patrones separan un conjunto de reglas que dura un trimestre de otro que se degrada en una semana.

**Etiquetado de severidad al escribir.** Cada regla lleva `severity`: `block`, `warn` o `info`. El verificador informa de los tres; el runtime solo se niega ante `block`. La mayoría de los equipos exageran la severidad al principio y luego la debilitan en silencio bajo la presión de los plazos; etiquetar al escribir obliga a hacer la calibración desde el inicio. Combínalo con la verification gate (Fase 14 · 38), que firma cualquier anulación de una regla `block` en un registro de auditoría `overrides.jsonl`.

**Caducidad de las reglas como función de forzado.** Cada regla lleva una fecha de `expires_at` (por defecto, 90 días desde su redacción). El verificador emite una advertencia cuando una regla aún vigente acumula 60 días consecutivos sin violaciones; la siguiente revisión trimestral o justifica mantenerla, o la debilita a `info`, o la elimina. Los datos de AI Code Review en producción de Cloudflare (abril de 2026, 131.246 ejecuciones de revisión en 5.169 repos en 30 días) mostraron que los conjuntos de reglas con caducidad explícita se mantenían por debajo de 30 reglas por repositorio; los conjuntos sin ella crecieron hasta más de 80, y la mayoría nunca se activaban.

**Markdown como fuente, JSON como caché.** `agent-rules.md` es el archivo original; `agent-rules.lock.json` es una caché que el verificador lee en el hot path. El lock se regenera mediante un hook de pre-commit. Los diffs de Markdown son revisables; el parsing de Markdown queda fuera de cada turno, porque el verificador carga únicamente el pequeño JSON pregenerado. Misma forma que `package.json` / `package-lock.json` y `Cargo.toml` / `Cargo.lock`.

## Úsalo

En producción:

- Claude Code, Codex y Cursor leen las reglas al inicio de la sesión y las citan cuando rechazan acciones. El verificador las vuelve a ejecutar en CI para detectar la deriva silenciosa.
- Las salvaguardas de OpenAI Agents SDK registran las mismas comprobaciones como salvaguardas de entrada y de salida. El markdown es la superficie de documentación; el SDK es la superficie de runtime.
- Los interrupts de LangGraph se disparan cuando un nodo en ejecución viola una regla. El manejador del interrupt lee la regla, pregunta al humano y reanuda.

El conjunto de reglas es portable entre los tres porque es solo markdown más nombres de funciones.

## Ponlo en producción

`outputs/skill-rule-set-builder.md` entrevista al responsable del proyecto, clasifica sus instrucciones en prosa ya existentes en las cinco categorías y emite un `agent-rules.md` versionado más un stub de verificador.

## Ejercicios

1. Añade una sexta categoría si tu producto la necesita de verdad. Defiende por qué no colapsa en una de las cinco.
2. Extiende el verificador para que una regla pueda llevar una severidad (`block`, `warn`, `info`) y el informe agregue en consecuencia.
3. Conecta el verificador al CI: haz que la build falle si una regla de severidad de bloqueo falla en la última ejecución del agente.
4. Añade un campo «expiry» por regla. Tras 90 días sin un fallo de comprobación, la regla queda pendiente de revisión.
5. Encuentra un `AGENTS.md` real y reescríbelo como reglas de las cinco categorías. ¿Cuántas de sus líneas eran operativas? ¿Cuántas eran aspiracionales?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| Regla operativa | "Una instrucción de verdad" | Una regla que el workbench puede comprobar en tiempo de ejecución |
| Regla aspiracional | "Ten cuidado" | Una regla sin comprobación; o se elimina o se convierte en operativa |
| Definición de terminado | "Aceptación" | Una prueba objetiva, respaldada en archivos, de que la tarea está completa |
| Severidad de bloqueo | "Regla dura" | Una violación detiene la ejecución; no puede silenciarse sin un operador |
| Caducidad de reglas | "Barrido de reglas obsoletas" | Una regla sin fallos durante N días queda lista para su retirada |

## Lecturas adicionales

- [Guardrails de OpenAI Agents SDK](https://openai.github.io/openai-agents-python/guardrails/)
- [Interrupts de LangGraph](https://langchain-ai.github.io/langgraph/how-tos/human_in_the_loop/breakpoints/)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [Rick Hightower, Agent RuleZ: A Deterministic Policy Engine](https://medium.com/@richardhightower/agent-rulez-a-deterministic-policy-engine-for-ai-coding-agents-9489e0561edf) — severidades block/warn/info en producción
- [Cloudflare, Orchestrating AI Code Review at Scale](https://blog.cloudflare.com/ai-code-review/) — 131 mil ejecuciones de revisión, lecciones sobre composición de reglas
- [microservices.io, GenAI development platform — part 1: guardrails](https://microservices.io/post/architecture/2026/03/09/genai-development-platform-part-1-development-guardrails.html) — defensa en profundidad entre las reglas y CI
- [Type-Checked Compliance: Deterministic Guardrails (arXiv 2604.01483)](https://arxiv.org/pdf/2604.01483) — Lean 4 como límite superior de la regla-como-comprobación
- [logi-cmd/agent-guardrails](https://github.com/logi-cmd/agent-guardrails) — implementación del merge-gate: alcance, pruebas de mutación y presupuestos de violaciones
- Fase 14 · 32 — el workbench mínimo en el que se integra este conjunto de reglas
- Fase 14 · 38 — la verification gate que consume el informe de reglas
- Fase 14 · 39 — el agente revisor que evalúa el cumplimiento de las reglas