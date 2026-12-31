---
id: disaggregated-benchmark-false-success
title: A split benchmark that counted failures as wins
card: scenarios
kind: incident
level: 3
roles: [inference-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, design-review]
tags: [disaggregation, benchmark, kv-transfer, retokenized, false-success, router]
minutes: 20
lessons: [phases/17-infrastructure-and-production/22-load-testing-llm-apis]
manuals: [sglang-101#s-prefill-decode-disaggregation, sglang-101#s-sglang-benchmark-serving, sglang-101#s-sgl-model-gateway, vllm-101#s-split-prefill-and-decode]
practice: []
cheatsheet: [async-disaggregated-inference, inference-load-testing]
related: [scenarios/prefix-cache-inflated-benchmark]
updated: 2026-11-03
system:
  version: SGLang 0.5.22 with the mooncake_tcp transfer backend
  model: Qwen/Qwen3-8B
  hardware: dos L4 en un nodo, la segunda compartida con otro equipo
source:
  - manuals/sglang-101/capture/gpu/incidents/l4-pd-mooncake-tcp-queue.txt
  - manuals/sglang-101/capture/gpu/incidents/l4-pd-summary-lines.txt
  - manuals/sglang-101/capture/gpu/out-l4/bench-pd-swap.txt
  - manuals/sglang-101/sections/6-3-prefill-decode-disaggregation.md
---

## Situación

Un equipo quiere evitar que los prompts largos pausen los flujos de otros usuarios, así que parte `Qwen/Qwen3-8B` en un servidor de prefill en la primera L4 y un servidor de decode en la segunda L4, detrás del router. Las dos tarjetas no tienen RDMA, así que la cache KV se mueve por TCP. La segunda tarjeta también ejecuta los pods de otro equipo.

Ejecutan el sweep de fixed rate a través del router. A un fixed rate de 8 por segundo, el summary imprime 240 requests exitosas de 240 y throughput de salida de 751.85 tokens por segundo, más alto que los 728.61 de su mejor servidor simple a la misma rate. El slide está listo. Un reviewer lee el summary una vez más y se detiene en una línea: el tiempo medio al primer token es 0.00 ms.

## Evidencia

- [el backend de transferencia y los dos pools KV al arrancar](evidence/two-pools.txt)
- [el servidor de decode espera, la cola de transferencia se llena, la sesión muere](evidence/queue-fills.txt)
- [el conteo de transferencias fallidas y el summary del benchmark a 8 requests por segundo](evidence/the-summary-that-lied.txt)
- [las líneas de summary del sweep con prefill en la tarjeta completa y decode en la compartida](evidence/sweep-summary-lines.txt)
- [el mismo sweep con los roles intercambiados](evidence/the-swap.txt)

## Preguntas

1. Lee las dos líneas de pool. ¿Qué asimetría describen, y qué le hacen a una solicitud que prefillea en una tarjeta y decodifica en la otra?
2. La línea de decode muestra 2 requests corriendo y 19 pre-asignados. ¿Qué espera el servidor de decode, y qué se acumula del lado de prefill mientras espera?
3. Después de que la sesión falló, cada solicitud posterior aún contó como éxito. ¿Cómo puede un router devolver un 200 sin texto, y cuáles dos números del summary lo delatan?
4. El split intercambiado funcionó hasta 8 usuarios y perdió texto desde 16. ¿Qué dice eso sobre dónde aprieta el pool pequeño?
5. Escribe la regla que tu kit de benchmark aplica antes de imprimir un número de rendimiento.
6. ¿Cuándo vale la pena un split prefill-decode con sus nuevos modos de fallo, y qué medición debe existir antes de mantener uno?

## Recorrido

Empieza por los pools. El servidor de prefill asignó una caché KV de 24,094 tokens, y el servidor de decode, en la tarjeta compartida, asignó 2,925 tokens. Un request prefillea en el pool grande y luego debe encontrar espacio en el pequeño. El pool de decode sostiene unos cuatro requests de nuestro tamaño a la vez, así que casi cada solicitud que el lado de prefill termina tiene que esperar memoria de decode.

El segundo listado muestra la espera. El servidor de decode corría 2 requests, con 19 más pre-asignados esperando memoria. Prefill seguía produciendo caches KV para ellos, y el lane de transferencia TCP hacia decode se llenó: el log cuenta 4,096 rechazos por cola llena. Unos tres minutos dentro del sweep la sesión de transferencia falló. Cada transferencia después de eso también falló, desde ambos lados: prefill no podía enviar su chunk KV, y decode no podía obtener la caché de una instancia de prefill que creía muerta. La sesión nunca volvió.

El tercer listado es la parte peligrosa. El log de prefill contiene 2,902 fallos de transferencia, y el benchmark aún cuenta cada uno de sus 240 requests como éxito a esa rate, con 30,720 tokens generados. Dos números lo delatan. El conteo de tokens retokenized es 0, así que no volvió texto para que el client contara. El TTFT medio es 0.00 ms, porque nunca llegó ningún primer token. El router devolvió 200 por un request cuyo decode nunca corrió, y el client contó la longitud de salida solicitada como generada. Así es como un throughput de 751.85 salió de un servidor que no escribió nada.

Las líneas de summary del sweep muestran que el split falló temprano en cada carga. Con 2 usuarios solo 512 de 2,048 tokens generados volvieron como texto, y con 4 usuarios ninguno, mientras el rendimiento impreso saltó a 2,516.97. El sweep de fixed rate perdió la mayor parte de su texto desde 0.5 requests por segundo. El split intercambiado, con decode en la tarjeta completa y prefill en la compartida, funcionó de 1 a 8 usuarios con cada token retokenized. Con 16 usuarios 2,048 de 8,192 tokens volvieron como texto, y con 32 usuarios ninguno, mientras el rendimiento impreso aún leía 333.41. Así que el pool pequeño rompe el split en el lado en que esté, solo más tarde cuando está del lado de prefill.

## Resolución

No hay resultado medido para el split bajo carga en esta pareja de tarjetas, y el equipo no debe afirmar uno. La sesión de transferencia entre los dos servidores falló bajo los pools asimétricos y no se recuperó, y el router luego contó respuestas vacías como éxitos.

Siguen tres arreglos. Primero, el kit de benchmark rechaza cualquier corrida en la que cada solicitud tenga un tiempo al primer token de 0, y reporta `Total generated tokens (retokenized)` junto al conteo generado en cada summary. Segundo, un split necesita dos pools de un tamaño que matchee el tráfico, lo que la tarjeta compartida no podía dar, y las métricas `sglang:num_transfer_failed_reqs_total` y `sglang:num_bootstrap_failed_reqs_total` deben mantenerse planas durante la ejecución. Tercero, el equipo vuelve a un servidor, mide la latencia inter-token cuando llegan prompts largos, y solo parte si esa medición muestra interferencia de prefill que las copias data-parallel detrás del gateway no pueden quitar.

## Desvíos

- "El split dio 751.85 tokens por segundo, más que el servidor simple." El conteo de tokens retokenized era 0. El rendimiento contó tokens que el client pidió, no tokens que llegaron.
- "240 requests exitosas de 240 significa que el router y ambos servidores están saludables." El router devolvió 200 por requests cuya transferencia había fallado. Solo el conteo retokenized y el tiempo al primer token muestran que el texto estaba vacío.
- "Sube el tamaño de la cola de transferencia para que el lane no rechace." El lane se llenó porque decode solo podía sostener dos solicitudes en un pool de 2,925 tokens. Una cola más grande atrasa el mismo fallo.
- "Dale la tarjeta completa a decode, entonces el split funciona." El split intercambiado perdió texto desde 16 usuarios y todo a 32. El pool pequeño rompe el split en cualquier lado, solo a una carga diferente.
- "Añade un quinto chequeo después, el slide vence." Un número de rendimiento de una ejecución sin texto no es tardío, es errado. La regla de aceptación va en el kit antes del primer slide.

## Generaliza

Un pipeline de dos servicios puede reportar éxito en la frontera mientras el trabajo nunca ocurrió, porque el componente que responde al client no es el componente que falló. Cada summary de benchmark necesita un chequeo de que la salida existe, no solo de que el request volvió, y cada arquitectura de split necesita una referencia de servidor simple y un contador de fallos de transferencia antes de que su número signifique algo.

## Enseñado en

El manual de SGLang registra ambos splits en [la página de disaggregation](../../../manuals/sglang-101/sections/6-3-prefill-decode-disaggregation.md), da el client de benchmark en [la página de benchmark](../../../manuals/sglang-101/sections/5-1-sglang-benchmark-serving.md) y el router en [la página del gateway](../../../manuals/sglang-101/sections/6-4-sgl-model-gateway.md), el manual de vLLM cubre el mismo split en [su página de prefill and decode](../../../manuals/vllm-101/sections/6-3-split-prefill-and-decode.md), y [la lección de load testing](../../../phases/17-infrastructure-and-production/22-load-testing-llm-apis/docs/en.md) explica por qué un client puede mentir.