# Cómo leer este manual

> Cada afirmación de este manual remite a una fuente jerarquizada, y cada petición, respuesta y frame de stream proviene de un kit de captura ejecutable.

Este manual explica el protocolo Agent2Agent, A2A, en su versión 1.0.1, a través de un sistema. Lo recorre un planner que da trabajo a tres agentes cuyo interior no puede ver.

## Para quién es este manual

Has construido un agente que llama a herramientas o a una API de modelo, y conoces HTTP y JSON. Ahora quieres darle trabajo a un agente que pertenece a otro equipo.

Al terminar la última parte, podrás:

- Leer una agent card y decir qué ofrece el agente, cómo alcanzarlo y qué requiere.
- Predecir en qué estado está una tarea en cualquier punto de una ejecución, y qué puede hacer un cliente después.
- Elegir entre una llamada bloqueante, polling, streaming y notificaciones push para un trabajo dado.
- Leer línea por línea cualquier petición, respuesta o frame de stream A2A, en cualquiera de los dos bindings JSON.
- Nombrar los errores que un cliente debe manejar y las reglas que un servidor puede romper sin darse cuenta.

[La lección de A2A](phases/13-tools-and-protocols/19-a2a-protocol) es anterior a la versión 1.0, así que donde difieran, sigue este manual.

## Cómo se hizo

El manual fija la tag `v1.0.1` del repositorio A2A, commit `3303592`. En peticiones y cards, esa edición es la versión de protocolo `1.0`. Peticiones, respuestas y Agent Cards no deberían llevar un número de versión de parche {{spec §3.6}}. Los hechos también se verificaron contra la rama main en el commit `679ab3a` del 2026-10-05. Allí v1.0.1 seguía siendo la última versión publicada.

Los hechos provienen de cinco fuentes, jerarquizadas por autoridad. Cuando dos discrepan, gana la de mayor rango y el texto lo dice.

| Rango | Fuente | Lo que el manual toma de ella | Clave de fuente |
|---|---|---|---|
| 1 | `specification/a2a.proto` en v1.0.1 | cada objeto, campo, valor de enum y método | `proto` y un nombre de mensaje o enum |
| 2 | `docs/specification.md` en v1.0.1 | cada regla de comportamiento, dicha con nuestras palabras | `spec` y un número de sección |
| 3 | las páginas de documentación del proyecto en v1.0.1 | el enfoque del proyecto, señalando cuándo una página está desactualizada | `docs` y un nombre de página |
| 4 | el SDK de referencia, a2a-python 1.2.2 | lo que hace una implementación de producción donde la especificación calla | `sdk` y un archivo de código fuente |
| 5 | el kit de captura en `capture/` | cada petición, respuesta y frame de stream que muestra el manual | el nombre del archivo de captura |

El proto, la especificación y las páginas de documentación están incluidos sin cambios [en el repositorio](manuals/a2a-101/research/sources).

