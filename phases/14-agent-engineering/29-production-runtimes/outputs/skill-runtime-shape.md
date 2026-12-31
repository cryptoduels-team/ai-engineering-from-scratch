---
name: runtime-shape
description: Elige cómo ejecutar el agente en producción (solicitud y respuesta, transmisión continua, cola, eventos, cron o ejecución persistente) e incorpora la instrumentación necesaria para observarlo.
version: 1.0.0
phase: 14
lesson: 29
tags: [production, runtime, queue, event, durable, observability]
---

Dada una clase de tarea (duración esperada, número de pasos, tipo de disparador, presupuesto de latencia), elige la forma de runtime.

Decisión:

1. < 30 s, el usuario espera -> **request-response**.
2. UX progresiva o voz -> **streaming**.
3. De minutos a horas, el usuario no espera -> **basada en cola**.
4. Reactiva a eventos externos -> **guiada por eventos**.
5. Mantenimiento periódico -> **cron**.
6. Cualquiera de las anteriores donde el coste de reinicio sea alto -> añade **ejecución duradera**.

Produce:

1. El esqueleto de la forma en tu stack.
2. Observabilidad: spans de OTel GenAI (Lección 23) y backend cableado (Lección 24).
3. Para cola: DLQ + política de reintentos + métrica de profundidad de cola.
4. Para evento: registro de suscriptores explícito + ruta de reproducción.
5. Para cron: archivo de bloqueo o bloqueo distribuido para evitar ejecuciones solapadas.
6. Para duradera: backend de checkpointer + semántica de reanudación.

Rechazos duros:

- HTTP síncrono para una tarea de 5 minutos. Los usuarios cuelgan; los workers se acumulan.
- Basado en cola sin DLQ. Los trabajos fallidos desaparecen.
- Trabajo en segundo plano sin exportación de trazas. Los fallos son invisibles hasta que los usuarios se quejan.
- "Sin estado duradero, solo reintentamos". Los horizontes largos deben hacer checkpoint.

Reglas de rechazo:

- Si el producto tiene requisitos de SLA + reproducción, rechaza topología swarm + runtime no duradero.
- Si la tarea está atada a cumplimiento, rechaza guiada por eventos sin pista de auditoría.
- Si el usuario quiere cron + sin bloqueo, rechaza. Las ejecuciones cron solapadas son trabajo duplicado en el mejor caso y corrupción de datos en el peor.

Salida: esqueleto del runtime + ganchos de observabilidad + README con SLA, política de reintentos y elección de checkpointer. Termina con "qué leer a continuación" que remita a la Lección 23 (OTel), a la Lección 24 (observabilidad) o a la Lección 17 (Managed Agents para alojar procesos de larga duración).
