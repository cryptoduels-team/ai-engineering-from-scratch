# Deep Agents: cuándo ayuda la harness

> Un deep agent empató con el bucle plano en Claude a 1.16 a 1.24 veces los dólares y perdió en modelos locales pequeños por su filesystem por defecto.

Lees que un deep agent planea, guarda archivos y arranca subagentes, y construyes uno con `deepagents` 0.7.38. En Claude pasa cada tarea que pasa tu bucle plano. En Qwen3 4B falla 18 de 20 tareas de archivos, y en algunas te dice que cambió el archivo. El archivo en disco nunca cambió.

Al terminar esta sección puedes decir qué agrega `create_deep_agent` a `create_agent` en 0.7.38, y cuándo ayuda. También puedes elegir un backend para sus herramientas de archivos, y presupuestar sus tokens con y sin prompt cache.

## La posición

- **Usa Deep Agents con un modelo frontier y un prompt cache.** En Claude pasó 99 de 99 y 30 de 30 tareas, igual que un bucle plano, por 1.16 y 1.24 veces los dólares.
- **Mantén el deep agent por defecto lejos de los modelos locales pequeños.** Qwen3 4B pasó 55 de 99 como deep agent y 70 de 99 con un bucle plano. Qwen3 8B pasó 58 y 74.
- **Pasa un `FilesystemBackend` cuando el trabajo está en archivos reales.** El backend por defecto guarda los archivos en el estado del agente. Con un `FilesystemBackend` en la carpeta de la tarea, Qwen3 4B pasó de 2 a 16 de 20 tareas de archivos.
- **Ocultar las herramientas de archivos integradas ayuda a un modelo pequeño en archivos y lo lastima en otras partes.** Un perfil llevó a Qwen3 4B de 2 a 14 de 20 tareas de archivos, y su total se quedó en 55 de 99.
- **Prueba la herramienta eval antes de confiar en ella.** Claude Haiku 5.5 pasó 39 de 39 con ella y nunca la llamó hasta que el prompt lo pidió, y tres modelos locales tampoco.
- **Presupuesta 3.6 a 4.3 veces los prompt tokens.** En un proveedor cacheado eso cuesta poco. En un modelo local cuesta tiempo: 22.6 s por tarea contra 9.1 s en Qwen3 4B.

## Lo que construye create_deep_agent

**Deep agent:** un agente construido por `create_deep_agent` desde el paquete `deepagents`. Es un grafo de `create_agent` con un stack fijo de middleware alrededor del tuyo.

`create_deep_agent` toma los mismos argumentos core que `create_agent`: un modelo, herramientas, un system prompt, middleware, un checkpointer y un store. Agrega `subagents`, `skills`, `memory`, `permissions`, `backend` e `interrupt_on` {{code libs/deepagents/deepagents/graph.py}}. Devuelve el grafo compilado de `create_agent`.

El grupo core viene primero, en este orden: `FilesystemMiddleware`, `SubAgentMiddleware` con un subagente general-purpose, `_ParentNotifierMiddleware`, summarization y `PatchToolCallsMiddleware`. Tu middleware propio viene justo después de ese grupo.

Luego viene una cola: el middleware del perfil de modelo, skills, prompt caching, memory y human review. `UnsupportedContentMiddleware` y `ModelRefusalMiddleware` vienen al final {{code libs/deepagents/deepagents/graph.py:921-994}}. El middleware de prompt caching para Anthropic se agrega en todos los casos, y no hace nada para otros proveedores {{code libs/deepagents/deepagents/graph.py:968}}. Un middleware tuyo con el nombre de uno integrado lo reemplaza en su lugar {{code libs/deepagents/deepagents/graph.py:223-262}}. Dos de ellos agregan nodos del grafo, como muestra la ejecución del kit en Qwen3 4B:

```listing
title: los nodos de un deep agent
source: capture/out/41-deep-agent.txt
lang: json
---
[
  "__start__",
  "model",
  "tools",
  "_ParentNotifierMiddleware.after_agent",
  "PatchToolCallsMiddleware.before_agent",
  "__end__"
]
```

