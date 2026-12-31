# Traspaso multi-sesión

> La sesión va a terminar. El trabajo no. El paquete de traspaso es el artefacto que convierte «el agente trabajó una hora» en «la siguiente sesión es productiva en el primer minuto». Constrúyelo a propósito, no como algo que se deja para el final.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 34 (Memoria del repo), Fase 14 · 38 (Verificación), Fase 14 · 39 (Revisor)
**Tiempo:** ~50 minutos

## Objetivos de aprendizaje

- Identificar los siete campos que necesita todo paquete de traspaso.
- Generar un traspaso a partir de los artefactos del banco de trabajo sin escribir la prosa a mano.
- Recortar registros de feedback extensos en un resumen del tamaño de un traspaso.
- Hacer que la primera acción de la siguiente sesión sea determinista.

## El problema

La sesión termina. El agente dice «bien, hemos avanzado». Se abre la siguiente sesión. El siguiente agente pregunta «¿dónde nos quedamos?». La respuesta del primer agente ya no está. El siguiente agente redescubre, vuelve a ejecutar los mismos comandos, le vuelve a hacer al humano las mismas preguntas y pierde treinta minutos recuperando los últimos treinta segundos de la sesión anterior.

El costo de un traspaso malo se paga en cada sesión durante toda la vida de la tarea. La solución es un paquete generado automáticamente al final de la sesión: qué cambió, por qué, qué se probó, qué falló, qué queda, qué hacer primero la próxima vez.

## El concepto

```mermaid
flowchart LR
  State[agent_state.json] --> Generator[generate_handoff.py]
  Verdict[verification_report.json] --> Generator
  Review[review_report.json] --> Generator
  Feedback[feedback_record.jsonl] --> Generator
  Generator --> Handoff[handoff.md + handoff.json]
  Handoff --> Next[Siguiente sesión]
```

### Los siete campos que todo traspaso lleva

| Campo | Pregunta que responde |
|-------|-----------------------|
| `summary` | Un párrafo con lo que se hizo |
| `changed_files` | El diff de un vistazo |
| `commands_run` | Lo que realmente se ejecutó |
| `failed_attempts` | Lo que se probó y por qué no funcionó |
| `open_risks` | Qué podría pasar factura en la siguiente sesión, con severidad |
| `next_action` | El primer paso concreto que da la siguiente sesión |
| `verdict_pointer` | Ruta a los informes de verificación + revisión |

El campo `next_action` es el que soporta la carga. Un traspaso con todo excepto `next_action` es un informe de estado, no un traspaso.

### Los traspasos se generan, no se escriben

Un traspaso escrito a mano es un traspaso que se omite en un día difícil. El generador lee los artefactos del banco de trabajo y emite el paquete. El trabajo del agente es dejar el banco de trabajo en un estado que el generador pueda resumir, no escribir el resumen.

### Dos formas: legible por humanos y legible por máquinas

`handoff.md` es lo que lee el humano. `handoff.json` es lo que carga el siguiente agente. Ambos provienen de los mismos artefactos de origen. Si divergen, gana el JSON.

### Recorte del registro de feedback

El `feedback_record.jsonl` completo puede tener cientos de entradas. El traspaso lleva solo las últimas K más toda entrada con salida distinta de cero. La siguiente sesión carga el log completo si lo necesita, pero el paquete se mantiene pequeño.

### Dejar un estado limpio

Un traspaso describe el trabajo. Un estado limpio hace que el trabajo sea reanudable. No son lo mismo. Un `handoff.md` perfecto no vale nada si la siguiente sesión se abre con un diff aplicado a medias, un archivo temporal que el agente olvidó, una rama suelta y pruebas que dan error antes de siquiera ejecutarse. El siguiente agente entonces gasta sus primeros diez minutos limpiando lo que dejó el anterior en lugar de construir, y el costo se acumula en cada sesión durante toda la vida de la tarea.

Así que la sesión no termina cuando la funcionalidad funciona. Termina cuando el banco de trabajo está en un estado que el generador pueda resumir y en el que la siguiente sesión pueda confiar. La limpieza es una fase en sí misma, que se ejecuta antes del traspaso, y es una comprobación, no un hábito, porque el hábito es justamente lo que se omite en un día difícil.

