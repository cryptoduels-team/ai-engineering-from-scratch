# Glosario

> Esta página define cada término que usa el manual, con el término equivalente de SGLang.

Usa esta página cuando una sección use un término que no conoces.

| Término | Significado | Término de SGLang |
|---|---|---|
| API server | el proceso que atiende solicitudes HTTP, tokeniza el texto y envía la respuesta por partes | el gestor del tokenizador del proceso principal |
| async scheduling | planear el siguiente paso mientras la GPU corre el actual | el overlap scheduler |
| attention backend | la familia de kernels que calcula la atención | el attention backend |
| block | un grupo fijo de 16 tokens en la caché KV | una página, con un page size de 1 por defecto |
| block pool | todos los bloques KV, asignados al arrancar | el KV pool |
| chunked prefill | dividir un prompt largo entre pasos | chunked prefill |
| clock floor | el clock SM mediano más bajo que acepta nuestra herramienta de barrida para una ejecución, por debajo del cual repite la ejecución | no es un término de SGLang |
| CUDA graph | una secuencia registrada de lanzamientos de kernel que se reproduce con una sola llamada | un CUDA graph |
| engine core | el proceso que corre el scheduler y el manejador de caché KV | el proceso del scheduler |
| fixed pool | un pool KV que fijamos a mano con `--num-gpu-blocks-override`, para que dos engines tengan el mismo espacio | no es un término de SGLang |
| ITL | latencia inter-token, el tiempo entre dos tokens de un stream | ITL |
| knee | la concurrencia donde la latencia empieza a subir rápido mientras la salida deja de subir | no es un término de SGLang |
| KV cache | las claves y los valores de tokens pasados, guardados para los siguientes pasos | KV cache |
| KV connector | la interfaz que carga y guarda bloques KV fuera de la GPU | el disaggregation transfer backend y el storage de HiCache |
| Model Runner V2 | el código más nuevo que construye lotes y corre el forward pass en un worker | el model runner |
| preemption | detener una petición activa para liberar sus bloques, y luego calcularla de nuevo | la retracción |
| prefix caching | reusar los bloques KV de un prefijo de prompt coincidente | el radix cache |
| reasoning parser | la opción de servidor que mueve el razonamiento de un modelo de razonamiento fuera del texto de la respuesta | el reasoning parser |
| throttled | correr por debajo del clock completo porque la GPU está demasiado caliente o comparte potencia con otro trabajo | no es un término de SGLang |
| token budget | los máximo tokens que reparte el scheduler en un paso | juntos, el tamaño de chunked prefill y el límite de peticiones activas |
| TPOT | tiempo por token de salida, el tiempo medio por cada token de salida de una petición | TPOT |
| TTFT | tiempo hasta el primer token | TTFT |
| waves | nuestra carga de 64 prompts con 16 usuarios, con una razón de longitudes que fija cuánto varían las longitudes | no es un término de SGLang |
| worker | el proceso que contiene los pesos de una GPU | el TP worker |

Sources: vLLM documentation at v0.31.0 (docs/design/arch_overview.md, docs/design/prefix_caching.md), the SGLang 101 manual of this course.