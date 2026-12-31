---
name: skill-cache-auditor
description: Audita una plantilla de prompt y un patrón de tráfico de LLM para ver si son cacheables. Recomienda reestructurar el prompt, elegir el TTL, corregir la paralelización y fijar umbrales de caché semántica.
---

Dada una plantilla de prompt, un patrón de tráfico (tasa de llegada, factor de paralelismo) y un proveedor (Anthropic, OpenAI, Gemini, vLLM autoalojado), produce una auditoría de caché.
