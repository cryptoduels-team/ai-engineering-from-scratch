# Ciclos de retroalimentación durante la ejecución

> Los agentes que no ven la salida real de los comandos adivinan. Un runner de feedback captura stdout, stderr, el código de salida y los tiempos en un registro estructurado que el siguiente turno puede leer. Así el agente reacciona a los hechos en lugar de a su propia predicción de los hechos.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 32 (Workbench mínimo), Fase 14 · 35 (Script de inicialización)
**Tiempo:** ~50 minutos

## Objetivos de aprendizaje

- Distinguir el feedback en tiempo de ejecución de la telemetría de observabilidad.
- Construir un runner de feedback que envuelva comandos de shell y persista registros estructurados.
- Truncar las salidas grandes de forma determinista para que el bucle se mantenga dentro del presupuesto de tokens.
- Negarse a avanzar el bucle cuando falta el feedback.

## El problema

El agente dice «ejecutando las pruebas ahora». El siguiente mensaje dice «todas las pruebas pasan». La realidad es que no se ejecutó ninguna prueba. El agente imaginó la salida, o ejecutó el comando y nunca leyó el resultado, o leyó el resultado y truncó en silencio la línea del fallo.

Un runner de feedback elimina ese vacío. Cada comando pasa por el runner. Cada registro lleva el comando, el stdout y el stderr capturados, el código de salida, la duración en tiempo de reloj y una nota del agente de una línea. El agente lee el registro en el siguiente turno. La puerta de verificación lee los registros al final de la tarea.

## El concepto

```mermaid
flowchart LR
  Agent[Bucle del agente] --> Runner[run_with_feedback.py]
  Runner --> Shell[Subproceso]
  Shell --> Capture[stdout / stderr / código de salida / duración]
  Capture --> Record[feedback_record.jsonl]
  Record --> Agent
  Record --> Gate[Control de verificación]
```

### Qué contiene un registro de feedback

| Campo | Por qué importa |
|-------|----------------|
| `command` | argv exacto, sin sorpresas de expansión de shell |
| `stdout_tail` | Últimas N líneas, truncamiento determinista |
| `stderr_tail` | Últimas N líneas, separadas del stdout |
| `exit_code` | La señal inequívoca de éxito |
| `duration_ms` | Hace visibles las sondas lentas y los procesos descontrolados |
| `started_at` | Marca de tiempo para la repetición |
| `agent_note` | Una línea que el agente escribe sobre lo que esperaba |

### El truncamiento es determinista

Un log de 50 MB destruye el bucle. El runner trunca cabeza y cola con un marcador `...truncated N lines...`, de forma determinista, de modo que la misma salida produce siempre el mismo registro. Sin muestreo; las partes que el agente necesita ver (el error final, el resumen final) viven en la cola.

### Feedback frente a telemetría

La telemetría (Fase 14 · 23, convenciones de OTel GenAI) es para operadores humanos que revisan ejecuciones a lo largo del tiempo. El feedback es para el siguiente turno de esta ejecución. Comparten campos, pero viven en archivos distintos con retenciones distintas.

### Negarse a avanzar sin feedback

Si el runner falla antes de capturar la salida, el registro lleva `exit_code: null` y `error: <reason>`. El bucle del agente debe negarse a declarar éxito ante una salida `null`. Sin salida, sin progreso.

```figure
wb-feedback-loop
```

## Constrúyelo

`code/main.py` implementa:

- `run_with_feedback(command, agent_note)` que envuelve `subprocess.run`, captura stdout/stderr/código de salida/duración, trunca de forma determinista y añade a `feedback_record.jsonl`.
- Un loader pequeño que transmite el JSONL a una lista de Python.
- Una demo que ejecuta tres comandos (éxito, fallo, lento) e imprime el último registro de cada comando.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: tres registros de feedback añadidos a `feedback_record.jsonl`, con el último de cada comando impreso en línea. Consulta el final del archivo entre reejecuciones para ver cómo se acumula el bucle.

## Patrones de producción en el mundo real

Tres patrones endurecen el runner lo suficiente como para ponerlo en producción.

**Redactar al escribir, no al leer.** Cualquier registro que toque stdout o stderr puede filtrar secretos. El runner incluye un paso de redacción antes de añadir al JSONL: elimina las líneas que coincidan con `^Bearer `, `password=`, `api[_-]?key=`, `AKIA[0-9A-Z]{16}` (AWS), `xox[baprs]-` (Slack). La redacción en el momento de la lectura es una trampa (foot-gun); el archivo en disco es lo que alcanza un atacante. Audita los patrones de redacción trimestralmente frente a los formatos de secretos observados en el runtime de producción.

