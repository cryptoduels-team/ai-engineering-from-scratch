# --grammar-backend y salidas estructuradas

> SGLang convierte un schema JSON o una regex en una máscara de tokens para cada paso de decode, y compila cada gramática fuera del bucle de lotes.

Tu agente le pide al modelo una llamada de herramienta y parsea la respuesta con `json.loads`. La mayoría de las respuestas parsean. Algunas tienen una llave faltante, un comentario al final, o un campo que el schema no permite, y el agente reintenta. Cada reintento cuesta una generación completa y un viaje de ida y vuelta completo, y la cola lenta de tu latencia ahora está hecha de reintentos.

Al terminar esta sección puedes restringir la salida con un schema JSON, una regex, o una gramática EBNF. También puedes explicar cuánto cuesta la máscara, leer la cola de gramáticas, y decidir qué revisar después de la generación.

## La solución obvia, y por qué falla

La solución obvia es validar después de la generación y reintentar al fallar. Eso funciona y sigue siendo lento. También falla en los casos que más te importan. A temperatura 0, un reintento del mismo prompt da la misma respuesta rota.

**Decodificación restringida (constrained decoding):** quitar cada token que rompería la gramática antes de que el muestreador elija uno. La salida entonces satisface cada regla que el backend hace cumplir, así que esas reglas se vuelven una propiedad del servidor.

## Qué hace SGLang

Una petición lleva una restricción en sus parámetros de muestreo: `json_schema`, `regex`, `ebnf`, o `structural_tag`. La API de chat de OpenAI mapea `response_format` a los mismos campos. `--grammar-backend` elige el motor que la compila. El valor por defecto en v0.5.22 es `xgrammar`, y `outlines`, `llguidance`, y `none` son las otras opciones.

```figure
id: fig-4-8
kind: flow
title: una petición restringida desde la llegada hasta el muestreo
claim: Un schema se compila una vez en un pool de threads mientras la petición espera en la cola de gramáticas, luego enmascara los logits en cada paso de decode.
caption: Lee de izquierda a derecha. La clave de caché es el tipo de restricción y su texto. Un acierto de caché se salta el pool de threads. De GrammarManager y ModelRunner._preprocess_logits en v0.5.22.
```

1. **Buscar.** El manager de gramáticas arma una clave a partir del tipo de restricción y su texto, como `("json", schema)`. Una gramática compilada para esa clave regresa de la caché de inmediato.
2. **Compilar.** En un fallo, la compilación comienza en un pool de threads y devuelve un future. La petición se mueve a la cola de gramáticas en lugar de la cola de espera.
3. **Admitir.** Cada loop del scheduler sondea los futures. Con paralelismo de tensors o de datos, una petición se admite solo cuando su gramática está lista en cada rank. Falla si la compilación falló en algún rank. Una gramática inválida se cachea como inválida, así que la siguiente petición con el mismo schema falla de inmediato.
4. **Enmascarar.** En cada paso la gramática llena un bitmask de vocabulario, y el model runner lo aplica a los logits antes de muestrear. Con el overlap scheduler, la máscara del paso siguiente se arma mientras la GPU corre el actual.
5. **Avanzar.** Después del muestreo, la gramática acepta el token elegido. Con speculative decoding, revierte los tokens draft rechazados.

