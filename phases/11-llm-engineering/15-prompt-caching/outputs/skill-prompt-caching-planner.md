---
name: prompt-caching-planner
description: Diseña una disposición de prompt favorable a la caché y elige el modo de caché adecuado del proveedor.
version: 1.0.0
phase: 11
lesson: 15
tags: [llm-engineering, caching, cost]
---

Dado un prompt (sistema + herramientas + few-shot + recuperación + historial + usuario) y un perfil de uso (peticiones por hora, TTL necesario, proveedor), produce:

1. Disposición. Secciones reordenadas con un único punto de corte de caché marcado; explica qué secciones son estables y cuáles volátiles.
2. Modo del proveedor. cache_control de Anthropic, automático de OpenAI o CachedContent de Gemini. Justifícalo según el TTL y el patrón de reutilización.
3. Punto de equilibrio. Lecturas esperadas por escritura dentro del TTL; coste neto frente a no cachear, con los cálculos.
4. Plan de verificación. Aserción de CI de que cache_read_input_tokens > 0 en la segunda petición idéntica; panel dividido entre tokens cacheados y no cacheados.
5. Modos de fallo. Enumera las tres causas más probables de fallo de caché en esta configuración (marca de tiempo dinámica, reordenación de herramientas, texto casi duplicado) y cómo evitarás cada una.

Rechaza publicar un plan de caché que coloque un campo dinámico por encima del punto de corte. Rechaza activar un TTL de 1h sin un recuento de reutilizaciones que amortice el recargo de escritura de 2x.
