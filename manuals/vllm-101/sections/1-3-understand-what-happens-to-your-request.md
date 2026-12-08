# Entiende lo que le pasa a tu petición

> Una petición gasta una fase corta leyendo el prompt y una fase más larga escribiendo la respuesta, y cuatro números miden esas dos fases.

Enviaste una petición y la respuesta regresó, lenta al principio y luego token por token. Al terminar esta sección puedes nombrar las dos fases de una petición y los cuatro números que reporta cada benchmark de este manual.

**Nuestro resultado:** en nuestro DGX Spark, 64 usuarios obtuvieron ocho veces la salida de un usuario. Cada usuario esperó unas 7.5 veces más por cada token.

## Dos fases

**Prefill:** el paso que lee todo el prompt de una vez y escribe sus claves y sus valores en la caché KV. Un paso de prefill maneja muchos tokens de prompt, así que la GPU está ocupada con aritmética.

**Decode:** los pasos que escriben la respuesta, un token por petición por paso. Cada paso lee todos los pesos del modelo para hacer un token por cada petición activa. La GPU espera más por memoria que por aritmética.

vLLM no corre las dos fases como etapas separadas. Cada paso del scheduler tiene un presupuesto de tokens. Las peticiones activas reciben primero su siguiente token de decode. Luego el scheduler gasta el resto del presupuesto en tokens de prompt, en chunks. Un prompt largo puede tomar varios pasos. [La Parte 8](#s-why-one-token-budget-replaces-a-prefill-phase) explica por qué vLLM funciona así.

```figure
id: fig-1-3
kind: flow
title: una petición a través de tres procesos
claim: Una petición cruza tres procesos: el API server la tokeniza, el engine core la agenda, y un worker de GPU corre el modelo.
caption: Las flechas sólidas llevan la petición hacia adelante, las flechas discontinuas llevan ids de token de vuelta, y la flecha punteada es el stream de texto. Del código fuente de vLLM en v0.31.0.
```

## Cuatro números

| Número | Qué mide |Quién lo siente |
|---|---|---|
| TTFT, tiempo hasta el primer token | la espera desde la petición hasta el primer token, sobre todo tiempo de cola y prefill | el usuario que espera que empiece la respuesta |
| TPOT, tiempo por token de salida | el tiempo medio entre tokens después del primero | el usuario que lee una respuesta larga |
| ITL, latencia inter-token | cada intervalo entre dos tokens, así que su percentil 99 muestra las peores paradas | el usuario que ve el stream detenerse y arrancar |
| Rendimiento (throughput) | tokens de salida por segundo de todos los usuarios juntos | la persona que paga la GPU |

## Un servidor, dos cargas

Los números se intercambian entre sí a medida que crecen los usuarios. Aquí está nuestro DGX Spark sirviendo Qwen3-30B-A3B con vLLM 0.31.0, de un usuario a 64 usuarios a la vez.

| Usuarios a la vez | Mediana de TTFT | Mediana de TPOT | Tokens de salida por segundo |
|---|---|---|---|
| 1 | 257 ms | 32.3 ms | 29.5 |
| 64 | 965 ms | 243.8 ms | 239.3 |

Con 64 usuarios, el servidor escribió unos ocho veces más tokens por segundo. Cada usuario esperó casi cuatro veces más por el primer token, y cada token tomó más de siete veces más. Un servidor ocupado es más barato por token y más lento para cada usuario.

Cada página de ajuste de este manual mueve uno de estos cuatro números. Cada página dice qué número mueve y qué número cuesta.

```figure
id: fig-1-3b
kind: chart
title: un servidor, dos cargas
claim: En nuestro DGX Spark, 64 usuarios obtuvieron ocho veces la salida total de un usuario, y cada usuario esperó unas 7.5 veces más por cada token.
caption: Lee el gráfico izquierdo para el servidor y el derecho para un usuario. Las bandas van del valor más bajo al más alto de tres runs. De capture/gpu/summary/gb10.json.
```

```takeaways
- Reporta TTFT, TPOT, P99 ITL, y rendimiento juntos.
- Elige el número que sienten tus usuarios antes de ajustar.
```

Sources: vLLM documentation at v0.31.0 (docs/design/metrics.md, docs/configuration/optimization.md), capture/gpu/summary/gb10.json (load.vllm), capture/gpu/out-gb10/server-load-vllm.log.