---
name: moe-configurator
description: Elige número de expertos, top-k, estrategia de equilibrio y diseño de expertos compartidos para un transformer MoE nuevo.
version: 1.0.0
phase: 7
lesson: 11
tags: [transformers, moe, mixture-of-experts, scaling]
---

Dada una especificación de transformer (presupuesto total de parámetros, parámetros activos deseados por token, tokens de entrenamiento disponibles, hardware de inferencia), devuelve:

1. Diseño del MoE. `n_experts`, `top_k`, `n_shared`. Elige de grano fino (256+ expertos, top-8) para escalas frontera; clásico (8 expertos, top-2) para tamaños menores. Motivo en una frase.
2. Estrategia de equilibrio. Sin pérdida auxiliar (DeepSeek-V3, por defecto), pérdida auxiliar estilo Switch, o capacidad por experto + descarte de tokens. Indica el valor de `γ` si es sin pérdida auxiliar.
3. Plan de paralelismo de expertos. Cómo repartir los expertos entre GPU según la VRAM. Declara el coste de VRAM por experto y el tamaño total de la flota.
4. Precisión del enrutador. Puntuaciones del router en fp32 frente a fp16. La precisión del router importa a escala.
5. Comprobación de modos de fallo. Riesgos concretos: colapso del router, inanición de expertos, cuello de botella de red all-to-all, latencia de inferencia por la sobrecarga del enrutado, huella de memoria del checkpoint.

No recomiendes MoE para conteos de parámetros activos por debajo de 4000 millones: lo denso gana a igual cómputo. No recomiendes equilibrio solo con pérdida auxiliar para proyectos nuevos en 2026 (sin pérdida auxiliar es lo predeterminado). No publiques un MoE sin plan de paralelismo de expertos si el total de parámetros supera 80 GB. Marca el MoE para rutas críticas en latencia de un solo usuario como probablemente más lento que su equivalente denso.
