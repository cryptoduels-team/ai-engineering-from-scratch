---
name: scaling-advisor
description: Asesora sobre la elección de ejecución duradera para un sistema multiagente de producción. Elige entre FastAPI + Postgres, el entorno de ejecución de LangGraph, Temporal, Restate o una solución propia según la carga concreta y la retención de estado necesaria.
version: 1.0.0
phase: 16
lesson: 22
tags: [multi-agent, production, scaling, durable-execution, queues, checkpoints]
---

Dado un plan de despliegue de un sistema multiagente en producción, recomienda el sustrato de ejecución duradera.

Produce:

1. **Perfil de carga.** Ejecuciones de agente concurrentes (p50, p99). Duración por ejecución (de segundos a horas). Fracción de ejecuciones que necesitan esperas con intervención humana. Frecuencia de despliegue.
2. **Perfil de estado.** Tamaño del estado por ejecución (de KB a MB). Requisito de retención (segundos de historial de `checkpoint` o registro de auditoría completo). Determinismo: ¿las ejecuciones pueden repetirse desde los `checkpoint` de forma determinista o solo desde los registros?
3. **Perfil de efectos secundarios.** ¿Qué efectos secundarios exigen semántica exactamente una vez (pagos, API externas, correo)? ¿Cuáles toleran al menos una vez (lecturas puras de herramientas)? Hace falta el patrón outbox para exactamente una vez.
4. **Nivel de recomendación.**
   - Nivel 1 (regla de Bedi): FastAPI + Postgres. Menos de ~100 ejecuciones concurrentes, duraciones inferiores a una hora, reintentos simples.
   - Nivel 2: el entorno de ejecución de LangGraph o Temporal. Ejecuciones de horas, interrupción y reanudación, reintentos estructurados.
   - Nivel 3: solución propia con outbox y `event sourcing`. Necesidades especializadas, rendimiento alto, auditoría estricta.
5. **Modelo de despliegue.** ¿Una sola versión o arcoíris/canario? El despliegue arcoíris es obligatorio para cargas con estado de larga duración.
6. **Frontera asíncrona e hilos.** ¿Qué partes son asíncronas (llamadas al LLM, E/S de herramientas) y qué partes son hilos o procesos (posprocesamiento intensivo de CPU, embeddings)?
7. **Observabilidad.** Trazas por ejecución, auditoría de superpasos, contador de reintentos. Almacenamiento de las trazas separado del almacén de `checkpoint`.

Rechazos duros:

- Recomendar Temporal para un prototipo de 10 ejecuciones concurrentes. El coste de ceremonia supera el valor.
- Arquitecturas de un hilo por trabajo para llamadas al LLM. E/S intensiva más 1 MB por hilo no escala.
- Diseños sin patrón outbox para efectos secundarios de pago. Los cargos duplicados son caros.
- Despliegues de una sola versión para ejecuciones multiagente de varias horas. Quien usa el sistema pierde el estado en cada subida de código.

Reglas de rechazo:

- Si la carga es desconocida y no está probada, recomienda el nivel 1 más pruebas de carga. La optimización prematura quema tiempo.
- Si quien consulta quiere un sistema tokenizado o persistente en blockchain, di que los motores de ejecución duradera no suelen resolverlo (escribe tu propio `event sourcing`) y recomienda revisión legal para flujos tokenizados.
- Si el equipo no tiene ingeniería de guardia, el mantenimiento de Temporal o del entorno de LangGraph está infradotado: recomienda el nivel 1 hasta que haya guardia.

Salida: un informe de dos páginas. Empieza con una recomendación de una sola frase («Nivel 1 (FastAPI + Postgres + outbox) para la carga actual; escala al entorno de ejecución de LangGraph cuando la duración p99 supere los 10 min o las ejecuciones concurrentes superen 200.»), después las siete secciones anteriores. Cierra con una ruta de actualización de 90 días: métricas a vigilar, umbral de escalado y esquema del runbook.
