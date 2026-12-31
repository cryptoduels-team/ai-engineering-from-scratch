# El método del bench

> El bench corrió 99 tareas con checkers de estado en cinco modelos locales y dos de Claude, una ejecución por tarea, con intervalos de Wilson y filas a saltar.

## El kit

El bench kit es un conjunto de archivos Python en [la carpeta del bench](manuals/langchain-101/capture/lab/bench). Maneja solo modelos reales. Ningún modelo fake, servidor stub ni respuesta scriptada responde ninguna fila.

| Archivo | Qué hace |
|---|---|
| `kit/gen_tasks.py` | construye las 100 tareas desde datos fijos: un catálogo de 12 ítems, una tienda SQLite de 48 clientes y 240 órdenes, y 26 documentos inventados |
| `kit/oracle.py` | corre las llamadas a herramienta correctas para cada tarea y comprueba que cada tarea pasa, luego comprueba que un agente sin llamadas a herramienta falla todas las tareas |
| `kit/env.py` | las herramientas de cada familia, cada una envuelta para loguear sus argumentos, su resultado y su tiempo |
| `kit/harnesses.py` | los cuatro harnesses: el bucle plano, `create_agent`, el `StateGraph` hecho a mano y `create_deep_agent`, con un quinto para `FilesystemBackend` |
| `kit/checks.py` | los checkers, y las categorías de fallo |
| `kit/models.py` | los settings de modelo, el medidor de llamadas y el ledger de costos |
| `kit/run.py`, `kit/structured.py`, `kit/toolscale.py` | los tres runners: la suite de tareas, salida estructurada y conteo de herramientas |
| `summarize.py` | lee las filas raw y escribe `summary-mac.json`, del que vienen cada número y chart de las secciones del bench |

**Checker:** la función que decide una pasada desde lo que las herramientas cambiaron. Lee los lookups que corrieron y sus argumentos, el hash de la base de datos, los archivos de la tarea y el store de notas. Lee el texto final solo para una pregunta que tiene respuesta, y solo cuando el modelo no llamó `submit_answer`.

**Categoría de fallo:** se asigna la primera causa aplicable en este orden. Una excepción se clasifica como `loop_step_limit`, `parse_error` o `harness_error`. Una llamada escrita como texto corresponde a `malformed_output`. Si se llama a una herramienta desconocida o se omite una consulta obligatoria, corresponde `wrong_tool`.

Un lookup requerido que falló es `wrong_args`. Un rechazo es `gave_up`. Cualquier otra cosa es `wrong_final_state`.

## Tareas y muestreo

La suite tiene 100 tareas en cinco familias de 20. Cada tabla deja fuera `sql19`, así que la suite tiene 99. Esa tarea pide la categoría de producto con más productos, y dos categorías tienen 5 cada una. La respuesta esperada nombraba una de ellas.

**Subconjunto estratificado:** las 30 tareas numeradas 01, 04, 07, 10, 13 y 16 en cada familia. Los modelos que no corrieron la suite completa corrieron este subconjunto. `sql19` no está en él.

| Runner | Modelos | Tareas por celda |
|---|---|---|
| suite de tareas, bucle plano y deep agent | Qwen3 4B, Qwen3 8B, Claude Haiku 5.5 | 99 |
| suite de tareas, bucle plano y deep agent | Claude Sonnet 5.5, gpt-oss 20B, Qwen3 14B, Qwen3 30B-A3B | 30 |
| suite de tareas, `create_agent` y `StateGraph` | Qwen3 4B, Qwen3 8B | 30 |
| suite de tareas, `FilesystemBackend` | Qwen3 4B, Qwen3 8B, Claude Haiku 5.5 | 20 tareas de archivos |
| salida estructurada | Qwen3 4B, Qwen3 8B, Claude Haiku 5.5 | 39, y 10 para `ProviderStrategy` en Qwen3 4B |
| conteo de herramientas | Qwen3 4B y Claude Haiku 5.5 en 4 tamaños, Qwen3 8B en 2 | 10 tareas de cadena |

## Settings

Los modelos locales corrieron en el Mac con Ollama 0.31.1 en temperature 0, seed 42 y un context de 16,384 tokens. El límite de output fue 1,024 tokens, y 4,096 para gpt-oss 20B y Qwen3 30B-A3B. El thinking estaba apagado, excepto `low` en gpt-oss 20B y encendido para Qwen3 30B-A3B. Qwen3 4B es el build `4b-instruct-2507` en `Q4_K_M`.

Claude corrió a través de la API de Anthropic desde el Mac, con `langchain-anthropic` 1.7.10. La API rechazó una temperature para estos modelos, así que el kit no envió ninguna, y Claude usó su muestreo por defecto. El límite de output fue 1,024 tokens. Cada harness tenía un límite de 10 llamadas a modelo por turno de usuario, y 20 con el selector de herramientas.

