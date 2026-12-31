# Por qué un framework de RL es dueño de un motor de inferencia

> RL necesita generación rápida y probabilidades exactas de los mismos pesos, y un motor bajo el control del entrenador da ambas.

El aprendizaje por refuerzo sobre un modelo de lenguaje pasa la mayor parte de su tiempo generando texto. Una biblioteca de entrenamiento puede generar, pero lento: una secuencia a la vez, sin cache compartida. Un motor de inferencia genera rápido, pero fue construido para servir usuarios, no para concordar con un entrenador.

Al terminar esta sección puedes explicar por qué Miles corre su propio motor de inferencia. También puedes nombrar las cinco formas de discrepar.

Miles pone un motor SGLang bajo el control del entrenador. Esta página explica por qué, y lo que ese control tiene que cubrir. La guía Inside Miles recorre un paso de inicio a fin, así que esta página se queda con las razones.

## Qué pide RL del motor

Un paso GRPO genera muchas respuestas para cada prompt. Nuestras ejecuciones generaron 8 respuestas para cada uno de 32 prompts, 256 respuestas por paso. Tres cosas hacen eso rápido:

- **Batching.** El motor corre cientos de secuencias en una sola pasada.
- **Una cache de prompt compartida.** Las 8 respuestas de un prompt comparten el mismo prompt, así que el motor puede computarlo una vez y reusarlo.
- **Las respuestas cortas terminan antes.** Una respuesta terminada sale del batch, y su memoria pasa a la siguiente.

Una biblioteca de entrenamiento no está construida para esto. Así que un framework de RL al que le importa la velocidad necesita un motor real.

## Qué debe hacer el motor para RL

Un motor de serving nunca cambia sus pesos mientras corre. Un motor de RL debe:

- Tomar pesos nuevos después de cada paso de entrenamiento, en segundos.
- Devolver su memoria mientras el entrenador corre en la misma GPU, y tomarla de vuelta después.
- Pausar o detener las peticiones que aún corren cuando cambian los pesos.
- Devolver la log probabilidad de cada token que muestreó.

Cada uno de estos necesita un hook dentro del motor. Por eso Miles corre una compilación de SGLang con parches, y por eso el SGLang dentro de la imagen no es un release normal.

## Cinco formas en que los dos lados discrepan

GRPO asume que el entrenador y el motor concuerdan en la probabilidad de cada token muestreado. Pueden discrepar de cinco formas:

| Fuente | Qué pasa | Qué ofrece Miles |
|---|---|---|
| Tokens | el texto se convierte en tokens de forma distinta en cada lado, a menudo entre turns de agente | el session server, que pasa tokens y no texto |
| Routing | un router MoE elige expertos distintos en cada lado | routing replay |
| Sampling | con top-p o top-k, el motor muestrea desde un conjunto reducido de tokens, y el entrenador puntúa sobre el vocabulario completo | sampling replay |
| Números | kernels distintos suman en distinto orden, o un lado usa menor precisión | correcciones de importance sampling, modo true on-policy |
| Staleness | una muestra vino de pesos más antiguos que los que tiene ahora el entrenador | límites a la edad de las muestras, y correcciones |

La mayoría de nuestras ejecuciones en un solo GB10 tenían solo la fuente de números. Una ejecución muestreó con top-p y top-k, así que también tenía la fuente de sampling. En nuestras ejecuciones de Qwen3-0.6B, la brecha se mantuvo en 0.013 a 0.016 por token. [La sección 8.2](#s-the-correction-methods) empareja cada corrección con su fuente.

Nuestra opinión: lo que más difícil hace a un framework de RL no es la función de loss. Es mantener estas cinco fuentes pequeñas y medidas mientras el motor corre a plena velocidad.

```takeaways
- RL necesita un motor real por velocidad, y el motor necesita hooks de RL para pesos, memoria y probabilidades.
- El entrenador y el motor discrepan por tokens, routing, sampling, números y staleness.
- Mide la brecha primero, luego elige la corrección que concuerda con su fuente.
```

Sources: Miles architecture documentation, inference controller, and session server at main 08752a12; capture/gpu/summary/miles-gb10-lab.json; capture/gpu/miles_grpo.py.