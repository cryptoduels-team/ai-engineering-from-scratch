# OpenAI Agents SDK: traspasos, medidas de protección y trazas

> OpenAI Agents SDK es el framework multiagente ligero construido sobre la Responses API. Cinco primitivas: Agent, Handoff, Salvaguarda, Session, Tracing. Los handoffs son herramientas llamadas `transfer_to_<agent>`. Las salvaguardas se disparan ante la entrada o la salida. Tracing está activado por defecto.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 01 (Bucle de agente), Fase 14 · 06 (Uso de herramientas)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Nombrar las cinco primitivas del OpenAI Agents SDK.
- Explicar los handoffs: por qué se modelan como herramientas, qué forma de nombre ve el modelo y cómo se transfiere el contexto.
- Distinguir las salvaguardas de entrada, de salida y de herramienta; explicar el modo `run_in_parallel` frente al modo blocking.
- Implementar un runtime en stdlib con handoffs + salvaguardas + tracing estilo spans.

## El problema

Los agentes que no saben delegar de forma limpia acaban amontonando todo en un único prompt. Los agentes sin salvaguardas dejan pasar PII, salidas que violan políticas o entran en bucles infinitos. El SDK de OpenAI codifica las tres primitivas que hacen manejable el trabajo multiagente.

## El concepto

### Cinco primitivas

1. **Agent.** LLM + instrucciones + herramientas + handoffs.
2. **Handoff.** Delegación a otro agente. Se representa al modelo como una herramienta llamada `transfer_to_<agent_name>`.
3. **Salvaguarda.** Validación sobre la entrada (solo el primer agente), la salida (solo el último agente) o la invocación de herramientas (por cada function tool).
4. **Session.** Historial de conversación automático entre turnos.
5. **Tracing.** Spans integrados para generaciones del LLM, llamadas a herramientas, handoffs y salvaguardas.

### Handoffs como herramientas

El modelo ve `transfer_to_billing_agent` en su lista de herramientas. Llamarla le indica al runtime que:

1. Copie el contexto de la conversación (o lo colapse mediante `nest_handoff_history` beta).
2. Inicialice el agente de destino con sus instrucciones.
3. Continúe la ejecución con el agente de destino.

Este es el patrón supervisor (Lección 13 / Lección 28) hecho producto.

### Salvaguardas

Tres variantes:

- **Salvaguardas de entrada.** Se ejecutan sobre la entrada del primer agente. Rechazan peticiones inseguras o fuera de alcance antes de cualquier llamada al LLM.
- **Salvaguardas de salida.** Se ejecutan sobre la salida del último agente. Detectan fugas de PII, violaciones de políticas y respuestas malformadas.
- **Salvaguardas de herramientas.** Se ejecutan por cada function tool. Validan argumentos, comprueban permisos y auditan la ejecución.

Modo:

- **Parallel** (por defecto). El LLM de la salvaguarda se ejecuta en paralelo al LLM principal. Menor latencia de cola. Si se dispara, el trabajo del LLM principal se descarta (desperdicio de tokens).
- **Blocking** (`run_in_parallel=False`). El LLM de la salvaguarda se ejecuta primero. Si se dispara, no se desperdician tokens en la llamada principal.

Los tripwires lanzan `InputGuardrailTripwireTriggered` / `OutputGuardrailTripwireTriggered`.

### Tracing

Activado por defecto. Cada generación del LLM, llamada a herramientas, handoff y salvaguarda emite un span. `OPENAI_AGENTS_DISABLE_TRACING=1` lo desactiva. `add_trace_processor(processor)` envía los spans a tu propio backend además de a los de OpenAI.

### Sessions

`Session` almacena el historial de conversación en un backend (SQLite, Redis, personalizado). `Runner.run(agent, input, session=session)` lo carga y lo añade automáticamente.

### Dónde falla este patrón

- **Handoff drift.** El agente A delega al agente B, que delega de vuelta al agente A. Añade un contador de saltos.
- **Omisión de las salvaguardas.** Las salvaguardas de herramientas solo se activan en herramientas definidas como funciones; las herramientas integradas (lector de archivos, consulta de páginas web) necesitan una política aparte.
- **Over-tracing.** Contenido sensible en los spans. Combínalo con las reglas de captura de contenido de OTel GenAI (Lección 23) — almacena externamente, referencia por ID.

```figure
ae-agent-handoff
```

## Constrúyelo

`code/main.py` implementa la forma del SDK en stdlib:

- `Agent`, `FunctionTool`, `Handoff` (como function tool con semántica de transferencia).
- `Runner` con salvaguardas de entrada/salida/herramienta, despacho de handoffs y contador de saltos.
- Un emisor de spans sencillo para mostrar la forma de la traza.
- Un agente de triaje que delega a facturación o soporte según la consulta del usuario; una salvaguarda se dispara con una de las entradas.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra dos handoffs exitosos, un disparo de un input salvaguarda y un árbol de spans que refleja lo que emite el SDK real.

## Cuándo usarlo

- **OpenAI Agents SDK** para productos centrados en OpenAI.
- **Claude Agent SDK** (Lección 17) para productos centrados en Claude.
- **LangGraph** (Lección 13) cuando quieras estado explícito y reanudación duradera.
- **Custom** cuando necesites control exacto (voz, multi-proveedor, despliegues federados).

## Ponlo en producción

`outputs/skill-agents-sdk-scaffold.md` genera el esqueleto de una app del Agents SDK con un agente de triaje, handoffs, salvaguardas de entrada/salida/herramienta, almacén de sesiones y un procesador de trazas.

## Ejercicios

1. Añade un contador de saltos de handoff: rechaza tras N transferencias. Traza el comportamiento.
2. Implementa `nest_handoff_history` como opción — colapsa los mensajes previos en un resumen antes de transferir.
3. Escribe un output salvaguarda en modo blocking. Compara la latencia en prompts que lo dispararían frente a los que pasan.
4. Conecta `add_trace_processor` a un logger JSON. ¿Qué forma emite por span?
5. Lee la documentación del SDK. Porta tu juguete en stdlib a `openai-agents-python`. ¿Qué modelaste mal?

## Términos clave

| Término | Lo que dice la gente | Qué significa realmente |
|------|----------------|------------------------|
| Agent | "LLM + instrucciones" | Tipo Agent del SDK; posee herramientas y handoffs |
| Handoff | "Transferencia" | Herramienta que el modelo llama para delegar en otro agente |
| Salvaguarda | "Comprobación de política" | Validación sobre entrada / salida / invocación de herramientas |
| Tripwire | "Se activa la salvaguarda" | Excepción lanzada cuando una salvaguarda rechaza |
| Session | "Almacén de historial" | Memoria de conversación persistida entre ejecuciones |
| Tracing | "Spans" | Observabilidad integrada sobre LLM + herramientas + handoffs + salvaguardas |
| Blocking salvaguarda | "Comprobación secuencial" | La salvaguarda se ejecuta primero; no se desperdician tokens si se dispara |
| Parallel salvaguarda | "Comprobación concurrente" | La salvaguarda se ejecuta en paralelo; menor latencia, desperdicia tokens si se dispara |

## Lecturas adicionales

- [Documentación del OpenAI Agents SDK](https://openai.github.io/openai-agents-python/) — primitivas, handoffs, salvaguardas, tracing
- [Panorama del Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview) — la contraparte del lado de Claude
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — cuándo recurrir realmente a los handoffs
- [Convenciones semánticas GenAI de OpenTelemetry](https://opentelemetry.io/docs/specs/semconv/gen-ai/) — el estándar al que se mapean los spans del Agents SDK