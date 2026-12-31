---
id: what-a-feedback-record-carries
title: What one feedback record carries
card: agents
kind: concept
level: 1
roles: [agentic-ai-engineer, ai-developer-relations-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [feedback-record, exit-code, truncation, redaction, telemetry]
minutes: 5
lessons: [phases/14-agent-engineering/37-runtime-feedback-loops]
manuals: []
practice: []
cheatsheet: [agent-workbench-ops]
related: [agents/tests-passed-but-nothing-ran]
updated: 2026-11-03
---

Envolves cada comando de shell que corre un agent para que el turno siguiente pueda leer qué pasó. ¿Qué entra en el registro, qué campo te dice si el comando funcionó, y qué haces cuando ese campo está vacío?

## Respuesta corta

El registro lleva el comando exacto como argv, la cola de stdout y la cola de stderr como campos separados, el exit code, la duración, la hora de inicio, y una nota de una línea de lo que el agent esperaba. El exit code es la señal de éxito, porque el texto puede decir cualquier cosa y el código no. Si el runner falla antes de capturar un exit, el registro lleva un exit nulo y una razón de error, y el bucle no debe avanzar sobre él.

## Respuesta completa

### Los campos

| Campo | Por qué está ahí |
|---|---|
| `command` | El argv exacto, para que no haya sorpresa de expansión de shell |
| `stdout_tail` | Las últimas líneas de salida, truncadas siempre de la misma manera |
| `stderr_tail` | Las últimas líneas de errores, mantenidas aparte de stdout |
| `exit_code` | La única señal de éxito sin ambigüedad |
| `duration_ms` | Muestra sondas lentas y procesos descontrolados |
| `started_at` | Un timestamp para reproducción |
| `agent_note` | Lo que el agent esperaba antes de leer el resultado |

### Truncación que no pierde el error

Un log enorme destruye el bucle. El runner mantiene una cantidad fija de líneas de cabeza y de cola, e inserta un marcador que dice cuántas líneas removió. El mismo output siempre da el mismo registro. Nada se muestrea, porque el error final y el resumen final viven en la cola.

### Redacta al escribir

Un registro de stdout puede llevar un secreto. El runner quita bearer tokens, asignaciones de password, API keys y formatos de clave conocidos antes de agregar la línea. Redactar al leer es un error, porque el archivo en disco es lo que alcanza un atacante.

### Feedback no es telemetría

La telemetría es para operadores que revisan corridas a través del tiempo. El feedback es para el turno siguiente de esta corrida. Comparten campos y viven en archivos distintos con retención distinta.

## Preguntas de seguimiento

- **Nivel 1:** ¿Por qué mantener stderr separado de stdout? Esperado: el resumen de la falla a menudo aterriza en un flujo y el progreso en el otro, y una cola mezclada puede enterrar el resumen.
- **Nivel 2:** Un comando hace timeout. ¿Qué dice el registro? Esperado: un exit code nulo, un campo de error con el tiempo de espera, y el output parcial que se haya capturado, y el bucle se niega a avanzar.
- **Nivel 2:** ¿Para qué serve la nota del agent? Esperado: registra la predicción antes del resultado, para que un revisor pueda ver cuándo el agent esperaba éxito y obtuvo una falla.
- **Nivel 3:** Un reintento tiene éxito. ¿Cómo ve la auditoría la primera falla? Esperado: cada registro tiene un command id, y el reintento lleva el parent command id, así que la cadena es visible y el reintento no parece un éxito independiente.

## Respuestas equivocadas

- "Parsea el output buscando la palabra error para detectar la falla." El texto de output varía por herramienta y lenguaje, y el exit code es la señal que da todo comando.
- "Guarda todo el output, porque la truncación puede esconder algo." Un registro enorme empuja al bucle fuera de su presupuesto de tokens, y la cola determinista mantiene las líneas que importan.
- "Redacta cuando un humano abre el log." El archivo en disco ya es la fuga, así que la redacción tiene que ocurrir antes del append.

## Enseñado en

La [lección de runtime feedback](../../../phases/14-agent-engineering/37-runtime-feedback-loops/) construye el runner que escribe este registro.