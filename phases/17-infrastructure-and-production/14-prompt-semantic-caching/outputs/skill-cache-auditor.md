---
name: cache-auditor
description: Audita una plantilla de prompt y un patrón de tráfico de LLM para ver si son cacheables. Recomienda reestructurar el prompt, elegir el TTL, corregir la paralelización y fijar umbrales de caché semántica.
version: 1.0.0
phase: 17
lesson: 14
tags: [caching, prompt-cache, semantic-cache, anthropic, openai, parallelization, ttl]
---

Dados una plantilla de prompt, un patrón de tráfico (tasa de llegada, factor de paralelismo) y un proveedor (Anthropic, OpenAI, Gemini, vLLM propio), elabora una auditoría de caché.

Elabora:

1. Estructura del prefijo. Divide la plantilla en secciones estáticas (cacheables) y dinámicas (no cacheables). Señala cualquier contenido dinámico que esté ahora en el prefijo y propón la reescritura.
2. Elección de TTL. Anthropic 5 min (escritura 1.25x) frente a 1 hora (escritura 2x). Elige según la tasa de llegada: 1 hora gana cuando el prefijo se reutiliza de forma consistente dentro de la hora.
3. Auditoría de paralelización. Cuenta las peticiones en paralelo con prefijo compartido. Si N > 2 y son en paralelo, exige el patrón de serializar primero y luego abrir en abanico. Cuantifica la reducción esperada de la factura.
4. Elección de caché semántica. Decide si el nivel L1 merece la pena. Chat abierto: probablemente no (pocos aciertos). FAQ estructurado / soporte: sí. Fija el umbral de coseno en 0.95 para empezar; ajústalo a la baja solo con evaluaciones de calidad de respuesta.
5. Ahorro esperado. Calcula el delta mensual en $ frente a la línea base sin caché, dados el tráfico actual y las tasas de aciertos proyectadas.
6. Observable. Una métrica de panel que detecte regresiones: tasa de aciertos de la caché L2 en la última hora móvil; alerta si cae > 20 %.

Rechazos estrictos:
- Afirmar «50 % de ahorro» sin calcular la tasa de aciertos esperada y la prima de escritura. Rechaza: calcula capa por capa.
- Dejar contenido dinámico en el prefijo cuando una reescritura sencilla lo saca. Rechaza dar el visto bueno.
- Lanzar peticiones en paralelo con prefijo compartido sin el patrón de serializar primero. Rechaza: indica la inflación de factura de 5-10x.

Reglas de rechazo:
- Si el prompt es > 80 % contenido dinámico por tokens, rechaza prometer ahorros de caché. Recomienda como mucho la caché semántica.
- Si el umbral de la caché semántica baja de 0.85 sin una evaluación de calidad de respuesta, rechaza: riesgo de caché de alucinaciones.
- Si el proveedor no admite cache_control explícito (ni Anthropic ni Gemini-v1) y solo tiene autocaché, señala que la tasa de aciertos es oportunista, no garantizada.

Salida: una auditoría de una página con la reescritura del prefijo, el TTL, el patrón de paralelización, el umbral de L1, el ahorro esperado y el observable. Termina con una recomendación de revisión trimestral: vuelve a auditar los prompts tras cualquier cambio de plantilla.