En Apple silicon, el runtime MLX aplica máscaras de gramática solo con `--mlx-enable-sampling`. Sin ese flag cada paso de decode toma el logit más alto, como muestra [la sección 4.6](#s-deterministic-inference-and-logprobs) a partir del texto de ayuda.

**Cola de gramáticas:** la lista de peticiones cuya gramática todavía se está compilando. `/metrics` exporta su longitud como `sglang:num_grammar_queue_reqs`.

## Jump-forward no está activo en v0.5.22

El paper de SGLang describe la decodificación jump-forward. Cuando la gramática permite solo una continuación, como el texto fijo `{"name": "`, el servidor lo escribe sin correr el modelo. Las clases de gramática en v0.5.22 todavía tienen los métodos jump-forward. Una búsqueda en el runtime no encuentra ningún llamador fuera de las clases de gramática. El scheduler no los usa, así que espera un forward pass por token incluso dentro de texto fijo. Leímos esto en el código y no corrimos una prueba de timing.

## Qué medir

Mide tres cosas en tus propios schemas. Primero, el tiempo al primer token de la primera petición con un schema nuevo contra la segunda petición con el mismo schema. La diferencia es el tiempo de compilación. Segundo, la latencia inter-token con y sin la restricción a tu concurrencia real. La máscara cuesta tiempo de CPU en cada paso. Tercero, la longitud de la cola de gramáticas bajo carga.

Un reporte de campo de Varad More {{field Varad More 2026-04}} midió generación estructurada en una A10G a través de 16 modelos de 2B a 9B. En 14 de los 16, vLLM fue más rápido. El reporte no separa el tiempo de compilación del costo por token, así que léelo como una razón para medir, no como un veredicto.

## Lo que medimos en un GB10

Corrimos una pequeña prueba contra `Qwen/Qwen3-30B-A3B-Instruct-2507` en un NVIDIA GB10, con el backend por defecto `xgrammar`. La prueba pregunta "Describe one GPU for a model server as a JSON object." cinco veces, una petición a la vez. El schema tiene cuatro campos requeridos, un entero `memory_gb` de 1 a 1024, un `enum` para el fabricante, y sin propiedades extra.

| Petición | Restricción | Latencia | Tokens de salida | Válida |
|---|---|---|---|---|
| 1 | ninguna | 3,943.9 ms | 128 | sin schema |
| 2 | un schema nuevo | 1,636.6 ms | 41 | sí |
| 3 | el mismo schema | 1,309.2 ms | 41 | sí |
| 4 | el mismo schema | 1,310.9 ms | 41 | sí |
| 5 | un segundo schema nuevo | 1,291.1 ms | 41 | sí |

**Medimos** un run, así que lee la tabla como una dirección. Cada respuesta restringida fue JSON válido con exactamente los cuatro campos. La respuesta sin restricción corrió hasta el límite de 128 tokens e inventó sus propias keys, como `gpu_id` y `power_consumption`.

La primera petición restringida costó unos 330 ms más que las repeticiones. El segundo schema nuevo no mostró ese costo. Nuestra lectura es que el primer costo pertenece a la primera gramática después del arranque. La compilación de un schema pequeño fue demasiado corta para verse junto a un decode de 41 tokens.

El schema fijó la forma y no los hechos. Las respuestas restringidas nombraron una "NVIDIA A100" con 40 GB, y la sin restricción le dio "80 GB GDDR6". Una gramática revisa la sintaxis, y tu validador sigue revisando el significado.

## Nuestra posición

Restringe cada respuesta que parsea un programa. Una máscara agrega trabajo a cada paso, y un reintento repite la petición completa. No medimos el costo de la máscara por paso.

No confíes en el backend de gramática para hacer cumplir cada keyword de JSON Schema. Prueba cada keyword de la que depende tu consumidor, como `minLength`, `pattern`, `minimum`, y `enum`, con una petición que intente romperlo. Mantén un validador barato detrás del servidor para los campos que importan.

Envía una petición restringida después de cada despliegue, para que la primera petición de usuario no pague el costo de arranque del backend de gramáticas. En el GB10 esa primera petición pagó unos 330 ms. Nuestra prueba no mostró costo extra para un segundo schema nuevo pequeño.

## Incidentes

**Se descartó una regla del schema sin un error.** Issue #37707 (2026-09-03): con xgrammar, un campo string aceptaba valores más cortos que su `minLength` cuando el mismo campo también tenía un `pattern`. El mismo reporte dice que outlines descartó `pattern` y los límites numéricos. El issue estaba abierto cuando este manual fue verificado.

**El trabajo de gramática creció con la longitud de la salida bajo speculation.** Issue #38863 (2026-09-10): con speculative decoding, el tiempo de CPU del host para armar bitmasks creció con la longitud de la salida. La causa fue un método de rollback que copiaba una lista de debug en cada llamada. El issue estaba abierto como reporte de rendimiento.

```takeaways
- Usa json_schema o response_format para cada respuesta que parsea un programa.
- Prueba cada keyword de JSON Schema en el que confías con una petición diseñada para romperlo.
- Envía una petición restringida después del despliegue para que los usuarios no paguen el costo de la primera gramática.
- Observa sglang:num_grammar_queue_reqs cuando agregues schemas nuevos bajo carga.
```

Sources: capture/out/serve-help.txt, capture/gpu/out-gb10/structured.txt, capture/gpu/structured_probe.py, python/sglang/srt/constrained/grammar_manager.py (process_req_with_grammar, get_ready_grammar_requests), constrained/base_grammar_backend.py, constrained/xgrammar_backend.py, model_executor/model_runner.py (_preprocess_logits), sampling/sampling_params.py, arg_groups/serving_hook.py (handle_grammar_backend), arg_groups/choices.py (GRAMMAR_BACKEND_CHOICES), and observability/metrics_collector.py at v0.5.22; SGLang paper (arXiv 2312.07104); issues #37707 and #38863; field report by Varad More (2026-04-22).