La especificación se contradice a sí misma o con el proto sobre [el verbo HTTP de `SubscribeToTask`](#s-json-rpc) ([conflicto D1](#s-ref-sources)). También se contradice sobre [si un envío espera](#s-send-message) ([conflicto D2](#s-ref-sources)). También discrepa sobre [cuándo se cierra un stream](#s-input-required-and-auth-required) ([conflicto D3](#s-ref-sources)). Y difiere sobre [el nombre del campo de seguridad de la card](#s-security-schemes-and-in-task-authorization) ([conflicto D6](#s-ref-sources)). [La referencia de fuentes](#s-ref-sources) lista los cuarenta conflictos con la sección que discute cada uno.

## El kit de captura

El kit de captura ejecuta tres agentes remotos y un cliente que graba en tu máquina. Usa solo la biblioteca estándar de Python, sin red ni claves.

| Agente | Puerto | Qué hace | Qué muestran sus ejecuciones |
|---|---|---|---|
| `test-runner` | 41241 | ejecuta una suite de pruebas y transmite el log | streaming, artifacts en chunks, polling, cancel, notificaciones push, ambos bindings JSON |
| `code-reviewer` | 41242 | revisa un diff contra una rama base | respuestas directas de mensaje, `TASK_STATE_INPUT_REQUIRED`, content types rechazados, sin soporte de push |
| `deployer` | 41243 | despliega un build a staging tras la aprobación de un operador | autenticación bearer, `TASK_STATE_AUTH_REQUIRED` con aprobación fuera de A2A, rechazos, cards extendidas y firmadas |

[Un cliente](#s-a-client) recorre [el planner real](manuals/a2a-101/capture/planner.py).

Ids con semilla y un reloj fijo hacen que dos ejecuciones sean idénticas byte a byte. [El README del kit](manuals/a2a-101/capture/README.md) lista dónde difiere el kit del SDK de referencia.

## Convenciones

Cada sección registra sus fuentes en el código fuente del manual, donde la auditoría verifica cada cita y cada número. Las secciones no las muestran. La referencia de fuentes las lista.

Un listing copia líneas de un archivo de captura sin cambios, y un `…` marca un recorte que explica la nota.

Los nombres de campos y los valores de enum aparecen en su tipo de código tal cual viajan, como `messageId`. Las figuras acortan los ids de tarea y de contexto a 8 caracteres, así que `728ba084-97eb-422b-b94b-b0fe9153ce2c` aparece como `728ba084`.

Las figuras se animan en la web, donde un botón Replay reproduce los pasos de nuevo. La versión impresa y el movimiento reducido muestran el frame final.

## Una primera ejecución

El kit necesita Python 3 y cuatro puertos libres en `127.0.0.1`: del 41241 al 41243 para los agentes. El 41250 es para el receptor de webhook. Desde la raíz del repositorio, ejecútalo y verifícalo:

```bash
cd manuals/a2a-101
python3 capture/run.py
python3 capture/run.py --check
```

Abre primero `capture/out/02-message-reply.http`: una pregunta a `code-reviewer` y una respuesta directa, sin tarea. Luego abre `capture/out/05-streaming.http`, donde una petición a `test-runner` abre un stream de nueve líneas `data:`:

```listing
title: el inicio de un stream
source: capture/out/05-streaming.http
lang: http
note: El cuerpo de la petición y el resto del primer frame están recortados. Los frames 2 al 9 lo siguen en el archivo.
---
POST /a2a/jsonrpc HTTP/1.1
Host: localhost:41241
Content-Type: application/json
A2A-Version: 1.0
Accept: text/event-stream
…
HTTP/1.1 200 OK
Content-Type: text/event-stream

data: {"jsonrpc": "2.0", "id": 1, "result": {"task": {"id": "728ba084-97eb-422b-b94b-b0fe9153ce2c", … "state": "TASK_STATE_SUBMITTED", …
```

El primer frame es el `task` en sí, y [una tarea, petición a petición](#s-one-task-request-by-request) lee los nueve.

## Cómo se ordenan las partes

La parte 1 te da el protocolo completo. Las partes 2 a 6 toman cada una una capa, desde la AgentCard hasta seguridad y extensiones. La parte 7 construye un cliente y un servidor:

```parts
```

## El color en las figuras

Cada tono mantiene un significado en todas las figuras:

```palette
```

[La figura](#fig-reading-a-sequence) enseña siete de los ocho estilos de flecha. Deja fuera el plum sólido, porque A2A nunca lleva una llamada de modelo.

```figure
id: fig-reading-a-sequence
kind: sequence
title: cómo leer una figura de secuencia en este manual
claim: Cada uno de los siete estilos de flecha marca un tipo de intercambio, y la etiqueta de cada flecha es un nombre real de una ejecución.
caption: Lee cada fila numerada desde la cola de la flecha hasta su cabeza. La nota bajo una etiqueta da el estilo y su significado. Las filas provienen de 03-blocking-task.http, 05-streaming.http, 15-push.http, 19-planner.log y 11-errors.http. El almacén de tareas es el almacén propio del kit dentro de test-runner.
```

Sources: spec §3.6, §3.7 (research/sources/specification.md); proto TaskState (research/sources/a2a.proto); docs life-of-a-task (research/sources/docs.md); sdk src/a2a/server/tasks/task_manager.py; manual.json; research/sources/README.md; research/brief-spec.md §12.2; research/brief-docs.md; research/sources/specification-main.md (main at 679ab3a); capture/README.md, capture/run.py, capture/agents.py, capture/a2a_ref.py, capture/planner.py; capture/out/02-message-reply.http, 03-blocking-task.http, 05-streaming.http, 11-errors.http, 15-push.http, 19-planner.log