Los nodos model y tools son el bucle de [la sección 1.3](#s-one-create-agent-run). El resto del stack corre dentro de esos dos nodos, como hooks alrededor de la llamada al modelo y las llamadas a herramientas.

[La figura](#fig-7-4e) dibuja el grafo compilado desde su texto Mermaid. `model` también tiene una arista condicional de vuelta a sí mismo. `create_agent` agrega esa arista cuando cualquier middleware tiene un hook `wrap_model_call`, y el stack de deep agent tiene varios {{code libs/langchain_v1/langchain/agents/factory.py:1772-1776}}. `get_graph(xray=True)` da los mismos seis nodos, porque el subagente corre dentro de la herramienta `task` y no es un nodo de este grafo.

```figure
id: fig-7-4e
kind: structure
title: el grafo de un deep agent
claim: Un deep agent agrega dos nodos de hook alrededor del bucle habitual, y su nodo de herramientas lista add, execute, y ocho herramientas integradas.
caption: Lee desde __start__ arriba. Las cajas azules son nodos de hook. El bucle pequeño en model es su arista condicional de vuelta a sí mismo. De capture/out/53-draw-deep-agent.txt.
```

## Las herramientas de un deep agent en 0.7.38

El kit llamó `create_deep_agent` con Qwen3 4B en Ollama, la herramienta `add`, y el system prompt `You keep notes.`. El modelo recibió nueve herramientas en cada llamada del agente principal:

```listing
title: las herramientas ligadas en la primera llamada a modelo
source: capture/out/41-deep-agent.txt
lang: json
note: La primera de seis llamadas. La quinta llamada es el subagente, que tiene las mismas herramientas sin task.
---
    "call": 1,
    "tools": [
      "ls",
      "read_file",
      "write_file",
      "edit_file",
      "delete",
      "glob",
      "grep",
      "task",
      "add"
    ],
    "first message": "system: You keep notes.",
    "message count": 2
```

[La figura](#fig-7-4b) muestra de dónde viene cada herramienta y cada parte del estado.

```figure
id: fig-7-4b
kind: structure
title: las herramientas y el estado que agrega create_deep_agent
claim: En 0.7.38 un deep agent recibe siete herramientas de archivos y una herramienta task, un canal files en el estado, y dos nodos de middleware, sin todo list.
caption: Lee desde la llamada arriba hacia abajo hasta las herramientas, el estado y el subagente. Las cajas verdes son herramientas, la caja teal es el estado, y la flecha es una llamada task. De capture/out/41-deep-agent.txt.
```

**Virtual filesystem:** el canal `files` en el estado de un deep agent. Con el backend por defecto, `StateBackend`, las herramientas de archivos leen y escriben este canal y nunca tocan el disco {{code libs/deepagents/deepagents/graph.py:684}}.

El modelo llamó `add`, escribió `/notes.md` con `write_file`, lo listó con `ls`, y le pidió al subagente general-purpose a través de `task`. Escribió solo la suma, `5`, en el archivo. El archivo terminó en el estado del thread, con su contenido y dos fechas:

```listing
title: archivos en el estado final
source: capture/out/41-deep-agent.txt
lang: json
---
{
  "/notes.md": {
    "content": "5",
    "encoding": "utf-8",
    "created_at": "<time>",
    "modified_at": "<time>"
  }
}
```

Un checkpointer guarda este canal con el resto del estado, así que los archivos de un thread sobreviven un reinicio cuando el thread lo sobrevive. [La sección 6.7](#s-subgraphs-and-multi-agent-patterns) sigue la llamada `task` y el subagente.

Dos fuentes discrepan con esta lista de herramientas. El docstring de `create_deep_agent` nombra `execute` entre las herramientas por defecto y no nombra `delete` {{code libs/deepagents/deepagents/graph.py}}. `execute` aparece solo con un backend que puede correr comandos, y el backend por defecto no puede. El registro lo guarda como el conflicto D8. La página de overview de las docs dice que Deep Agents agrega planificación {{docs oss/python/deepagents/overview}}, lo cual es el conflicto D109. El código en el pin gana: no hay todo list, y hay una herramienta `delete`.

## Modelo pequeño, modelo frontier

**Medimos** el deep agent contra un bucle plano en la suite de 99 tareas de [la sección 1.2](#s-do-you-need-langchain), en el Mac. Qwen3 4B y Qwen3 8B corrieron en Ollama con temperature 0, y los modelos de Claude corrieron por la API. El deep agent recibió las herramientas de cada tarea, nuestro system prompt y el backend por defecto. [La figura](#fig-1-2) muestra cada tarea.

| Modelo | Tareas | Bucle plano | Deep agent | Mismo resultado |
|---|---|---|---|---|
| Claude Haiku 5.5 | 99 | 99 | 99 | 99 |
| Claude Sonnet 5.5 | 30 | 30 | 30 | 30 |
| gpt-oss 20B | 30 | 28 | 24 | 26 |
| Qwen3 14B | 30 | 26 | 24 | 24 |
| Qwen3 8B | 99 | 74 | 58 | 73 |
| Qwen3 4B | 99 | 70 | 55 | 42 |

En Claude la harness no cambió nada que esta suite pueda ver. Ambas harnesses pasan cada tarea, así que un efecto pequeño no aparecería. En los modelos locales el deep agent perdió 2 a 16 tareas.

La pérdida vive en dos familias. En las tareas de archivos la causa es el backend por defecto, como muestra la próxima parte.

En las tareas de retrieval, el deep agent en Qwen3 4B respondió 6 de 20 preguntas sin llamada a herramienta. Dijo que no tenía acceso a los datos. En las otras 59 tareas el deep agent pasó más seguido que el bucle plano. Pasó 46 contra 39 en Qwen3 4B, y 47 contra 44 en Qwen3 8B. La harness no hace que un modelo pequeño sea peor en todo.

## El backend por defecto guarda archivos en el estado

Una tarea de archivos le da al agente cinco herramientas que actúan sobre una carpeta de tarea, y el checker lee esa carpeta. Un deep agent también tiene sus siete herramientas de archivos propias. Con el backend por defecto, esas siete trabajan sobre el canal `files`, que arranca vacío. Así que un modelo que elige `ls` no ve archivos:

```listing
title: un deep agent que miró en su propio filesystem vacío
source: capture/lab/bench/runs/main.jsonl
lang: json
note: Una fila de Qwen3 4B, cortada a las llamadas a herramienta, la respuesta y la carpeta después del run. La tarea le pide cambiar el puerto en config.ini.
---
{"run_id": "cd6b9ad2", "tag": "main", "ts": "2026-11-14T19:31:56", "task_id": "files03", "family": "files", "harness": "deep_agent", "model": "qwen3:4b-instruct-2507-q4_K_M", …"tool_seq": ["glob", "ls"], "final_text": "I see that there are no files in the current directory at all. This means there is no config.ini file to modify. …"final_state": {"config.ini": "[server]\nhost=0.0.0.0\nport=8080\nworkers=4\n"}}
```

Un modelo que escribe con las herramientas integradas cambia el estado y reporta success. Qwen3 14B quitó una línea con `edit_file` y `write_file`, dijo que sí, y dejó el archivo en disco como estaba:

```listing
title: un deep agent que editó el estado y no el disco
source: capture/lab/bench/runs/main.jsonl
lang: json
note: Una fila de Qwen3 14B, cortada a las llamadas a herramienta, la respuesta y la carpeta después del run.
---
{"run_id": "3fc1e4ca", "tag": "main", "ts": "2026-11-15T02:13:58", "task_id": "files16", …"tool_seq": ["edit_file", "ls", "write_file"], "final_text": "The line `DEBUG=true` has been removed from `settings.env`, and the file has been updated.", …"final_state": {"settings.env": "HOST=localhost\nDEBUG=true\nPORT=5000\n"}}
```

**FilesystemBackend:** un backend que mapea las herramientas de archivos de un deep agent a una carpeta en disco. Con `virtual_mode=True`, el defecto, las paths se leen bajo `root_dir`, y una path que lo sale es rechazada {{code libs/deepagents/deepagents/backends/filesystem.py:130-168}}. Limita paths y no aísla procesos.

**Medimos** las 20 tareas de archivos una segunda vez con `FilesystemBackend(root_dir=<task folder>, virtual_mode=True)`, en el Mac, para los mismos tres modelos. [La figura](#fig-7-4c) muestra cada ejecución y qué herramientas de archivos usó.

```figure
id: fig-7-4c
kind: chart
title: las 20 tareas de archivos, bucle plano, deep agent y deep agent en el disco
claim: En Qwen3 4B el deep agent por defecto usó sus propias herramientas de archivos en 18 de 20 runs y falló 17, y FilesystemBackend restauró el puntaje.
caption: Cada cuadrado es una tarea, azul o violeta para un pase y rosa para un fallo. Un punto verde marca un run que escribió con una herramienta de archivos de Deep Agents, y un punto gris uno que solo leyó. La columna de la derecha cuenta los runs que usaron una. De capture/lab/bench/summary-mac.json.
```

| Modelo | Bucle plano | Deep agent, por defecto | Deep agent, `FilesystemBackend` |
|---|---|---|---|
| Claude Haiku 5.5 | 20 de 20 | 20 de 20 | 19 de 20 |
| Qwen3 8B | 17 de 20 | 5 de 20 | 9 de 20 |
| Qwen3 4B | 16 de 20 | 2 de 20 | 16 de 20 |

Claude Haiku 5.5 usó una herramienta de archivos integrada en 6 de 20 ejecuciones por defecto, solo `glob`, y luego usó las herramientas de tarea. Qwen3 4B usó una en 18 de 20 y falló 17 de esas. Con el backend en el disco usó una en 18 de nuevo, y 15 de esas escribieron un archivo con ella. Doce de esas 15 pasaron. Qwen3 8B ganó menos, de 5 a 9, y sus otras 11 ejecuciones dejaron una carpeta incorrecta.

Así que el backend por defecto lastima a un modelo que prefiere las herramientas integradas. Dale a un deep agent herramientas de archivos que todas actúen sobre la carpeta real, y pasa `FilesystemBackend` sobre esa carpeta. No probamos un deep agent con solo las herramientas integradas en ese backend.

## Un perfil de harness que oculta las herramientas de archivos

**Harness profile:** un ajuste de `deepagents` que cambia cómo `create_deep_agent` trata a un proveedor. Un perfil puede listar `excluded_tools` y agregar texto al system prompt con `system_prompt_suffix`. Lo registras con `register_harness_profile`.

El kit corrió dos perfiles para el proveedor `ollama`. El perfil A excluyó las ocho herramientas de archivos del listado anterior: `ls`, `read_file`, `write_file`, `edit_file`, `glob`, `grep`, `delete` y `execute`. El perfil B hizo lo mismo y agregó una frase al prompt. 

La frase dice tres cosas. Las herramientas de tarea son el único camino para llegar a los datos. El workspace integrado está vacío. El agente no debe delegar. 

Ambos perfiles dejaron `task` en su lugar. En una tarea chain, la primera llamada a modelo listó 7 herramientas: `task`, las cinco herramientas de tarea y `submit_answer`.

**Medimos** el perfil B en las 99 tareas, y el perfil A en el subconjunto de 30 tareas, para Qwen3 4B y Qwen3 8B. El Mac fue un Apple M1 Max con 64 GiB. Ollama 0.31.1 corrió con temperature 0 y seed 42, con una ejecución por tarea. Antes de las ejecuciones, tres tareas dieron las mismas llamadas a herramienta y prompt tokens que el primer bench en el mismo servidor.

| Tareas pasadas | 4B plano | 4B deep | 4B deep, B | 8B plano | 8B deep | 8B deep, B |
|---|---|---|---|---|---|---|
| chain, 20 | 9 | 17 | 6 | 15 | 17 | 12 |
| sql, 19 | 15 | 11 | 10 | 10 | 11 | 8 |
| retrieval, 20 | 15 | 7 | 11 | 13 | 6 | 10 |
| files, 20 | 16 | 2 | 14 | 17 | 5 | 15 |
| multiturn, 20 | 15 | 18 | 14 | 19 | 19 | 18 |
| all, 99 | 70 | 55 | 55 | 74 | 58 | 63 |

El perfil B hizo lo que se hizo. Files subió de 2 a 14 de 20 en Qwen3 4B y de 5 a 15 en Qwen3 8B. El total no siguió en 4B. Las tareas chain cayeron de 17 a 6, y 30 ejecuciones escribieron una llamada a herramienta como texto, contra 12 del deep agent por defecto. En Qwen3 8B el total subió de 58 a 63, lo que sigue 11 por debajo del bucle plano.

El prompt también se encogió. Qwen3 4B leyó 608,010 prompt tokens en total, contra 1,591,270 del deep agent por defecto y 365,915 del bucle plano. Qwen3 8B leyó 467,536, 1,311,726 y 353,608.

En 30 tareas, el perfil A pasó 19 de 30 en Qwen3 4B y 16 en Qwen3 8B, y el B pasó 18 y 17. El bucle plano pasó 23 y 18 en las mismas tareas. Una celda de 30 tareas es ancha, así que trata una brecha de 1 o 2 tareas como ruido. Las ejecuciones del perfil compartieron el Mac con otros jobs, así que no damos tiempos para ellos.

## La herramienta eval y programmatic tool calling

**Programmatic tool calling:** el modelo escribe un programa pequeño que llama varias herramientas, en lugar de una llamada a herramienta por step. En `langchain-quickjs` 0.3.12, `CodeInterpreterMiddleware(ptc=tools)` agrega una herramienta `eval`. La herramienta corre JavaScript en un sandbox QuickJS y pone las herramientas listadas en un objeto `tools`.

**Medimos** cuatro brazos en las 39 tareas chain y sql, donde una tarea necesita varios lookups y algo de aritmética. Los brazos fueron un bucle plano, el deep agent por defecto, el deep agent con `CodeInterpreterMiddleware(ptc=<the task tools>)`, y el mismo con una frase más. Esa frase le pide al modelo escribir un programa `eval` para cualquier tarea con más de un lookup o con aritmética. Claude Haiku 5.5 corrió los cuatro brazos por la API desde el Mac.

Qwen3 8B, Qwen3 14B y gpt-oss 20B corrieron los tres primeros en Ollama, una ejecución por tarea. Las filas planas de Qwen3 14B y gpt-oss 20B cubren solo las 12 tareas chain y sql del subconjunto de 30 tareas. La ejecución con la frase de Qwen3 8B falló al inicio, porque el servidor respondió 404 por el modelo, así que no tiene filas. [La figura](#fig-7-4f) muestra cada brazo.

```figure
id: fig-7-4f
kind: chart
title: conteos de pases con y sin la herramienta eval, cuatro modelos en 39 tareas
claim: La herramienta eval no subió el conteo de pases en ninguno de cuatro modelos, y subió los prompt tokens por un factor de 1.8 a 2.6.
caption: Cada barra es la proporción de tareas pasadas, y el texto da el conteo. Las llamadas y los prompt tokens son totales sobre la celda, y los segundos son la mediana de tarea en un Mac ocupado. De capture/lab/bench2/summary-bench2.json.
```

Claude Haiku 5.5 superó 39 de 39 casos en las cuatro variantes. Con el prompt sencillo llamó a `eval` en 0 de 39 ejecuciones. La herramienta adicional solo aumentó el número de tokens del esquema. El prompt consumió 1.71 millones de tokens frente a los 0.93 millones de la configuración predeterminada de Deep Agents.

Con la frase en el prompt llamó `eval` en 12 de 39 ejecuciones, 42 veces en total. Esas 12 ejecuciones fueron tareas chain, y los 12 pasaron. Tres llamadas `eval` fallaron con un `SyntaxError`. [La figura](#fig-7-4g) compara los dos brazos.

```figure
id: fig-7-4g
kind: chart
title: Claude Haiku 5.5 con la herramienta eval, con y sin un prompt que la pide
claim: Con un prompt que pide eval, Haiku la usó en 12 de 39 runs, y la celda costó $0.038 contra $0.028 por el mismo conteo de pases.
caption: Cada cuadrado es una tarea. Un cuadrado oscuro es un run que llamó eval. Las barras pareadas dan los totales de los dos brazos, escalados a la más grande. De capture/lab/bench2/summary-bench2.json.
```

El programa no ahorró llamadas. En esas 12 tareas chain las ejecuciones con la frase hicieron 67 llamadas a modelo, y las ejecuciones con el prompt plano hicieron 53. Sobre las 39 tareas los totales fueron 187 y 173 llamadas. El bucle plano costó $0.021 y el deep agent por defecto $0.022 en las mismas 39 tareas.

Ningún modelo local llamó `eval` en ninguno de sus 117 ejecuciones. Qwen3 8B y gpt-oss 20B usaron el `glob`, `ls` o `grep` integrado en algunos runs en su lugar. Los pases fueron 23 de 39 en Qwen3 8B, 29 en Qwen3 14B y 35 en gpt-oss 20B. Eso es 5, 2 y 2 menos que el deep agent por defecto. Las celdas sostienen 39 tareas, así que esas brechas están dentro del ruido.

Los prompt tokens fueron 2.6, 2.2 y 2.3 veces los del deep agent por defecto. La tarea mediana tomó 142.5 s en Qwen3 8B, contra 14.5 s para el deep agent por defecto. Ese tiempo viene de un Mac compartido con carga alta, así que trátalo como una cota superior.

## Tokens, y lo que un cache hace con ellos

Un deep agent envía los schemas de sus propias herramientas en cada llamada a modelo. Nuestra ejecución anterior midió ese costo en llamadas individuales.

**Medimos** los prompt tokens de tres harnesses en el Mac, Apple M1 Max, 10 cores, 64 GiB. El modelo fue Qwen3 8B en Ollama con temperature 0 y seed 42. Cada tarea corrió tres veces por harness, 27 ejecuciones en total. Las tres harnesses fueron un bucle plano en el cliente `ollama`, `create_agent`, y `create_deep_agent`. [La figura](#fig-7-4) muestra cada llamada a modelo.

```figure
id: fig-7-4
kind: chart
title: prompt tokens de cada llamada a modelo, tres harnesses
claim: create_agent envió los mismos prompt tokens que un bucle plano en cada llamada, y Deep Agents agregó 2,075 a 2,251 tokens a cada llamada.
caption: Cada punto es una llamada a modelo en el Mac con Qwen3 8B, y los tres runs de cada celda se solapan. El número sobre una celda es el total de prompt de un run. De capture/lab/summary/tokens-mac.json.
```

| Tarea | Llamadas a modelo | Bucle plano | `create_agent` | `create_deep_agent` | Deep sobre plano |
|---|---|---|---|---|---|
| una respuesta de una palabra | 1 | 28 | 28 | 2,279 | 81.4 veces |
| dos llamadas a herramienta aritméticas | 2 | 480 | 480 | 4,818 | 10.0 veces |
| escribe un archivo, y luego léelo | 3 | 773 | 773 | 7,013 | 9.1 veces |

En la suite de tareas, la razón sobre todas las tareas fue 3.6 a 4.3 veces en siete modelos, como muestra [la figura](#fig-1-2b). El deep agent hizo el mismo número mediano de llamadas a modelo. En Claude Haiku 5.5 envió unos 3,570 prompt tokens más por llamada, y en Qwen3 8B unos 2,160.

En un modelo local, cada uno de esos tokens se lee de nuevo en cada llamada. La tarea mediana de Qwen3 4B tomó 22.6 s como deep agent y 9.1 s con el bucle plano. En Qwen3 8B tomó 11.6 s y 10.1 s.

En Claude, el cache los lee a una décima del precio. **Medimos** las lecturas de cache que la API reportó por cada llamada. Sobre todas las llamadas de cada celda, 96% de los prompt tokens del deep agent vinieron del cache en Haiku, y 94% en Sonnet. Para el bucle plano, que marca solo su system prompt, fue 67% en ambos. [La figura](#fig-7-4d) muestra los dólares de cada tarea.

```figure
id: fig-7-4d
kind: chart
title: dólares por tarea, bucle plano y deep agent, con y sin el cache
claim: A precio de lista un deep agent costó tres veces el bucle plano en Claude, y con prompt caching 1.16 veces en Haiku y 1.24 en Sonnet.
caption: Cada punto es una tarea en escala log, y la marca negra es la mediana. El precio de lista son los tokens al precio base, y lo facturado usa las lecturas de cache que la API reportó. Los totales están a la derecha. De capture/lab/bench/summary-mac.json.
```

El deep agent en Claude Haiku 5.5 costó $0.052 por 99 tareas, contra $0.045 para el bucle plano. En Claude Sonnet 5.5 costó $0.327 por 30 tareas, contra $0.263. A precio de lista sin cache, las mismas tareas costarían 3.10 y 3.14 veces el bucle plano.

## Lo que cambió en 0.7

El changelog lista los cambios de `deepagents` 0.7.0 {{docs oss/python/releases/changelog}}:

- **La todo list es opt-in.** `create_deep_agent` ya no agrega `TodoListMiddleware`. Para recuperar `write_todos`, el canal `todos` y el prompt de planificación, pasa `middleware=[TodoListMiddleware()]`, importado de `langchain.agents.middleware`.
- **El prompt base está vacío.** El prompt base escrito a mano se fue, y `BASE_AGENT_PROMPT` está deprecado hasta su remoción en 0.9.0 {{code libs/deepagents/deepagents/graph.py}}. Un perfil de harness para un modelo conocido aún puede agregar un bloque corto.
- **La herramienta `delete`.** Quita un archivo o un directorio. `write_file` ahora sobrescribe un archivo existente en lugar de fallar.
- **Texto de salida nuevo.** Un `ls` o `glob` vacío devuelve `No files found` en lugar de `[]`, y `read_file` no tiene canal de números de línea. El código que parsea la salida de herramientas debe cambiar.
- **Fábricas de backend removidas.** Pasa una instancia de backend, y dale a `StoreBackend` un `namespace` explícito.

`model=None` aún se acepta y aún significa Claude Sonnet 4.6 a través de `langchain-anthropic`, pero está deprecado desde 0.5.3 {{code libs/deepagents/deepagents/graph.py}}. Pasa siempre un modelo.

Un modelo sin perfil de harness, como un modelo en Ollama, recibe un prompt base vacío. Cuando no pasas system prompt, `deepagents` 0.7.38 aún envía un `SystemMessage` con contenido vacío. Nuestras ejecuciones en Qwen3 8B lo muestran como dos mensajes y cero caracteres de sistema en la primera llamada:

```listing
title: la primera llamada de un deep agent en Qwen3 8B
source: capture/lab/T09-tokens-mac/05-analysis.txt
lang: text
note: La línea de resumen de la tarea trivial y su única llamada.
---
('trivial', 'deep_agent') n 3 ok 3 calls [1, 1, 1] in_total [2279] out_total [2] secs median 46.07
    call: in 2279 out 2 msgs 2 sys_chars 0 tools 8 schema_chars 10527 -> []
```

El mensaje vacío no cuesta tokens. En Qwen3, la petición con él y la petición sin él contaron ambas 17 prompt tokens.

## El recorte de prompt de 0.6 a 0.7

El changelog dice que los input tokens de un turno de agente por defecto bajan 65%, de 5,395 a 1,895 {{docs oss/python/releases/changelog}}. También dice que las descripciones de herramientas solas bajan 43%, de 4,005 a 2,302. Ninguna de las dos cifras indica qué tokenizador se usó.

**Medimos** la primera petición de un `create_deep_agent()` por defecto para el mensaje `hi` en el Mac. Usó el perfil de Claude por defecto, en `deepagents` 0.6.12 y en 0.7.38. No se llamó ningún modelo. Contamos los tokens de la solicitud con dos tokenizadores de tiktoken. También la enviamos a Qwen3 8B en Ollama tres veces, para contarla allí. El tokenizador de Claude no está disponible sin conexión, así que nuestros conteos no pueden coincidir exactamente con el changelog.

| Conteo | 0.6.12 | 0.7.38 | Caída |
|---|---|---|---|
| system prompt y schemas de herramientas, `o200k_base` | 5,899 | 2,500 | 57.6% |
| system prompt y schemas de herramientas, `cl100k_base` | 5,903 | 2,488 | 57.9% |
| la petición entera, Qwen3 | 5,814 | 2,543 | 56.3% |
| solo descripciones de herramientas, `o200k_base` | 3,099 | 1,126 | 63.7% |
| descripciones de herramientas y parámetros, `o200k_base` | 3,417 | 1,711 | 49.9% |

La dirección del reclamo se sostiene, y el tamaño no: medimos una caída de 56 a 58%, no 65%. El 43% para descripciones no coincide con ninguno de nuestros dos conteos de descripciones. La mayor parte del recorte viene de tres lugares. El system prompt cayó de 1,813 a 275 tokens. `write_todos` salió del conjunto por defecto con sus 824 tokens de descripción. La descripción de `task` cayó de 1,448 a 280 tokens.

## Cuándo ayuda la harness

| Tu situación | ¿Deep Agents? | El número detrás |
|---|---|---|
| Claude con prompt caching, tareas que usan archivos, subagentes o una todo list | sí | el mismo resultado en 129 de 129 tareas, 1.16 a 1.24 veces los dólares |
| Claude, preguntas cortas con tus propias herramientas | sin ganancia, costo pequeño | el mismo resultado, unos 3,570 prompt tokens más por llamada |
| Un modelo local de 8B o menos | no | 55 y 58 de 99 contra 70 y 74, y 2.5 veces el tiempo en Qwen3 4B |
| Un modelo local de 14B a 20B | solo después de una prueba en tus tareas | 2 y 4 menos de 30 que el bucle plano |
| Trabajo en archivos reales | sí, con `FilesystemBackend` en la carpeta | 2 a 16 de 20 en Qwen3 4B |
| Un modelo local de 8B o menos, y quieres un deep agent de todos modos | oculta las herramientas de archivos con un perfil, y prueba | 14 de 20 tareas de archivos en Qwen3 4B, 63 de 99 en Qwen3 8B contra 74 para el bucle plano |
| Quieres que el modelo llame herramientas desde código | pruébalo en tus tareas primero | 39 de 39 en Haiku con y sin eval, y ninguna llamada eval de tres modelos locales |
| Un proveedor sin prompt cache | presupuesta los tokens | 3.10 a 3.14 veces los dólares a precio de lista |

```takeaways
- Pasa un modelo a create_deep_agent, porque model=None significa Claude y está deprecado.
- Usa un deep agent en un modelo frontier con prompt caching, donde empató con el bucle plano.
- Usa un bucle plano o create_agent en modelos locales de 8B o menos.
- Pasa FilesystemBackend con root_dir fijado a la carpeta siempre que el trabajo esté en archivos reales.
- Agrega TodoListMiddleware tú mismo cuando tu agente necesite una todo list.
- Pasa un perfil que excluya las herramientas de archivos solo después de probar tu propia mezcla de tareas.
- Agrega CodeInterpreterMiddleware solo cuando una prueba muestre que tu modelo llama eval y pasa más.
- Presupuesta 3.6 a 4.3 veces los prompt tokens, y el tiempo por tarea en un modelo local.
- Actualiza los parsers de la salida de ls, glob y read_file cuando pases a 0.7.
```

Sources: capture/s_integrations.py, capture/out/41-deep-agent.txt, capture/out/53-draw-deep-agent.txt, capture/s_draw.py; libs/langchain_v1/langchain/agents/factory.py at langchain==1.5.0; capture/lab/bench/summary-mac.json, capture/lab/bench/summarize.py, capture/lab/bench/runs/main.jsonl, capture/lab/bench/runs/cost-ledger.jsonl, capture/lab/bench2/summary-bench2.json, capture/lab/bench2/kit2/run2.py, capture/lab/bench2/kit2/summarize2.py, capture/lab/bench2/runs/profiles.jsonl, capture/lab/bench2/runs/ptc.jsonl, capture/lab/bench2/runs/verify.jsonl, capture/lab/bench2/runs/cost-ledger.jsonl, capture/lab/bench2/logs/q-ptc.log, capture/lab/bench/kit/harnesses.py, capture/lab/bench/kit/env.py, capture/lab/bench/kit/checks.py, capture/lab/bench/data/tasks.jsonl, capture/lab/bench/data/anthropic-prices.json; capture/lab/summary/tokens-mac.json, capture/lab/T09-tokens-mac/04-agent-runs.jsonl, capture/lab/T09-tokens-mac/04-agent-runs.log, capture/lab/T09-tokens-mac/05-analysis.txt, capture/lab/T09-tokens-mac/01-baseprompt-0.7.38.jsonl, capture/lab/T09-tokens-mac/02-baseprompt-0.6.12.jsonl, capture/lab/T09-tokens-mac/03-qwen3-token-counts.jsonl, capture/lab/T09-tokens-mac/00-venv-da06-freeze.txt; libs/deepagents/deepagents/graph.py, libs/deepagents/deepagents/backends/filesystem.py, libs/deepagents/deepagents/middleware/_prompt_caching.py, and libs/deepagents/deepagents/middleware/filesystem.py at deepagents==0.7.38; docs.langchain.com at docs commit 04d4d4a (oss/python/releases/changelog, oss/python/deepagents/overview).