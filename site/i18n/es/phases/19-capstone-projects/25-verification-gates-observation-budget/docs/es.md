# Lección final 25: Compuertas de verificación y el presupuesto de observación

> Un harness de agente sin una capa de verificación es un deseo con gabardina. Esta lección construye la cadena determinista de compuertas que decide si una llamada a una herramienta puede dispararse, cuánto de su salida puede ver el agente y cuándo el bucle debe detenerse porque el agente ya leyó demasiado. La cadena es una función de compuertas pequeñas con nombre, más un libro de observaciones que registra cada token que se le ha mostrado al modelo.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 19 · 20-24 (Track A1: bucle de agente, registro de herramientas, almacén de mensajes, constructor de prompts, enrutador de modelos), Fase 14 · 33 (instrucciones como restricciones), Fase 14 · 36 (contratos de alcance), Fase 14 · 38 (compuertas de verificación)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Construir un protocolo `VerificationGate` con un método `evaluate(call)` determinista.
- Componer las compuertas de presupuesto, recencia, lista blanca y regex en una cadena con semántica de cortocircuito.
- Registrar cada observación mediante un `ObservationLedger` indexado por herramienta y turno.
- Rechazar una llamada a una herramienta cuando se excedería el presupuesto de observación acumulado.
- Producir un registro estructurado `GateDecision` que la observabilidad aguas abajo pueda ingerir.

## El problema

Cuando un harness de agente deja que el modelo llame a las herramientas libremente, aparecen tres clases de errores dentro de la primera hora de uso real.

La primera es la observación sin límite. Un grep sobre un repositorio de 200K líneas vuelca medio millón de tokens de salida en el turno siguiente. El modelo ve una coincidencia por kilobyte y el resto del contexto se desperdicia. La factura de tokens es grande y el agente queda peor, no mejor, en la tarea.

La segunda es la recencia obsoleta. Una tarea de larga duración acumula cincuenta llamadas a herramientas. El modelo relee el primer read_file del turno tres como si fuera estado actual. Las ediciones hechas en el turno cuarenta y siete nunca aparecen porque el constructor de prompts serializó primero las observaciones más antiguas.

La tercera es la escalada de privilegios. Una tarea de investigación empieza llamando a `web_search` y termina, de algún modo, ejecutando `shell` porque el modelo inventó un nombre de herramienta y el harness adoptó por defecto un modo permisivo. Cuando por fin alguien lee la traza, ya hay un archivo basura en /tmp y un curl corrió contra una API privada.

Una compuerta de verificación es el componente del harness que dice que no. No es un modelo. No es un juez. Es una función determinista de `(call, history, ledger)` que devuelve ALLOW o DENY con un motivo. El motivo queda registrado. Se le informa al modelo. El bucle continúa o aborta.

## El concepto

```mermaid
flowchart LR
  Call[tool_call] --> Chain[Cadena de compuertas]
  Chain -->|ALLOW| Dispatch[despachar herramienta]
  Chain -->|DENY| Reason[motivo]
  Reason --> Store[agregar al almacén de mensajes]
  Reason --> Refusal[incrementar refusal_count]
  Reason --> Loop[el bucle continúa<br/>o se aborta en el umbral]
```

Una compuerta es cualquier cosa con un método `evaluate(call, ctx) -> GateDecision`. La cadena es una lista ordenada. La evaluación cortocircuita en la primera denegación. El orden importa: las compuertas estructurales baratas se ejecutan antes de las compuertas caras de conteo de tokens.

Esta lección incluye cuatro compuertas:

- `WhitelistGate`. Los nombres de herramientas permitidos son un conjunto explícito. Todo lo que esté fuera se deniega. Es la compuerta más barata y se ejecuta primero.
- `RegexGate`. Los argumentos de la herramienta se comparan contra una regex. Útil para rechazar llamadas de shell con `rm -rf` en ellas, o llamadas HTTP a IPs internas. Pura respecto al payload de la llamada.
- `RecencyGate`. El modelo solo ve las observaciones de los últimos N turnos. Las observaciones más antiguas se enmascaran. La compuerta rechaza una llamada a una herramienta cuyo resultado extendería una ventana de observación que ya caducó.
- `BudgetGate`. Los tokens acumulados que el modelo ha leído a lo largo de la sesión tienen un techo. Cuando el libro dice que el techo se alcanzó, se deniega cualquier llamada adicional a una herramienta.

