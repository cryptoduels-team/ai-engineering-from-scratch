# Usa especulación n-gram para trabajo que copia mucho

> La especulación n-gram no necesita draft model y paga cuando la respuesta copia el prompt, y apaga async scheduling.

Tus usuarios piden ediciones de documentos que envían. Al terminar esta sección puedes decidir cuándo la especulación n-gram le gana a un draft model.

**Nuestro resultado:** en nuestra L4, n-gram recortó el tiempo por token de 242 a 77 ms con un usuario. Fue con prompts random y salidas de 128 tokens.

## Enciéndelo

La especulación n-gram adivina los siguientes tokens desde texto que la petición ya contiene. Toma los últimos tokens de la salida y encuentra esos mismos tokens antes en la petición. Luego propone los tokens que vinieron después de ellos. El target model revisa después las adivinaciones en un solo paso, como explica [la página de speculative decoding](#s-how-speculative-decoding-checks-drafts).

No necesita draft model, así que no usa memoria de GPU extra para pesos. Arranca el servidor con una config especulativa:

```bash
vllm serve Qwen/Qwen3-8B \
  --speculative-config '{"method": "ngram", "num_speculative_tokens": 3, "prompt_lookup_max": 4}'
```

`num_speculative_tokens` es el número de adivinaciones en cada paso. `prompt_lookup_max` es la secuencia más larga de tokens que el proposer intenta emparejar. Nuestras ejecuciones usaron estos dos valores.

## Conoce cuándo paga

El proposer solo puede adivinar texto que ya aparece en la petición. El trabajo que copia el prompt le da muchos emparejamientos:

- una edición de un documento que envía el usuario
- un resumen que cita la fuente
- un cambio de código que conserva la mayoría de las líneas
- la extracción de campos de una entrada larga

El chat abierto copia poco. Para ese trabajo, la mayoría de las adivinaciones fallan, y cada paso escribe un token, como lo haría sin especulación.

## Ve lo que muestra nuestra ejecución

**Medimos** el tiempo por token con y sin especulación n-gram en [la sesión de GPU compartida](#l4-sessions) de nuestro nodo L4. Usamos `Qwen/Qwen3-8B` el 2026-10-22. Esa GPU tenía un pool de 2,928 tokens, así que probamos 1 y 4 usuarios con dos semillas cada uno. Los prompts vinieron del dataset random de la herramienta de benchmark, con 512 tokens de entrada y 128 tokens de salida.

```figure
id: fig-4-2
kind: chart
title: el tiempo por token con especulación n-gram
claim: En nuestra L4, n-gram recortó el tiempo mediano por token a cerca de un tercio con un usuario y al 37 por ciento con cuatro.
caption: Cada barra es la mediana de dos runs. Más bajo es más rápido. De capture/gpu/summary/l4-gpu1.json.
```

| Usuarios, sesión L4 de GPU compartida | TPOT mediano, sin / n-gram | Salida tok/s, sin / n-gram | P99 ITL, sin / n-gram | Clock SM mediano, sin / n-gram |
|---|---|---|---|---|
| 1 | 241.7 / 76.6 ms | 3.98 / 7.39 | 274 / 284 ms | 375 / 413 MHz |
| 4 | 272.6 / 101.3 ms | 13.02 / 19.22 | 290 / 1,691 ms | 428 / 443 MHz |

La GPU corrió a 375 a 443 MHz, muy lejos de su clock completo, porque la GPU se comparte y hace throttle. Los tiempos son lentos por esa razón. Lee la razón entre las dos columnas, no los tiempos absolutos. Las ejecuciones de n-gram tuvieron un clock alrededor de 10 por ciento más alto, poco junto a la ganancia por tres.

Con un usuario, la salida subió un 86 por ciento. Con cuatro usuarios subió un 48 por ciento, y la peor brecha entre tokens creció de 290 a 1,691 ms. No rastreamos la causa de esa brecha.

No registramos los contadores de acceptance, así que no podemos decir cuántas adivinaciones matchearon. Trata nuestra ganancia como un resultado solo para prompts random y salidas de 128 tokens. En tus propios prompts, la ganancia depende de cuánto copia la salida la entrada.

Otro equipo reporta el mismo límite, y no lo medimos nosotros. El paper "Speculative Decoding: Performance or Illusion?", publicado a fines de 2025, estudió la especulación en vLLM. Encontró que la acceptance length cambia mucho entre peticiones y entre datasets. Nuestra propia ejecución también muestra que una mediana más baja puede esconder una cola peor. Con cuatro usuarios el tiempo mediano por token cayó, y el P99 ITL subió.

## Conoce lo que cuesta

- La especulación n-gram apaga async scheduling, con solo un warning en el log. [La página de async scheduling](#s-leave-async-scheduling-on) lista los métodos que hacen esto.
- Corre en el model runner anterior, no en Model Runner V2.

## Comprueba la ganancia en tus prompts

Corre una muestra de tu propio tráfico con y sin la config. Conserva tus longitudes de salida reales, y no uses `--ignore-eos`. Compara el TPOT mediano, el P99 ITL, y el P99 TTFT, no solo la mediana. Luego lee dos contadores de `/metrics`:

```bash
curl -s http://localhost:8000/metrics | grep -E "spec_decode_num_(draft|accepted)_tokens"
```

Divide los tokens aceptados entre los tokens de draft. Una proporción alta significa que tu salida copia el prompt y el método paga. Una proporción baja significa que un draft model como EAGLE3 es la mejor prueba.

```takeaways
- Prueba especulación n-gram para ediciones, citas, cambios de código, y extracción.
- Mide la acceptance rate y el P99 ITL en tus propios prompts.
- Lee el log por el warning de que async scheduling está apagado.
```

Sources: capture/gpu/summary/l4-gpu1.json (load.vllm-fast-b, load.vllm-ngram), the vLLM source at v0.31.0 (vllm/config/vllm.py, vllm/v1/spec_decode/), vLLM documentation at v0.31.0 (docs/features/speculative_decoding), Speculative Decoding: Performance or Illusion? (arXiv 2601.11580).
