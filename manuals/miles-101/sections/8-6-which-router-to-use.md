# Qué router usar

> El router reparte las peticiones de rollout entre los motores, y la elección importa cuando ejecutas más de un motor o muchos turnos.

Cada petición de rollout pasa por un router antes de llegar a un motor. En una GPU con un motor, el router tiene un solo lugar al que enviar cada petición. Con muchos motores, o con sesiones de agente, a dónde envía una petición decide cuánto reutilizan los motores sus cachés.

Al terminar esta sección puedes explicar qué hace el router en una ejecución de Miles, y cuándo cambiarlo.

## Los dos routers

| Router | Cómo seleccionarlo | Enruta por | Notas |
|---|---|---|---|
| Router de SGLang, un servicio en Rust | el por defecto | tokens | soporta split de prefill y decode |
| Router de Miles, un servicio en Python | `--use-miles-router` | peticiones de texto, cada una al motor con menos solicitudes abiertas | sin split de prefill y decode, y marca un motor no sano después de 3 comprobaciones fallidas por defecto |

Miles inicia un router por cada modelo de la ejecución, sin GPU propia. Desde la release v0.1.1, Miles siempre inicia su propio router, y no puedes apuntar una ejecución a un router que hayas iniciado tú.

El router SGLang por defecto viene de una compilación que el equipo de Miles mantiene para Miles. Esa compilación pasa los campos de RL a través del router al motor y de vuelta. Dos ejemplos son el conjunto de tokens muestreado para el sampling replay y las log probabilidades principales.

Nuestras ejecuciones usaron el router por defecto. La línea de lanzamiento en nuestros logs lo muestra:

```listing
title: el router que iniciaron nuestros runs
source: capture/gpu/out-gb10/router-launch.txt
lang: text
note: Una línea del log del run e6a-base.
---
sglang_router.launch_router --log-level warn --prometheus-port 20036 --request-timeout-secs 14400 --host 172.17.0.3 --port 20034
```

## Enrutamiento para sesiones de agente

Con `--use-session-server`, el router mantiene cada turno de una conversación en el mismo motor. Cada turno reutiliza entonces la caché de los turnos anteriores. Miles define la política de enrutamiento para este caso solo.

Con paralelismo de datos de atención en los motores, Miles hace que el router sea consciente de los ranks de paralelismo de datos. El router puede entonces elegir un rank dentro de un motor.

## Cuándo cambiar el router

- En un motor, conserva el por defecto. No hay nada que balancear.
- Con muchos motores y prompts de un solo turno, conserva el por defecto.
- Con sesiones de agente, activa el session server, y deja que Miles defina la política.
- Usa el router de Miles solo cuando necesites enviar peticiones de texto. No puede enrutar split de prefill y decode.

Cuando las peticiones fallan, lee el log del router junto al log del motor. Una petición que falla en el router nunca llega a un motor.

```takeaways
- Conserva el router SGLang por defecto en un motor y para prompts de un solo turno.
- Usa el session server para agentes, así que cada conversación se queda en un motor.
- Lee el log del router cuando las peticiones fallan antes de llegar a un motor.
```

Sources: Miles router arguments, router specification, and session server settings at main 08752a12; Miles release notes v0.1.1; the Miles router build repository; capture/gpu/out-gb10/router-launch.txt.