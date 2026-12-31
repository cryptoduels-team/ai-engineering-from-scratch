---
id: two-clients-two-numbers
title: Two clients, two numbers, one server
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, ml-depth]
tags: [benchmark, client, temperature, methodology, ttft, throughput]
minutes: 25
lessons: [phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [vllm-101#s-benchmark-your-server-in-15-minutes, sglang-101#s-sglang-benchmark-serving]
practice: []
cheatsheet: [inference-load-testing]
related: [scenarios/prefix-cache-inflated-benchmark, scenarios/thermal-throttle-voided-ab-test]
updated: 2026-11-03
system:
  version: vLLM 0.31.0, measured by the SGLang 0.5.22 client and by vllm bench serve
  model: Qwen/Qwen3-0.6B
  hardware: la segunda L4 compartida de un nodo de dos GPU, con throttling pero estable entre 420 y 495 MHz
source:
  - manuals/vllm-101/capture/gpu/out-l4/bench-client-bias.txt
  - manuals/vllm-101/sections/5-1-benchmark-your-server-in-15-minutes.md
  - manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md
---

## Situación

Dos engineers evalúan un servidor vLLM que sirve `Qwen/Qwen3-0.6B` en una L4 compartida, para un reporte que decide si el equipo mantiene el engine. El primero usa el benchmark client de SGLang a temperature 0.7, la temperature del producto, y archiva una espera mediana de 1,212 ms por el primer token con 16 usuarios y 331 tokens de salida cada segundo con 64 usuarios. El segundo usa `vllm bench serve` a temperature 0 y archiva 1,027 ms y 379 tokens de salida cada segundo en ese servidor.

El primer engineer concluye que el servidor retrocedió entre las dos sesiones y pide un rollback de la última imagen. El segundo dice que el primer client está roto. Un tercer compañero corrió los tres clients, el client de SGLang y las dos versiones del client de vLLM, contra un servidor en rondas intercaladas, y te entrega la salida.

## Evidencia

- [un servidor, tres clients, y las reglas de la corrida](evidence/one-server-three-clients.txt)
- [TTFT mediano en ms desde tres clients a dos temperatures](evidence/first-token-by-client.txt)
- [tokens de output por segundo desde tres clients](evidence/throughput-by-client.txt)
- [los cuatro hallazgos escritos debajo de las tablas](evidence/what-the-run-showed.txt)
- [cómo el manual de SGLang lee la misma tabla](evidence/report-the-client.txt)
- [los cuatro errores que hacen que dos corridas discrepen](evidence/the-four-mistakes.txt)

## Preguntas

1. Antes de leer cualquier tabla, lista lo que difería entre los dos filings aparte del servidor.
2. ¿Qué celdas de la tabla de TTFT aíslan al client, y cuál es el tamaño del efecto del client?
3. ¿Qué celdas aíslan la temperature, y qué métrica mueve más la temperature?
4. ¿Por qué una ronda con un usuario no cuenta contra el hallazgo de rendimiento?
5. Los dos clients envían prompts diferentes. ¿Por qué eso es un confound aquí y no una causa?
6. Escribe la regla de benchmark que habría prevenido esta disputa, en cuatro líneas.

## Recorrido

1. **Lista las variables primero.** Los dos filings difieren en el client, el dataset del que el client dibuja, la temperature y la sesión, y por tanto en el clock y el estado de la caché. El servidor es la única cosa que comparten. Una discrepancia de este tamaño tiene cuatro causas candidatas antes de que el servidor sea una de ellas.
2. **Lee el setup.** La ejecución del tercer compañero mantiene fijas cuatro de esas variables. Un servidor. El clock se sentó entre 420 y 495 MHz para cada ejecución, throttled pero estable, así que el clock no puede separar a los clients. La prefix cache fue flushada antes de cada ejecución. Dos rondas, intercaladas por client, para que el drift sobre la sesión pegue igual a cada client. Cada ejecución envió 512 tokens de entrada y 128 de salida con semilla 1 e ignoró el end token.
3. **Aísla al client en la tabla de TTFT.** Compara celdas a la misma temperature a través de las columnas. Con un usuario y temperature 0, el client de SGLang leyó 154 y 164 ms, `vllm bench` 149 y 150, y su versión Rust 144 y 144. Con 16 usuarios: 1,077 y 1,045 contra 1,033 y 1,027. Con 64 usuarios: 1,688 y 1,838 contra 1,624 y 1,667. El client de SGLang lee un primer token más alto en cada celda. Los dos clients de vLLM concuerdan entre sí dentro del ruido, lo que pone el piso de ruido en unos pocos milisegundos con un usuario y decenas con 64.
4. **Aísla la temperature.** Compara filas con el mismo client. Para el client de SGLang con 16 usuarios, temperature 0.7 leyó 1,212 y 1,089 ms contra 1,077 y 1,045 a 0. Las notas debajo de las tablas dan la métrica que la temperature mueve más: el TPOT mediano fue unos 10 a 13 percent más alto con un usuario, 34 ms contra 30, y 3 a 6 percent más alto con 16 y 64 usuarios. El rendimiento fue 3 a 10 percent más bajo. Sampling le cuesta al servidor un kernel por token, y el client no paga nada por eso, así que el servidor es más lento a 0.7 por eso mismo en esta tarjeta.
5. **Lee la tabla de rendimiento con su outlier.** Con 16 usuarios el client de SGLang leyó 218 y 216 tokens por segundo contra 222 y 222. Con 64 usuarios, 359 y 348 contra 379 y 377. Con un usuario, una ronda de SGLang leyó 39.9 contra unos 32 por cada otra ronda. Una ronda de dos no puede sostenerse como un hallazgo, así que las notas no dan un gap de rendimiento con un usuario. El gap con 16 y 64 usuarios es 2 a 8 percent, y el gap de TTFT es 3 a 10 percent.
6. **Nombra el confound.** El client de SGLang dibujó sus prompts desde `random-ids`, y `vllm bench` desde `random`. Los dos clients enviaron por tanto sets de tokens diferentes, y parte de un gap de unos pocos percent puede ser los prompts, no el código del client. La ejecución no puede partir esos dos, así que reporta el efecto de client combinado y nombra el confound. Una causa necesitaría los mismos prompts a través de ambos clients.
7. **Junta los dos filings.** El primer filing es el client de SGLang a 0.7. El segundo es `vllm bench` a 0. El gap entre ellos es el efecto del client más el efecto de la temperature, medidos en días diferentes sin registro de clock compartido. Nada en él apunta a la imagen.

## Resolución

Ningún regression y ningún client roto. Los dos reportes midieron dos métodos. En este servidor, el client de SGLang lee un TTFT mediano 3 a 10 percent más alto y un output 2 a 8 percent más bajo que `vllm bench serve` con 16 y 64 usuarios, con un confound de prompts dentro de ese gap, y temperature 0.7 agrega 10 a 13 percent al tiempo por token con un usuario contra temperature 0. Los dos clients de vLLM concordaron dentro del ruido, que es el tamaño de una diferencia real en esta tarjeta.

El rollback se cancela. La regla del equipo tiene cuatro líneas: un client, un dataset y una temperature, escritos al lado de cada número; rondas intercaladas, al menos dos; un cache flush antes de cada ejecución; y el SM clock registrado, porque la única razón por la que esta comparación sostuvo es que el clock se quedó en 420 a 495 MHz todo el tiempo. Un reporte futuro que use un client o una temperature diferente es un nuevo baseline, no una comparación.

## Desvíos

- "El servidor retrocedió, haz rollback de la imagen." Los dos filings cambiaron el client y la temperature al mismo tiempo, en sesiones diferentes. La ejecución controlada muestra que esas dos solas explican un gap de este tamaño.
- "El client de SGLang está roto, porque lee un servidor más lento." Ambos clients de vLLM también leen un servidor más lento a 0.7 que a 0, y el offset del client de SGLang es 3 a 10 percent con un confound de prompts dentro. Un client que lee unos pocos percent más alto es una regla diferente, no una equivocada.
- "Promedia los dos filings." Midien cosas diferentes. Un promedio de una ejecución a 0.7 y una a 0 es un número para una temperature que nadie sirve.
- "Corre con un usuario, donde los números están más apretados." Con un usuario una ronda de SGLang leyó 39.9 tokens por segundo contra unos 32 por cada otra ronda. Las cargas pequeñas no son inmunes a outliers, y un outlier solo voltea una celda de dos rondas.

## Generaliza

Un número de benchmark es una propiedad de todo el método, no del servidor. Dos números son comparables solo cuando cada parte del método que no es la cosa bajo test se queda fija: el client, el dataset, las settings de sampling, el estado de la caché, el clock y el orden de las ejecuciones. Cuando dos reportes discrepan, lista lo que difería antes de culpar al sistema, y mide el tamaño de cada diferencia con una ejecución que cambia una cosa a la vez.

## Enseñado en

El manual de vLLM compara los tres clients en [la página de benchmark](../../../manuals/vllm-101/sections/5-1-benchmark-your-server-in-15-minutes.md#usa-el-client-de-vllm), el manual de SGLang lee la misma tabla en [su página de benchmark](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md#compara-dos-clients-en-un-servidor), y [la lección de load testing](../../../phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md) explica por qué el harness cambia el número.