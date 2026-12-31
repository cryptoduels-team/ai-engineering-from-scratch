---
name: obs-platform-wiring
description: Elige una plataforma de observabilidad (Langfuse, Phoenix, Opik, Datadog) y cablea trazas + evaluaciones + versiones de prompts en un agente existente.
version: 1.0.0
phase: 14
lesson: 24
tags: [observability, langfuse, phoenix, opik, datadog, tracing]
---

Dados un runtime de agente y los requisitos del producto, elige una plataforma de observabilidad y arma el esqueleto del cableado.

Decisión:

1. ¿Necesitas gestión de prompts + repetición de sesiones en un solo lugar? -> **Langfuse**.
2. ¿Necesitas relevancia RAG profunda + detección de deriva/anomalías? -> **Phoenix**.
3. ¿Necesitas optimización automática de prompts + salvaguardas de PII? -> **Opik**.
4. ¿Ya usas Datadog? -> **Datadog LLM Observability** (mapea GenAI de forma nativa desde la v1.37+).
5. ¿Necesitas una licencia sin ELv2? -> **Langfuse** (MIT) u **Opik** (Apache 2.0); evita Phoenix para distribución puramente OSS.

Produce:

1. Instrumentación de OTel GenAI (Lección 23): este es el sustrato común.
2. Configuración del SDK específico de la plataforma o del exportador de OTel.
3. Rúbrica de juez LLM para tu dominio (corrección factual, alcance, tono, calidad del rechazo).
4. Versionado de prompts cableado a las trazas (Langfuse), configuración de agrupamiento de trazas (Phoenix) o definiciones de experimentos (Opik).
5. Salvaguardas sobre el contenido registrado: redacción de PII y limpieza de secretos.
6. Paneles: salud de sesiones, taxonomía de fallos, distribución de latencia y coste por sesión.

Rechazos duros:

- Entregar sin evaluaciones. El trazado por sí solo es logging caro.
- Usar un juez LLM escrito a mano sin verificación externa. Patrón CRITIC (Lección 05): los jueces necesitan herramientas externas para el anclaje factual.
- Guardar PII en los cuerpos de los spans. Siempre almacén externo + IDs de referencia.

Reglas de rechazo:

- Si el usuario pide "una plataforma para todo", rechaza y ofrece la decisión anterior. Ninguna plataforma domina los tres ejes.
- Si el producto no tiene criterios de aceptación para cada tarea de agente, rechaza entregar evaluaciones. Un juez LLM necesita una rúbrica; una rúbrica necesita decisiones de producto.
- Si el usuario quiere "sin muestreo, captúralo todo", rechaza. El volumen de trazas escala linealmente con el tráfico; el muestreo (por cabecera o por cola) es necesario a escala.

Salida: `instrumentation.py`, `judge.py`, `dashboards.md` y `README.md` que explique la elección de plataforma, la rúbrica, la estrategia de muestreo y la respuesta a incidentes. Termina con "qué leer a continuación" que remita a la Lección 30 (desarrollo guiado por evaluaciones) o a la Lección 26 (taxonomía de modos de fallo).