| Comprobación | Limpio significa | Sucio bloquea porque |
|--------------|------------------|----------------------|
| Árbol de trabajo | Cada cambio con commit hecho o guardado explícitamente en stash, con una nota | Un diff aplicado a medias parece trabajo intencional para el siguiente agente |
| Artefactos temporales | Sin `*.tmp`, directorios scratch, prints de depuración ni bloques comentados olvidados | Los archivos sueltos contaminan el diff y el modelo mental del siguiente agente |
| Pruebas | En verde, o en rojo con el fallo nombrado en `open_risks` | Una prueba en rojo silenciosa es una trampa en la que la siguiente sesión pisa |
| Tablero de funcionalidades | El estado `feature_list.json` refleja la realidad (Fase 14 · 36) | Un tablero desactualizado manda a la siguiente sesión a un trabajo que ya está hecho |
| Rama | En la rama esperada, sin detached HEAD ni ramas huérfanas | Una rama equivocada significa que el primer commit de la siguiente sesión cae en el lugar equivocado |

La fase de limpieza emite su `clean_state.json` de problemas bloqueantes; una lista vacía es la precondición que el generador de traspasos exige con un assert antes de escribir un paquete. Un traspaso construido sobre un árbol sucio no es un traspaso: es un desorden reenviado. Los dos artefactos se emparejan: la limpieza prueba que se puede dejar el banco de trabajo sin riesgo, y el traspaso prueba que la siguiente sesión sabe dónde empezar.

```figure
wb-handoff-packet
```

## Constrúyelo

`code/main.py` implementa:

- Un loader que reúne estado, veredicto, revisión y feedback en un solo `WorkbenchSnapshot`.
- Una función `generate_handoff(snapshot) -> (markdown, payload)`.
- Un filtro que toma las últimas K entradas de feedback más todas las salidas con código distinto de cero.
- Una ejecución de demostración que escribe `handoff.md` y `handoff.json` junto al script.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: un cuerpo de traspaso impreso, además de ambos archivos en disco.

## Patrones de producción en el mundo real

Codex CLI, Claude Code y OpenCode traen cada uno una historia distinta de compactación; el paquete de traspaso estructurado se apoya sobre los tres.

**Las estrategias de compactación varían; el esquema del paquete no.** El POST /v1/responses/compact de Codex CLI es un blob AES opaco del lado del servidor (ruta rápida para los modelos de OpenAI); el fallback es un «resumen de traspaso» local agregado como un mensaje `_summary` con rol de usuario. Claude Code ejecuta compactación progresiva en cinco etapas al 95% del contexto. OpenCode hace ocultamiento de mensajes por marca de tiempo más un resumen LLM de 5 encabezados. Tres mecanismos distintos, la misma necesidad: serializar en un artefacto portable lo que sobrevive a la compresión. El paquete es ese artefacto.

**El traspaso a sesión fresca no es compactación.** La compactación extiende una sesión; el traspaso cierra una limpiamente y comienza la siguiente. El planteamiento del Issue #20372 de Hermes (abril de 2026) es correcto: cuando la compresión dentro de la propia sesión empieza a degradarse, el agente debe escribir un traspaso compacto, terminar la sesión y reanudar en un contexto fresco. El paquete es lo que hace barata esa transición. El error es seguir comprimiendo hasta que la calidad colapsa; la solución es presupuestar un traspaso temprano y limpio.

**Un traspaso activo por rama y por tema.** La coordinación multiagente se rompe más por traspasos desactualizados que por malas salidas del modelo. Incluye siempre `branch`, `last_known_good_commit` y `status` de `active | superseded | archived`. Los traspasos desactualizados se archivan; solo el activo dirige la siguiente sesión. Esta es la diferencia entre el traspaso-como-notas y el traspaso-como-estado.

**Cierra antes del 50-75% de contexto, no al llegar al muro.** El playbook del patrón escrito a mano (CLAUDE.md + HANDOVER.md) reporta los mejores resultados cuando la sesión termina con un presupuesto de contexto del 50-75% en lugar del 95%. El generador de paquetes corre limpio antes de que los artefactos de compresión contaminen el estado de origen. Barato de escribir mientras el contexto está intacto; caro cuando el modelo ya está perdiendo el hilo.

## Úsalo

Patrones de producción:

