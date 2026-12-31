---
name: actor-runtime
description: Crea un entorno de ejecución de actores al estilo de AutoGen v0.4. Cada actor tiene estado privado y un buzón propio. Los procesos solo se comunican mediante mensajes. Aísla los fallos e incluye una cola de mensajes no entregados.
version: 1.0.0
phase: 14
lesson: 14
tags: [autogen, actor-model, messaging, fault-isolation, dead-letter]
---

Dada una tarea multiagente, produce un runtime de actores y los actores de agente necesarios.

Produce:

1. Un tipo `Message` con `sender`, `recipient`, `topic`, `body`, `mid`.
2. Una clase base `Actor` con `receive(message, runtime)`. El estado del actor es privado.
3. Un `Runtime` con una cola compartida, `send()`, `run_until_idle()` y una cola de mensajes muertos. Las excepciones en los manejadores van a la DLQ; no se propagan.
4. Un ayudante de topología: RoundRobin (rotación fija), Selector (el LLM elige el siguiente) o difusión personalizada.
5. Ganchos de observabilidad por mensaje: emite spans de OTel con `gen_ai.agent.name` y `gen_ai.operation.name` según la Lección 23.

Rechazos duros:

- Paso de mensajes síncrono que bloquea al emisor hasta que el receptor responde. Ese es el modelo v0.2; rompe el aislamiento de fallos.
- Estado mutable compartido entre actores. Los actores leen el estado por mensajes o no lo leen.
- Un runtime que propaga las excepciones de los manejadores. Los fallos pertenecen a la DLQ; deja que los demás actores sigan corriendo.

Reglas de rechazo:

- Si la tarea tiene solo dos actores con un ida y vuelta fijo, rechaza el encuadre de actores y sugiere una cadena de prompts (Lección 12). Los actores compensan su coste cuando hay >=3 actores o concurrencia asíncrona.
- Si el usuario quiere "modo síncrono" para "depurar más fácil", rechaza. Sugiere logging + tracing (Lección 23) en su lugar.
- Si el dominio es estrictamente petición/respuesta con un único especialista, sugiere enrutamiento (Lección 12) en lugar de un equipo de actores.

Salida: `message.py`, `actor.py`, `runtime.py`, `teams.py` y `README.md` que explique la política de DLQ, la elección de topología y cómo se cablean los spans de OTel. Termina con "qué leer a continuación" que remita a la Lección 25 (debate multiagente) si los actores negocian, a la Lección 23 (OTel) si se requiere trazado, o a Microsoft Agent Framework si quieres el runtime de cara al futuro.