Los paquetes fueron `langchain` 1.5.0, `langchain-core` 1.8.0, `langgraph` 1.2.22, `deepagents` 0.7.38 y `langchain-ollama` 1.1.0.

## Una ejecución greedy basta en Ollama

**Medimos** Qwen3 4B tres veces sobre el subconjunto de 30 tareas con cada uno de dos harnesses, en el Mac. Las tres ejecuciones dieron el mismo resultado, los mismos tokens y las mismas llamadas a herramienta en cada tarea. Con temperature 0 y una seed fija, Ollama se repite a sí mismo, así que una segunda ejecución greedy no agrega información.

**Medimos** el bucle plano en temperature 0.7 con seeds 1, 2 y 3 sobre las mismas 30 tareas. Pasó 24, 23 y 23, y 5 tareas cambiaron de resultado entre seeds. [La figura](#fig-r-11) muestra cada ejecución.

```figure
id: fig-r-11
kind: chart
title: tres runs greedy se repiten entre sí, tres runs muestreados no
claim: En temperature 0, tres runs de Qwen3 4B dieron resultados idénticos en las 30 tareas, y en temperature 0.7 cinco tareas cambiaron entre seeds.
caption: Cada columna es una tarea del subconjunto y cada fila un run. Un cuadrado lleno es una pasada, y un cuadrado rosa un fail. Las marcas ámbar son las tareas cuyo resultado cambió entre seeds. Desde capture/lab/bench/summary-mac.json.
```

Así que el resultado greedy es una muestra del modelo. Las tareas son fijas y cada una corrió una vez, así que el intervalo de una celda es un Wilson sobre esta suite. No mide la dispersión entre ejecuciones repetidos, y aplica solo a esta suite. Una seed o temperature distinta mueve tareas individuales, no la tasa: 23 greedy contra 23 a 24 muestreadas.

## Intervalos

Cada tasa en las secciones del bench viene con un intervalo de Wilson del 95%. Su ancho depende del conteo:

| Tareas | Mitad de pasadas | 80% de pasadas | Todas pasan |
|---|---|---|---|
| 10 | 0.24 a 0.76 | 0.49 a 0.94 | 0.72 a 1.00 |
| 30 | 0.33 a 0.67 | 0.63 a 0.90 | 0.89 a 1.00 |
| 39 | 0.34 a 0.64 | 0.64 a 0.89 | 0.91 a 1.00 |
| 99 | 0.40 a 0.59 | 0.71 a 0.87 | 0.96 a 1.00 |

Dos celdas sobre las mismas tareas están pareadas, así que el bench también cuenta las tareas donde coinciden. Ese conteo es más preciso que dos intervalos lado a lado.

## Tiempo

El kit cronometra cada llamada a modelo desde el callback de inicio hasta el callback de fin, y cada herramienta dentro de su wrapper. El tiempo de framework es el wall time menos esos dos. También sostiene el medidor de llamadas del kit, que es el mismo en cada harness.

El Mac estaba compartido con otro trabajo. Toma cada tiempo como una cota superior, y compara tiempos solo dentro de una tabla.

## Costo

El kit escribió una fila de ledger por cada llamada de Claude, con el usage de la API y el precio de lista del 2026-11-14. Detuvo las ejecuciones antes de una llamada cuando el ledger alcanzó su tope. Todo el bench usó 2,589 llamadas y $0.93. Las ejecuciones posteriores de abajo están contados aparte.

El ledger registró 0 tokens de cache-write en cada llamada, y priceó esos tokens al precio base de input. Si la API facturaba cache writes a 1.25 veces, nuestros dólares quedan bajos. La cota es 12.7% para una celda de bucle plano. Para una celda de deep agent es cerca de 6%: 4.6% en Haiku, 6.4% en Sonnet y 6.1% entre ambos. La proporción del deep agent sería entonces menor, nunca mayor.

## El segundo bench y las ejecuciones multi-agente

Dos ejecuciones posteriores reusan el kit y los datos de tareas del primer bench. Cambiaron solo el harness.

| Carpeta | Qué corrió | Archivos |
|---|---|---|
| `bench2/` | perfiles de harness A y B, la herramienta `eval` con y sin un prompt que la pide, y `RubricMiddleware` con un grader Qwen3 14B | `kit2/run2.py` corre, `kit2/summarize2.py` escribe `summary-bench2.json`, `kit2/docs_table.py` lee la tabla de las docs hacia `docs-eval-table.json` |
| `multiagent/` | cinco patrones en Haiku y Qwen3 14B, y el Claude Agent SDK contra un deep agent en Haiku | `kit/run_patterns.py` y `kit/run_sdk.py` corren, `kit/summarize_patterns.py` escribe `capture/lab/summary/multiagent-mac.json` |

Las filas locales de `bench2/` corrieron en un segundo servidor Ollama 0.31.1 que arrancamos para ellas, con un cache de modelo propio. Su primer arranque usó un cache key-value cuantizado y flash attention. Ocho filas de control vinieron de ese arranque, cuatro en Qwen3 4B y cuatro en Qwen3 8B. Reiniciamos el servidor con los defectos del primer bench y conservamos esas ocho filas en `bench2/runs/excluded/`. Después del reinicio, tres tareas de control dieron las mismas llamadas a herramienta y prompt tokens que el primer bench.

Las filas de perfil y eval de los modelos locales vienen todas después del reinicio. El summary lee las filas del bucle plano y del deep agent por defecto del primer bench. Las celdas de deep agent de Qwen3 14B y gpt-oss 20B unen 12 ejecuciones viejos y 27 ejecuciones nuevas con los mismos settings.

[La figura](#fig-r-11b) muestra cada celda del segundo bench con su intervalo.
```figure
id: fig-r-11b
kind: chart
title: la tasa de pasadas y su intervalo para cada celda del segundo bench
claim: Las celdas de 99 tareas dan intervalos de 18 a 19 puntos, y las celdas de 30 tareas dan intervalos de hasta 34 puntos.
caption: Cada fila es una celda. El punto es la tasa de pasadas y el whisker es el intervalo de Wilson del 95%. Los conteos rosas marcan celdas de menos de 30 tareas. Desde capture/lab/bench2/summary-bench2.json.
```

Haiku en `bench2/` corrió 370 llamadas por $0.0695, y las filas están en `bench2/runs/cost-ledger.jsonl`. Los runs multi-agente de Haiku son 1,518 filas de ledger por $0.150, en `multiagent/runs/cost-ledger.jsonl`.

También arrancamos los evals de `deepagents` en Qwen3 4B.
Los detuvimos tras 14 pruebas, 9 pasaron y 5 fallaron, y no escribió ningún reporte, así que el manual no usa eso.

La ejecución nudged de Qwen3 8B falló en su arranque. La ejecución multi-agente de gpt-oss 20B nunca arrancó una tarea. Las celdas de Qwen3 14B de ambas ejecuciones comparten el Mac con otros trabajos. Sus tiempos son cotas superiores, y cada celda sostiene una ejecución por tarea.

## Filas que no uses

| Filas | Por qué |
|---|---|
| `sql19` en cada runner | la respuesta esperada es una de dos categorías empatadas |
| `runs/excluded/anthropic-smoke-attempt1-400.jsonl` | el primer smoke run de Claude, que envió una temperature y recibió errores 400 |
| `runs/excluded/main-30b-a3b-think-off-leaks.jsonl` | Qwen3 30B-A3B con thinking apagado, que escribió su reasoning en la respuesta y golpeó el límite de output |
| `runs/excluded/main-files-before-sandbox-fix.jsonl` | tareas de archivos de antes de un fix a cómo el kit resolvía el path de la carpeta de la tarea |
| `bench2/runs/excluded/kvq8-profiles.jsonl`, `bench2/runs/excluded/kvq8-rubric.jsonl` | filas de control del primer arranque del segundo servidor, que no repitieron el primer bench |
| `bench2/runs/smoke.jsonl`, `bench2/runs/verify.jsonl` | runs de smoke y comprobación que el summary no lee |
| `runs/excluded/structured-dev.jsonl`, `runs/excluded/toolscale-dev.jsonl` | filas de las ejecuciones que probaron los runners |
| las filas de salida estructurada de Claude | válidas, pero el runner no agregó prompt cache, así que sus dólares son precio de lista |
| pasada estricta como medida de calidad | cuenta el uso de `submit_answer`, y los modelos pequeños a menudo escribían la respuesta en texto |

El archivo principal conserva cada otra fila. `summarize.py` deja fuera `sql19` cuando lee las filas, y `summarize.py --check` reconstruye el summary y lo compara.

Sources: capture/lab/bench/summary-mac.json, capture/lab/bench2/summary-bench2.json, capture/lab/bench2/kit2, capture/lab/bench2/runs, capture/lab/bench2/logs, capture/lab/summary/multiagent-mac.json, capture/lab/multiagent, capture/lab/bench/summarize.py, capture/lab/bench/summary-with-sql19.md, capture/lab/bench/runs/main.jsonl, capture/lab/bench/runs/sampling.jsonl, capture/lab/bench/runs/structured.jsonl, capture/lab/bench/runs/toolscale.jsonl, capture/lab/bench/runs/models.jsonl, capture/lab/bench/runs/cost-ledger.jsonl, capture/lab/bench/runs/excluded, capture/lab/bench/data/tasks.jsonl, capture/lab/bench/data/subset30.txt, capture/lab/bench/data/anthropic-prices.json, capture/lab/bench/data/shop.db, capture/lab/bench/kit.