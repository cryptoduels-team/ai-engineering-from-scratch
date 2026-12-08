# Streaming, stop strings, y la API de OpenAI

> SGLang revisa las condiciones de parada en el scheduler y construye texto en el detokenizer, y su endpoint nativo /generate reporta el timing y los datos de caché que el formato de OpenAI deja fuera.

Haces streaming de una respuesta a una ventana de chat, y la última palabra antes de tu stop string llega tarde. O la stop string misma se filtra al texto cuando speculative decoding está activado. O el cliente no muestra `cached_tokens` en absoluto, así que no puedes distinguir si tu prompt acertó la caché. Los tres son decisiones sobre dónde se hace el texto y quién reporta qué.

Al terminar esta sección puedes elegir entre el endpoint nativo `/generate` y los endpoints de OpenAI. Puedes leer cada campo de timing en una respuesta nativa y explicar por qué el texto en streaming a veces espera.

## Dos APIs en un servidor

**API nativa:** los endpoints propios de SGLang, principalmente `POST /generate`. Acepta texto o ids de token y `sampling_params`, y devuelve un objeto `meta_info` con los datos propios de SGLang.

**API de OpenAI:** los endpoints `/v1/chat/completions`, `/v1/completions`, y `/v1/models`, en el formato que esperan los clientes de OpenAI. El servidor aplica el chat template antes de tokenizar.

