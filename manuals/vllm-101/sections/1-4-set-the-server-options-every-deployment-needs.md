# Fija las opciones de servidor que todo despliegue necesita

> Un puñado de opciones de servidor decide quién puede llegar al servidor, qué nombre envían los clientes, y qué guarda el log.

Tu primer servidor funciona, y ahora otros programas deben llamarlo. Al terminar esta sección puedes fijar la dirección, el nombre del modelo, la API key, el chat template, y el logging.

No medimos la velocidad de estas opciones. Comprobamos la dirección, el nombre del modelo, la API key, el archivo YAML y el flag de log eliminado. Lo hicimos en una L4 con el Qwen3-0.6B pequeño. El resto viene de la documentación de vLLM y del código fuente en 0.31.0.

## Elige la dirección y el puerto

| Opción | Valor por defecto en 0.31.0 | Fíjala cuando |
|---|---|---|
| `--host` | sin fijar, así que el servidor escucha en toda interfaz de red | el servidor debe responder solo en una interfaz, como `127.0.0.1` para una prueba local |
| `--port` | 8000 | otro programa ocupa el puerto 8000, o corres dos servidores en una máquina |

El valor por defecto escucha en toda interfaz, así que otras máquinas de la red pueden llegar al servidor. Para una prueba en tu propia máquina, fija `--host 127.0.0.1`.

## Dale al modelo un nombre estable

Por defecto, el nombre del modelo en la API es el nombre que pasaste a `vllm serve`, como `Qwen/Qwen3-8B`. Los clientes deben enviar ese nombre exacto. `--served-model-name` fija el nombre que usan los clientes en su lugar:

```bash
vllm serve Qwen/Qwen3-8B --served-model-name chat
```

Los clientes ahora envían `"model": "chat"`. Puedes mudarte a un checkpoint nuevo sin un cambio en los clientes. El nombre también etiqueta las métricas como `model_name`. Si das más de un nombre, el servidor responde a cada uno.

## Exige una API key

`--api-key` hace que el servidor exija la key en el encabezado `Authorization`. También puedes fijarla con la variable de entorno `VLLM_API_KEY`, que mantiene la key fuera de la lista de procesos.

Detén cualquier servidor que ya corra en el puerto 8000. Luego arranca el servidor con una key en el primer terminal:

```bash
VLLM_API_KEY=change-me vllm serve Qwen/Qwen3-8B --host 127.0.0.1 2>&1 | tee server.log
```

Cuando el servidor esté listo, envía una petición con la key desde un segundo terminal:

```bash
curl http://localhost:8000/v1/models -H "Authorization: Bearer change-me"
```

La key protege solo las rutas bajo `/v1`, `/v2`, `/inference`, y `/cohere`. Otras rutas en el mismo puerto, como `/invocations`, `/metrics`, y `/health`, quedan abiertas. Comprobamos esto en una L4. Sin la key, `/v1/models` regresó 401. `/health` y `/metrics` regresaron 200, y lo mismo hizo una petición de chat a `/invocations`.

Así que la key no vuelve seguro al servidor en una red pública. Pon un gateway delante de él, como dice [la página de producción](#s-run-vllm-in-production).

## Arregla el chat template

vLLM formatea los mensajes de chat con el chat template del repositorio del modelo. Algunos repositorios no tienen template o tienen uno equivocado. Entonces el modelo ve un prompt mal formateado y responde mal.

`--chat-template` toma una ruta de archivo o el texto del template. `--default-chat-template-kwargs` fija valores del template para cada petición, como `'{"enable_thinking": false}'` para Qwen3. Una petición aún puede fijar sus propios `chat_template_kwargs`. [La página de modelos de razonamiento](#s-serve-reasoning-models) usa esto para Qwen3.

## Controla lo que guarda el log

| Opción | Valor por defecto | Qué hace |
|---|---|---|
| `--enable-log-requests` | off | escribe una línea por cada petición, con su ID y sus parámetros |
| `--max-log-len` | sin límite | corta el texto del prompt en esas líneas a esta cantidad de caracteres |
| `VLLM_LOGGING_LEVEL` | `INFO` | fija el nivel de log de vLLM, como `DEBUG` para un problema difícil |
| `--uvicorn-log-level` | `info` | fija el nivel de log del servidor HTTP |
| `--disable-uvicorn-access-log` | off | elimina la línea de cada petición HTTP, como cada sondas `/health` |

Con `--enable-log-requests` en el nivel `DEBUG`, las líneas de petición incluyen el prompt. No uses esa configuración en un servidor que maneja datos privados.

Versiones anteriores tenían un flag `--disable-log-requests`. En 0.31.0 ese flag no existe, y las líneas de petición están apagadas salvo que las enciendas.

## Apaga las estadísticas de uso

vLLM envía datos anónimos de uso sobre el hardware y la configuración del modelo por defecto. Para apagarlo, fija `VLLM_NO_USAGE_STATS=1` o `DO_NOT_TRACK=1` en el entorno del servidor.

## Guarda las opciones en un archivo

`vllm serve --config config.yaml` lee las opciones de un archivo YAML. Cada clave es el nombre largo de un flag sin los dos guiones, como `served-model-name: chat`. Una opción en la línea de comandos gana sobre la misma opción en el archivo.

## Comprueba las opciones

Lee la línea `non-default args` cerca del inicio del log. Lista cada opción que cambiaste desde su valor por defecto:

```bash
grep "non-default args" server.log
```

Luego llama `/v1/models` con y sin la key. Sin ella, el servidor regresa HTTP 401.

```takeaways
- Fija --host en 127.0.0.1 para una prueba local, porque el valor por defecto escucha en toda interfaz.
- Fija --served-model-name, para que los clientes conserven un nombre a través de checkpoints.
- Usa una API key y un gateway, porque la key protege solo algunas rutas.
```

Sources: vLLM documentation at v0.31.0 (docs/configuration/serve_args.md, docs/usage/usage_stats.md, docs/usage/security.md, docs/usage/troubleshooting.md), the vLLM source at v0.31.0 (vllm/entrypoints/launchers/cli_args.py, vllm/entrypoints/launchers/launcher.py, vllm/engine/arg_utils.py, vllm/config/model.py, vllm/envs.py), capture/gpu/out-gb10/server-load-vllm.log, capture/gpu/out-l4/livecheck-2026-10-22.txt.