El libro de observaciones es la contabilidad. Cada llamada exitosa a una herramienta escribe una fila: nombre de la herramienta, turno, tokens emitidos, acumulado. El libro responde dos preguntas: cuánto ha visto el modelo en total, y cuánto ha visto de la herramienta X. La compuerta de presupuesto lee la primera. Una compuerta de presupuesto por herramienta, que escribirás como ejercicio, lee la segunda.

```figure
cg-gate-chain
```

## Arquitectura

```mermaid
flowchart TD
  Harness[AgentHarness<br/>lessons 20-24] --> Chain[GateChain<br/>WhitelistGate / RegexGate<br/>RecencyGate / BudgetGate]
  Chain -->|ALLOW| Dispatch[tool_dispatch]
  Dispatch --> Result[Resultado de la herramienta]
  Result -->|escritura| Ledger[ObservationLedger<br/>recuento acumulado<br/>por herramienta]
  Ledger -->|registro| Store[MessageStore]
```

El harness le pregunta a la cadena. La cadena asiente o rechaza. Si asiente, la herramienta se ejecuta, el libro suma su fila y el resultado se anexa al almacén de mensajes. Si rechaza, al modelo se le entrega el rechazo como mensaje de sistema y el bucle decide si reintentar o abortar.

## Qué construirás

La implementación es un único `main.py` más las pruebas.

1. Las dataclasses `Observation` y `ToolCall` definen las estructuras de intercambio.
2. `ObservationLedger` registra filas `(turn, tool, tokens)` y responde `cumulative()` y `per_tool(name)`.
3. `GateDecision` contiene `(allow, reason, gate_name)`.
4. `VerificationGate` es el protocolo. Cada compuerta implementa `evaluate(call, ctx)`.
5. `GateChain` envuelve una lista ordenada. Llama a cada compuerta, devuelve la primera denegación, o devuelve permitir si todas las compuertas pasan.
6. La demo ejecuta un pequeño bucle de agente sintético. Tres turnos. El tercer turno dispara la compuerta de presupuesto y el bucle informa un rechazo limpio con un conteo de rechazos distinto de cero.

El contador de tokens es intencionalmente una heurística `len(text) // 4` simplona. Lo importante de esta lección es la fontanería de las compuertas, no el tokenizador. En producción, incorpora un tokenizador real.

## Por qué importa el orden de la cadena

Una denegación es más barata que una autorización. `WhitelistGate` se ejecuta en una búsqueda hash $O(1)$. `RegexGate` se ejecuta en $O(\text{pattern} \cdot \text{argv})$. `RecencyGate` lee una pequeña porción del almacén de mensajes. `BudgetGate` lee todo el libro. Se ordenan por costo ascendente para que una llamada denegada cortocircuite antes de realizar el trabajo costoso.

También se ordenan por radio de impacto. La lista blanca es la afirmación más fuerte: esta herramienta no está en el contrato. La compuerta de regex sigue: este argumento no está en el contrato. La recencia viene después: al harness todavía le importa, pero la llamada es estructuralmente legal. El presupuesto va al final porque, por definición, solo se dispara cuando todo lo demás ya pasó.

## Cómo encaja esto con el resto de Track A

Las lecciones anteriores te dieron el bucle, el registro de herramientas, el almacén de mensajes, el constructor de prompts y el enrutador de modelos. Esta lección añade la capa entre el modelo y las herramientas. La lección 26 entrega el sandbox al que el dispatcher pasa la llamada a la herramienta una vez que la cadena de compuertas dice ALLOW. La lección 27 entrega el harness de evaluación que registra los conteos de rechazo como señal de calidad. La lección 28 cablea las decisiones de las compuertas en spans de OpenTelemetry. La lección 29 une todo en un agente de código operativo.

## Ejecución

```bash
cd phases/19-capstone-projects/25-verification-gates-observation-budget
python3 code/main.py
npx tsx code/main.ts
python3 -m pytest code/tests/ -v
```

La demo imprime una traza turno por turno, incluida la decisión de cada compuerta, y termina con código de salida cero. Las pruebas cubren el libro, cada compuerta en aislamiento, el cortocircuito de la cadena y el bucle sintético de extremo a extremo.