**Política de rotación, no un único archivo.** Limita `feedback_record.jsonl` a 1 MB por archivo; al desbordarse, rota a `.1`, `.2` y descarta `.5`. El bucle del agente solo lee el archivo actual, así que el coste en runtime queda acotado. El almacenamiento de artefactos de CI recibe el conjunto completo rotado. Sin rotación, el archivo se convierte en el cuello de botella en cada llamada al loader.

**Id de comando padre para las cadenas de reintentos.** Cada registro lleva `command_id`; los reintentos llevan `parent_command_id` que apunta al intento anterior. La lista de «intentos fallidos» del revisor (Fase 14 · 40) y la auditoría de la puerta de verificación siguen ambas la cadena. Sin este enlace, los reintentos parecen éxitos independientes y la auditoría oculta el historial de fallos.

## Úsalo

Patrones de producción:

- **Herramienta Bash de Claude Code.** La herramienta ya captura stdout, stderr, el código de salida y la duración. El runner de esta lección es el equivalente agnóstico del framework para cualquier producto de agentes.
- **Nodos de LangGraph.** Envuelve cualquier nodo de shell con el runner para que el registro persista fuera del estado del grafo.
- **Logs de CI.** Canaliza el JSONL hacia tu almacén de artefactos de CI; los revisores pueden reproducir cualquier comando sin reejecutar la sesión.

El runner es un envoltorio ligero que sobrevive a cualquier migración de framework porque es el dueño de la estructura del registro.

## Llévalo a producción

`outputs/skill-feedback-runner.md` genera un `run_with_feedback.py` específico del proyecto con el presupuesto de truncamiento adecuado, un escritor JSONL conectado al workbench y un loader que el agente lee en cada turno.

## Ejercicios

1. Añade un campo `cwd` por registro para que un mismo comando ejecutado desde directorios distintos sea distinguible.
2. Añade un paso `redaction` que elimine las líneas que coincidan con `^Bearer ` o `password=`. Pruébalo con un registro de prueba (fixture).
3. Limita el tamaño total de `feedback_record.jsonl` a 1 MB rotando a los archivos `.1`, `.2`. Defiende la política de rotación.
4. Añade un `parent_command_id` para que las cadenas de reintentos sean visibles: qué comando produjo la entrada que consumió el siguiente comando.
5. Canaliza el JSONL hacia una pequeña TUI que resalte la última salida con código distinto de cero. Enumera ocho características clave que la TUI debe mostrar para resultar útil en una revisión.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|----------------|------------------------|
| Registro de feedback | «Log de ejecución» | Entrada JSONL estructurada con comando, salida, código de salida y duración |
| Truncamiento de cola | «Recorta el log» | Captura determinista de cabeza y cola para que los registros quepan en el presupuesto de tokens |
| Rechazo ante null | «Bloquea si faltan datos» | El bucle no debe avanzar cuando `exit_code` es null |
| Nota del agente | «Etiqueta de expectativa» | La predicción de una línea que el agente escribe antes de leer el resultado |
| Separación de la telemetría | «Dos archivos de log» | Feedback para el siguiente turno, telemetría para el operador |

## Lecturas adicionales

- [Convenciones semánticas de OpenTelemetry GenAI](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
- [Anthropic, harnesses efectivos para agentes de larga duración](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [Guardrails AI x MLflow — seguridad determinista, PII, validadores de calidad](https://guardrailsai.com/blog/guardrails-mlflow) — patrones de redacción como pruebas de regresión
- [Aport.io, Los mejores guardrails para agentes de IA en 2026: comparación de la autorización previa a la acción](https://aport.io/blog/best-ai-agent-guardrails-2026-pre-action-authorization-compared/) — captura antes y después de la herramienta
- [Andrii Furmanets, Agentes de IA en 2026: arquitectura práctica para herramientas, memoria, evals y guardrails](https://andriifurmanets.com/blogs/ai-agents-2026-practical-architecture-tools-memory-evals-guardrails) — superficies de observabilidad
- Fase 14 · 23 — convenciones de OTel GenAI para el lado de la telemetría
- Fase 14 · 24 — plataformas de observabilidad de agentes (Langfuse, Phoenix, Opik)
- Fase 14 · 33 — la regla que exige feedback antes de declarar terminada la tarea
- Fase 14 · 38 — la puerta de verificación que lee el JSONL