- **Hook de fin de sesión.** El runtime dispara el generador cuando el usuario cierra el chat. El paquete va a `outputs/handoff/<session_id>/`.
- **Plantilla de PR.** El markdown del generador es también el cuerpo de un PR. Los revisores lo leen sin abrir otros cinco archivos.
- **Traspaso entre agentes.** Se construye con un producto (Claude Code) y se continúa con otro (Codex). El paquete es la lingua franca.

El paquete es pequeño, uniforme y barato de producir. El ahorro de costo se acumula con cada sesión.

## Lánzalo a producción

`outputs/skill-handoff-generator.md` produce un generador ajustado a las rutas de artefactos de un proyecto, un hook de fin de sesión que lo ejecuta y un esquema `handoff.json` que el siguiente agente lee al arrancar.

## Ejercicios

1. Agrega un campo `assumptions_to_validate` que exponga cada suposición que el constructor registró pero que el revisor no puntuó por encima de 1.
2. Recorta el resumen de feedback de forma distinta para las ejecuciones que fallan frente a las que pasan. Defiende la asimetría.
3. Incluye una lista de «preguntas para el humano». ¿Cuál es el umbral para que una pregunta entre en el paquete en lugar de en un mensaje de chat?
4. Haz el generador idempotente: ejecutarlo dos veces produce el mismo paquete. ¿Qué debe ser estable para que eso se cumpla?
5. Agrega una sección de «prerrequisitos de la siguiente sesión» que enumere exactamente los artefactos que la siguiente sesión debe cargar antes de actuar.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| Paquete de traspaso | «Resumen de sesión» | Artefacto generado que lleva los siete campos, tanto en markdown como en JSON |
| Siguiente acción | «Qué hacer primero» | El único paso concreto que arranca la siguiente sesión |
| Recorte de feedback | «Resumen del registro» | Las últimas K entradas más cada salida distinta de cero |
| Informe de estado | «Lo que hicimos» | Un documento al que le falta `next_action`; útil, pero no un traspaso |
| Puntero al veredicto | «Recibo» | Ruta a los informes de verificación + revisión para trazabilidad |

## Lecturas adicionales

- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [OpenAI Agents SDK handoffs](https://openai.github.io/openai-agents-python/handoffs/)
- [Codex Blog, Codex CLI Context Compaction: Architecture, Configuration, Managing Long Sessions](https://codex.danielvaughan.com/2026/03/31/codex-cli-context-compaction-architecture/) — POST /v1/responses/compact y el fallback local
- [Justin3go, Shedding Heavy Memories: Context Compaction in Codex, Claude Code, OpenCode](https://justin3go.com/en/posts/2026/04/09-context-compaction-in-codex-claude-code-and-opencode) — comparación de compactación de tres proveedores
- [JD Hodges, Claude Handoff Prompt: How to Keep Context Across Sessions (2026)](https://www.jdhodges.com/blog/ai-session-handoffs-keep-context-across-conversations/) — CLAUDE.md + HANDOVER.md, presupuesto de contexto del 50-75%
- [Mervin Praison, Managing Handoffs in Multi-Agent Coding Sessions: Fresh Context Without Losing Continuity](https://mer.vin/2026/04/managing-handoffs-in-multi-agent-coding-sessions-fresh-context-without-losing-continuity/) — planteamiento desde los sistemas distribuidos
- [Hermes Issue #20372 — traspaso automático a sesión fresca cuando la compresión se vuelve arriesgada](https://github.com/NousResearch/hermes-agent/issues/20372)
- [Hermes Issue #499 — Context Compaction Quality Overhaul](https://github.com/NousResearch/hermes-agent/issues/499) — prompts orientados al traspaso en Codex CLI
- [Microsoft Agent Framework, Compaction](https://learn.microsoft.com/en-us/agent-framework/agents/conversations/compaction)
- [OpenCode, Context Management and Compaction](https://deepwiki.com/sst/opencode/2.4-context-management-and-compaction)
- [LangChain, Context Engineering for Agents](https://www.langchain.com/blog/context-engineering-for-agents)
- Fase 14 · 34 — el archivo de estado que lee el generador
- Fase 14 · 38 — el veredicto de verificación al que apunta el paquete
- Fase 14 · 39 — el informe del revisor incluido en el paquete