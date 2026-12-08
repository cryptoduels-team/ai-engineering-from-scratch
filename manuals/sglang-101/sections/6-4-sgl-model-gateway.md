# sgl-model-gateway y enrutamiento consciente de la caché

> Con varios servidores, el router decide tu tasa de acierto de caché, así que envía cada conversación de vuelta al servidor que ya contiene su prefijo.

Arrancas un segundo servidor para duplicar capacidad. El rendimiento sube, pero el tiempo hasta el primer token empeora en conversaciones largas. Cada servidor tiene su propia caché KV, y el turno 5 de un chat llega al servidor que nunca vio los turnos 1 a 4. Ese servidor hace prefill de toda la historia de nuevo. [La sección 3.4](#s-prefix-friendly-prompts) midió lo que cuesta un fallo de prefijo en un servidor. Un router que ignora prefijos causa el mismo fallo a propósito.

Al terminar esta sección puedes explicar cómo `sgl-model-gateway` elige un servidor para cada petición. También puedes elegir una política de enrutamiento para tu tráfico y comprobar que el gateway mantiene tu tasa de acierto.

## Dos lugares donde las peticiones se enrutan

SGLang enruta peticiones en dos lugares, con valores por defecto distintos.

**Dentro de un servidor:** con `--dp-size` por encima de 1, un controlador de data parallel reparte las peticiones entre las copias. Su método por defecto, `auto`, resuelve a `round_robin` fuera de la disagregación {{code}}. El round robin ignora los prefijos, como muestra [la figura 6.1b](#fig-6-1b).

**Delante de los servidores:** `sgl-model-gateway` es un programa Rust aparte que enruta a muchos servidores SGLang. Se llamaba `sgl-router` hasta que el pull request [#14312](https://github.com/sgl-project/sglang/pull/14312) lo renombró el 2025-12-05, por "menos confusión". Su política por defecto es `cache_aware` {{code}}.

Un reporte de campo muestra la diferencia. Jarvislabs encontró que el enrutamiento por defecto envía cada petición a la siguiente GPU por turno. No mira dónde está la caché de una conversación {{field Jarvislabs 2026-08}}.

En su tráfico, el 23 por ciento de los tokens de entrada se computaron de nuevo. Un encabezado de petición que fijaba cada conversación a una GPU subió su tasa de acierto de caché de 64.7 a 92.1 por ciento y redujo a la mitad el TTFT mediano. Su [post](https://jarvislabs.ai/blog/managed-endpoints) no nombra el componente que hacía el round robin. El valor por defecto dentro del servidor coincide con su descripción.

## Cómo cache_aware elige un servidor

El gateway mantiene un árbol radix aproximado por modelo. Cada nodo del árbol registra qué servidores han visto ese prefijo. El árbol guarda caracteres del texto de la petición, no tokens, así que el gateway nunca corre un tokenizador para enrutar {{code}}.

**Tasa de match:** el número de caracteres de una petición nueva que casan con el árbol, dividido entre la longitud de la petición.

```figure
id: fig-6-4
kind: decision
title: cómo cache_aware elige un servidor
claim: El gateway comprueba primero el balance de carga, luego envía una petición al servidor con el match más largo solo cuando más del 30 por ciento de su texto casa.
caption: Lee de arriba abajo. Las cajas ámbar son pruebas, las azules son resultados, y ambos resultados insertan el texto de la petición en el árbol. Valores por defecto de la línea de comandos del gateway en v0.5.22.
```

Para cada petición, `select_worker` hace tres cosas {{code}}:

1. Comprueba el balance. El sistema está desbalanceado cuando pasan dos pruebas. La carga del servidor más ocupado excede en más de 64 a la menos cargada, y es más de 1.5 veces la menos cargada. Entonces la petición va al servidor menos cargado.
2. Si no, computa la tasa de match. Por encima de 0.3, la petición va al servidor con el match más largo.
3. Por debajo de 0.3, la petición va al servidor menos cargado, con una elección aleatoria entre empates.

El gateway luego inserta el texto de la petición bajo el servidor elegido. Cada 120 segundos, una tarea en segundo plano elimina las hojas menos usadas recientemente hasta que cada árbol tenga como máximo 67,108,864 nodos {{code}}.

Un comentario al inicio del archivo de política dice que un match bajo va a "the worker with smallest tree size". El código lo envía al worker menos cargado. El código gana, y este manual describe el código.

## El árbol es una conjetura

El gateway nunca le pregunta a un servidor qué cachea. Su árbol registra a dónde envió texto, y un servidor puede desalojar ese prefijo más tarde. Así que el gateway puede enviar una petición a un servidor que ya no contiene su prefijo. Esa petición luego hace prefill como cualquier otro fallo. Comprueba la tasa de acierto en los servidores, con `sglang:cache_hit_rate` desde [la sección 5.2](#s-the-metrics-endpoint), y no solo las decisiones de enrutamiento.

## Ajustes que importan

| Flag | Por defecto | Efecto |
|---|---|---|
| `--policy` | `cache_aware` | también `random`, `round_robin`, `power_of_two`, `prefix_hash`, `manual` |
| `--cache-threshold` | 0.3 | la tasa de match por encima de la cual gana la afinidad de prefijo |
| `--balance-abs-threshold` | 64 | la brecha de carga que marca el sistema como desbalanceado |
| `--balance-rel-threshold` | 1.5 | la razón de carga que marca el sistema como desbalanceado |
| `--eviction-interval` | 120 | segundos entre limpiezas del árbol |
| `--max-tree-size` | 67108864 | nodos del árbol conservados por modelo |
| `--prometheus-port` | 29000 | las métricas propias del gateway |
| `--request-timeout-secs` | 1800 | la petición más larga que el gateway espera |

Todos los valores por defecto vienen del código fuente del gateway en el lanzamiento v0.5.22 {{code}}. Ese fuente dice versión 0.3.2. La etiqueta de gateway más nueva en el repositorio, `gateway-v0.3.1`, apunta a un commit del 2026-01-08. Fija el gateway por el commit que corres, no por esa etiqueta.

El fuente también tiene políticas `bucket` y `consistent_hashing`. La línea de comandos no las acepta en v0.5.22. Para dos servidores simples, el comando de arranque es `python -m sglang_router.launch_router --worker-urls http://127.0.0.1:30000 http://127.0.0.1:30001 --policy cache_aware`.

## Nuestra posición

Usa `cache_aware` para tráfico de chat y de agentes, donde los turnos comparten prefijos largos. Usa `power_of_two` o `round_robin` para tráfico por lote con prompts únicos, porque una tasa de match bajo 0.3 no da afinidad de todos modos. No pongas tráfico multi-turna detrás de `--dp-size` dentro del servidor con su round robin por defecto. Corre servidores separados detrás del gateway, o fija un `--load-balance-method` distinto.

El equipo de SGLang introdujo el router consciente de la caché en v0.4 {{team 2024-12}}. Reportaron hasta 1.9 veces más rendimiento y una tasa de acierto 3.8 veces mejor. Esos son sus números en su carga de trabajo. Mide tu propia tasa de acierto antes y después.

## Fija el router junto con el motor

Un usuario reportó una regresión de rendimiento de dos veces en SGLang en GB200 NVL72 con DeepSeek-R1 ([issue #22095](https://github.com/sgl-project/sglang/issues/22095)). La regresión estaba en el router fuera de SGLang. Con la misma compilación de SGLang, Dynamo router 0.8.1 dio 132,140 tokens por segundo y Dynamo router 1.0.0 dio 69,767. Haz benchmark del router y del motor como un solo sistema, y fija ambas versiones.

Un segundo incidente muestra que el enrutamiento y el descubrimiento de servicios interactúan. Con disagregación y descubrimiento de servicios de Kubernetes, `cache_aware` falló con "Failed to select prefill/decode worker", y los usuarios cambiaron a round robin ([issue #10608](https://github.com/sgl-project/sglang/issues/10608)). El issue se cerró, y no pudimos encontrar el arreglo que lo cerró. Prueba tu modo de despliegue exacto antes de depender de una política.

## Qué medir

Compara `sglang:cache_hit_rate` en cada servidor antes y después de cambiar la política. Vigila las métricas del gateway en el puerto 29000 por reintentos y circuitos abiertos. El gateway reintenta una petición fallida hasta 5 veces por defecto, y abre el circuito de un servidor después de 10 fallos {{code}}. Un TTFT que sube con una tasa de acierto que cae significa que las peticiones ya no llegan al servidor que contiene su prefijo. Para una vista más amplia de gateways en producción, mira la lección sobre [AI gateways](phases/17-infrastructure-and-production/19-ai-gateways).

```takeaways
- Pon varios servidores SGLang detrás de sgl-model-gateway con la política cache_aware para tráfico de chat.
- Evita el data parallelism con round robin dentro del servidor para conversaciones multi-turna.
- Usa power_of_two o round_robin cuando los prompts no compartan ningún prefijo largo.
- Comprueba sglang:cache_hit_rate en los servidores, porque el árbol del gateway es una conjetura.
- Haz benchmark y fija el router y el motor juntos.
```

Sources: sgl-model-gateway/src/main.rs, sgl-model-gateway/src/policies/cache_aware.rs, sgl-model-gateway/Cargo.toml, python/sglang/srt/arg_groups/serving_hook.py (handle_load_balance_method), and python/sglang/srt/managers/data_parallel_controller.py, all at v0.5.22. Pull request #14312, issues #22095 and #10608. Jarvislabs, "Managed Endpoints", 2026-08-26. LMSYS, "SGLang v0.4", 2024-12-04.