Ambos endpoints arman la misma petición interna y cruzan los mismos tres procesos de [la sección 2.1](#s-sglang-serve-and-the-three-processes). La diferencia es lo que regresa.

## Qué te dice la respuesta nativa

Nuestro kit de captura envía una petición nativa con 12 tokens de salida a temperatura 0.

```listing
title: una respuesta nativa de /generate
source: capture/out/generate.txt
lang: json
note: La lista output_ids y la lista weight_versions están recortadas.
---
{
  "text": " Paris, and the capital of Germany is Berlin. The capital",
  …
  "meta_info": {
    "id": "e272e3ffc4064bfeaa0223b86408e107",
    "finish_reason": {
      "type": "length",
      "length": 12
    },
    "prompt_tokens": 5,
    …
    "num_retractions": 0,
    …
    "queue_time": 0.0002437499351799488,
    "reasoning_tokens": 0,
    "completion_tokens": 12,
    "cached_tokens": 2,
    …
    "cached_tokens_details": {
      "device": 2,
      "host": 0
    },
    "dp_rank": null,
    "e2e_latency": 0.9496850408613682,
    …
    "first_token_latency": 0.8885334208607674,
    …
    "decode_throughput": 179.8807619469758,
    …
  }
}
```

Cada campo responde una pregunta que harás en producción:

- `finish_reason` dice por qué se detuvo: `length` aquí, porque la petición pidió 12 tokens y obtuvo 12.
- `queue_time` es 0.24 ms, así que la petición no esperó. Bajo carga, este número crece mientras las peticiones esperan en la cola.
- `first_token_latency` es 889 ms y `e2e_latency` es 950 ms. El primer token costó la mayor parte del tiempo en un servidor en frío.
- `num_retractions` es 0. [La sección 2.3](#s-admission-and-retraction) explica cuánto cuesta un valor distinto de cero.
- `cached_tokens` es 2 de 5 tokens de prompt, todos en el dispositivo y ninguno desde memoria del host.

Dos tokens en caché en la primera petición de nuestro kit es un pequeño misterio con una respuesta limpia. Antes de aceptar tráfico, el servidor se calienta con el prompt `The capital city of France is` {{code}}. Nuestro prompt era `The capital of France is`. Los dos primeros tokens coincidieron con el calentamiento en el árbol radix. A la caché no le importa qué usuario envió un prefijo.

## Qué te dice la respuesta de OpenAI

```listing
title: la respuesta de chat de OpenAI
source: capture/out/generate.txt
lang: json
note: El id, el tiempo de creación, y el bloque de metadata están recortados.
---
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Ardens",
        "reasoning_content": null
      },
      "logprobs": null,
      "finish_reason": "stop",
      "matched_stop": 151645
    }
  ],
  "usage": {
    "prompt_tokens": 21,
    "total_tokens": 25,
    "completion_tokens": 4,
    "prompt_tokens_details": {
      "cached_tokens": 0
    },
    "reasoning_tokens": 0
  },
```

Pedimos un planeta en una palabra. El modelo 0.6B en 4 bits respondió "Ardens", que no es un planeta. Ten eso en cuenta cuando juzgues un motor de serving con un modelo diminuto. El motor hizo su trabajo: se detuvo en el token 151645, el token de fin de turno, y reportó `matched_stop`.

El campo `cached_tokens` está ahí solo porque nuestro servidor corre con `--enable-cache-report`. Sin el flag, SGLang omite los detalles de caché del uso de OpenAI, aunque los calcule para cada petición {{code}}. El `meta_info` nativo reporta `cached_tokens` de cualquier forma.

Una nota para lectores de Mac. En MLX en v0.5.22, decode es greedy a menos que pases `--mlx-enable-sampling`, así que `temperature`, las máscaras de gramática, y los logprobs de salida no tienen efecto ahí. El texto de ayuda de `sglang serve` lo dice. Nuestro kit usa temperatura 0, así que sus salidas son las mismas de cualquier forma. [La sección 4.6](#s-deterministic-inference-and-logprobs) cubre el muestreo y los logprobs en GPUs.

## Dónde se revisan las stop strings

**Condición de parada:** una regla que termina una petición. Puede ser un stop token, una stop string, una expresión regular, el límite `max_new_tokens`, un abort, o el fin de una gramática.

SGLang revisa las condiciones de parada en el scheduler, después de cada paso, en un orden fijo {{code}}. Una stop string se revisa antes que el token de fin de secuencia. El comentario del código da la razón. Speculative decoding puede aceptar más de un token en un paso. Una revisión por token recortaría solo el último token, y el resto de la stop string se filtraría a la salida. El detokenizer solo recorta de la salida el texto de parada coincidente.

```figure
id: fig-2-5
kind: sequence
title: una petición en streaming con una stop string
claim: El scheduler decide cuándo termina una petición, el detokenizer convierte ids en texto, y el streamer de salida retiene el texto que podría iniciar una stop string.
caption: Lee de arriba abajo. Las líneas de vida azules son procesos de SGLang, la línea de vida oliva es el cliente, las flechas índigo punteadas son chunks en streaming. Comportamiento de schedule_batch.py, output_streamer.py, y detokenizer_manager.py en v0.5.22.
```

## Por qué el texto en streaming espera

Dos reglas pueden retrasar un chunk {{code}}:

- **Caracteres incompletos.** El detokenizer decodifica de forma incremental con dos desplazamientos por petición. Si el texto nuevo termina en un carácter UTF-8 incompleto, espera el siguiente token antes de enviar algo.
- **Una posible stop string.** Si el final del texto podría ser el inicio de una stop string, el streamer de salida lo retiene. Si los tokens siguientes completan la stop string, el texto nunca aparece. Si no lo completan, el texto retenido sale con el chunk siguiente.

Con el valor por defecto `--stream-interval 1`, SGLang hace streaming después de cada paso. Una petición sin streaming aún así envía progreso dentro del servidor cada 50 tokens, `SGLANG_FORCE_STREAM_INTERVAL`, para que el TokenizerManager pueda rastrearla {{code}}.

## Un incidente: el detokenizer que nunca se movió

La regla del carácter incompleto tiene un costo cuando los tokens nunca completan un carácter {{issue #34740}}. El detokenizer espera mientras el texto termina en el carácter de reemplazo U+FFFD. Los tokens de byte que nunca completan un carácter nunca avanzan los desplazamientos. Cada paso decodifica entonces la cola completa de nuevo, y el trabajo crece con el cuadrado de la longitud. El reporte lo encontró con una configuración de prueba que llena el id 100, que se decodifica a U+FFFD en DeepSeek-V4-Pro. El issue estaba abierto cuando lo revisamos.

## Nuestra posición

Usa el endpoint nativo `/generate` cuando depures, midas, o construyas tu propio cliente. Su `meta_info` te dice tiempo en cola, latencia del primer token, aciertos de caché, y retracciones por petición. El formato de OpenAI no tiene lugar para la mayor parte de eso.

Usa los endpoints de OpenAI para aplicaciones que ya hablan ese formato. Inicia cada servidor con `--enable-cache-report`, para que esos clientes también puedan ver los aciertos de caché. No medimos ningún costo, y [la parte 3](#s-prefix-friendly-prompts) muestra cuánto vale ese número.

```takeaways
- Depura y mide con /generate y lee sus campos de meta_info.
- Inicia los servidores con --enable-cache-report para que los clientes de OpenAI vean cached_tokens.
- Espera que el texto en streaming espere cuando su final podría iniciar una stop string.
- Juzga el motor y el modelo por separado cuando un modelo pequeño responde mal.
```

Sources: python/sglang/srt/entrypoints/http_server.py (warm-up prompt, /generate), python/sglang/srt/entrypoints/openai/serving_chat.py (enable_cache_report), python/sglang/srt/managers/schedule_batch.py (update_finish_state, check_match_stop_str_prefix), python/sglang/srt/managers/scheduler_components/output_streamer.py, python/sglang/srt/managers/detokenizer_manager.py, python/sglang/srt/environ.py (SGLANG_FORCE_STREAM_INTERVAL), python/sglang/srt/arg_groups/fields/serving.py at v0.5.22; capture/out/generate.txt and capture/one_request.py; capture/out/serve-help.txt for --mlx-enable-sampling; issue https://github.com/sgl-project/sglang/issues/34740.