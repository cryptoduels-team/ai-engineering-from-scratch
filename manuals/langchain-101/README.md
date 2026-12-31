# LangChain 101

El stack de Python de LangChain, desde la decisión de usarlo o no hasta un agente que transmite en flujo, se detiene por una aprobación, sobrevive a una caída y deja una traza. Termina con un servicio que ejecuta el agente en producción. Cubre langchain 1.5.0, langchain-core 1.8.0, langgraph 1.2.22 y deepagents 0.7.38. Cada decisión tiene una respuesta grabada. La documentación te dice qué hace cada clase y cada parámetro. Este manual te dice qué pasó cuando lo ejecutamos, lo rompimos y lo medimos. La edición web está en [aiengineeringfromscratch.com/manual-langchain-101.html](https://aiengineeringfromscratch.com/manual-langchain-101.html), y cada release del curso adjunta el PDF como `aiefs-manual-langchain-101.pdf`.

## Qué contiene

- 60 secciones en 9 partes, y luego once secciones de referencia. Cada parte abre con una postura que nuestras ejecuciones respaldan. La parte 1 es la decisión: las afirmaciones junto a nuestras ejecuciones, una comparación de harnesses sobre una suite de 99 tareas con verificadores de estado, y una ejecución de agente. La parte 2 entra en el runtime con trazas de ejecuciones reales. La parte 3 cubre la instalación, los modelos, los mensajes y las herramientas. La parte 4 cubre `create_agent`, la salida estructurada por proveedor, muchas herramientas, el middleware, los reintentos y las barreras de seguridad. La parte 5 cubre el flujo, los checkpointers, la durabilidad, los almacenes y los hilos largos. La parte 6 cubre el flujo de control de LangGraph. La parte 7 cubre la recuperación, MCP, Deep Agents y LangSmith. La parte 8 cubre Agent Server, Agent Chat UI, costo, seguridad (con las reglas de archivos y los namespaces de almacén de Deep Agents), actualizaciones, errores y un simulacro de fallos. La parte 9 construye un servicio FastAPI con Postgres, aprobaciones, spans, fallos, evals y varios workers. Ejecuta ese servicio sobre Qwen3 4B, Qwen3 14B y Claude Haiku 5.5. Cinco agentes resueltos están en las partes que les corresponden.
- Cada número medido nombra su máquina y el número de ejecuciones. Las páginas que esta edición todavía no mide lo dicen, y la sección 8.8 enumera las ejecuciones que vienen en la próxima edición.
- 94 figuras y una lámina de portada, dibujadas con el kit de figuras. Los gráficos leen los archivos de resumen.
- 287 listados. Cada uno se corta de una captura sin conexión o del código en el tag fijado, y la auditoría lo comprueba línea por línea.
- La sección 1.1 pone cada afirmación destacada del sitio del proyecto junto al resultado que medimos.
- La parte de referencia guarda los parámetros de `create_agent`, los hooks y clases del middleware, los modos de stream, la API de checkpointer y de store, las variables de entorno, las cadenas de error, un glosario, el registro de 32 puntos en que las fuentes discrepan, y el método del bench de la suite de tareas.

## Archivos

| Ruta | Contiene |
|---|---|
| `manual.json` | el manifiesto: el pin, las partes, la paleta, las fuentes, la lámina de portada |
| `front.md`, `sections/` | el texto, un archivo por sección |
| `figures/src/` | las fuentes de las figuras, convertidas en `figures/*.svg` |
| `capture/run.py`, `capture/s_*.py` | el kit de captura: no usa claves ni un modelo de chat falso, llama a Qwen3 4B en un Ollama local donde un escenario necesita un modelo, y escribe en `capture/out/` los archivos de los que salen los listados |
| `capture/lab/` | 51 carpetas de experimentos: de `T01-overhead-mac` a `T20-mcp-edges-mac`, `TRC-tracing-mac` y `T21-langsmith-account-mac`, las ejecuciones con modelo real otra vez en las carpetas que terminan en `-x86`, `-x86-real` y `-mac-real`, las trazas del runtime en `internals/`, el bench de la suite de tareas en `bench/`, el segundo bench en `bench2/`, las ejecuciones multiagente en `multiagent/`, `last-two-mac/`, el servicio de producción de la parte 9 en `prodapp-mac/` y las ejecuciones grabadas de los cinco demos. Cada carpeta guarda sus scripts y su salida cruda, y `capture/lab/README.md` nombra las filas que no deben usarse |
| `capture/lab/summary/` | 48 archivos de resumen que leen las tablas y los gráficos, reconstruidos por `capture/labsum.py`. El bench escribe su propio resumen, `capture/lab/bench/summary-mac.json`, con `capture/lab/bench/summarize.py`. `capture/labsum.py` también reconstruye los diez resúmenes de `capture/lab/prodapp-mac/summary/` y los dos resúmenes de ejecución de `capture/lab/prodapp-mac/runs/summary/` |
| `capture/demos/` | cinco demos con un README y un `run.sh` cada uno: un agente SQL, un agente de recuperación, un asistente con memoria, un agente profundo y un simulacro de fallos |

## El pin

| Elemento | Valor |
|---|---|
| langchain | 1.5.0, commit `c2f4036e4c6ca45a8da8a42d8e07a25d2ea48b8f` |
| langchain-core | 1.8.0 |
| langgraph | 1.2.22, con langgraph-checkpoint 4.3.2, langgraph-prebuilt 1.1.2 y langgraph-checkpoint-postgres 3.2.1 |
| langgraph-checkpoint-sqlite | 3.1.3 |
| deepagents | 0.7.38 |
| langsmith | 0.14.17 |
| Proveedores | langchain-openai 1.8.0, langchain-anthropic 1.7.10, langchain-ollama 1.1.0 |
| Python | 3.11 o posterior |
| Verificado | 2026-11-14 |

`capture/requirements.txt` guarda las versiones exactas, y la sección R.8 da el commit de cada repositorio.

## Las máquinas de grabación

| Nombre en el manual | Máquina |
|---|---|
| la Mac | una laptop Apple M1 Max con 10 núcleos y 64 GiB, ejecutando Ollama para los modelos locales, el cliente de la API de Anthropic en el bench y en la parte 9, el cliente de la API alojada de LangSmith en T21, y el servicio de la parte 9 con PostgreSQL 14 |
| la invitada de servidor x86 | una invitada KVM con 32 vCPU y 48 GiB, ejecutando PostgreSQL 16 y Agent Server |

Los modelos locales son Qwen3 0.6B, 1.7B, 4B, 8B, 14B y 30B-A3B, y gpt-oss 20B, con `nomic-embed-text` para los embeddings, todos en Ollama. Claude Haiku 5.5 y Claude Sonnet 5.5 se ejecutaron en el bench de la suite de tareas, a través de la API de Anthropic, por $0.93. Claude Haiku 5.5 también ejecutó los 20 evals de la parte 9, en 64 llamadas por $0.011, y 60 ataques a las reglas de archivos de la sección 8.4, en 134 llamadas por $0.021. Una ejecución usó una cuenta nueva de LangSmith en el plan gratuito, desde la Mac, con sus ids reemplazados en los archivos conservados. `capture/lab/README.md` asigna cada experimento a su máquina. No compares un número de una máquina con un número de otra.

## Cómo leerlo

Empieza por la apertura, "Cómo leer este manual". Instala el stack desde `capture/requirements.txt` y ejecuta el kit de captura una vez. Lee la parte 1 una vez y por completo. Después, ve a la página que responde tu pregunta. Cuando algo se rompe, empieza por la sección 8.6 y la tabla de errores de R.6.

## Ejecutar las grabaciones de nuevo

Las grabaciones de laboratorio necesitan Ollama y Postgres en la Mac y en una invitada de servidor x86, así que no pueden correr en CI. Los scripts de cada experimento están en su carpeta bajo `capture/lab/`, y la sección R.10 enumera los experimentos, las máquinas, el número de ejecuciones y el método. Cada uno de los cinco demos en `capture/demos/` tiene un README y un `run.sh`.

Las capturas y los resúmenes se reconstruyen sin conexión:

```bash
cd manuals/langchain-101
python3 capture/run.py --check
```

La comprobación ejecuta el kit de captura de nuevo y compara cada archivo de `capture/out/`. Reconstruye cada resumen a partir de las grabaciones de laboratorio y lo compara con el archivo confirmado. Imprime una línea `skipped:` para las ejecuciones de laboratorio, porque no inicia Ollama ni Postgres.

## Compilar y comprobar

Desde la raíz del repositorio:

```bash
node manuals/_shared/figkit.js build manuals/langchain-101
node site/build-manuals.js
node scripts/audit_manuals.js --manual langchain-101
```

La auditoría debe informar `TOTAL 0`. Consulta [manuals/AUTHORING.md](../AUTHORING.md) para el contrato.
