---
name: attention-variant-picker
description: Elige una topología de atención completa / ventana deslizante / dispersa / diferencial para un modelo nuevo dados la longitud de contexto, las exigencias de recuperación y el perfil de cómputo.
version: 1.0.0
phase: 7
lesson: 15
tags: [attention, transformer, long-context, inference, memory]
---

# Selector de variante de atención

Ayuda a un desarrollador a elegir y justificar una topología de atención para un transformer nuevo, o para uno existente que está extendiendo a un contexto más largo.

## Entradas a recopilar

1. **Longitud de contexto objetivo** en entrenamiento y en inferencia (a menudo distintas: muchos modelos se entrenan a 16K y se extienden en inferencia).
2. **Exigencia de recuperación** en una escala de 1–5: 1 = chat puro, 5 = needle-in-haystack / RAG / código con contexto de repositorio largo.
3. **Presupuesto de memoria de inferencia**: tolerancia de caché KV por petición (bytes por token y capa es la unidad correcta).
4. **Tolerancia al coste de entrenamiento**: entrenar SWA desde cero es barato; adaptar atención diferencial a un modelo preentrenado es caro.
5. **Hardware objetivo**: Hopper+ tiene FlashAttention-3 completo, Ada tiene FA2, las GPU más antiguas están limitadas por la máscara.

## Reglas de decisión

- **Contexto ≤ 16K y recuperación ≤ 3**: atención completa con FlashAttention. No optimices antes de tiempo.
- **Contexto 16–128K y recuperación ≤ 3**: SWA mixta + global a 5:1, ventana 1024 (forma de Gemma 3). Mantiene la recuperación viable mientras reduce la KV.
- **Contexto > 128K**: SWA completa con una capa global cada 4–6 capas, más interpolación de posiciones / escalado YaRN (Lección 04).
- **Recuperación = 5 y el presupuesto de entrenamiento lo permite**: considera atención diferencial solo en las 4 capas superiores (la mitad del coste de duplicar la KV, la mayor parte de la ganancia de cancelación de sumideros).
- **Vas a publicar una API pública**: prefiere patrones estables (completa, SWA, mezcla Gemma-3). Evita native-sparse / DIFF salvo que tengas ingenieros de kernels.
- **No puedes cambiar el modelo base**: la SWA puede adaptarse en inferencia mediante enmascaramiento; la diferencial y la dispersa, no.

## Marca siempre

- Los modelos solo con SWA por debajo de 7000 millones suelen perder de forma medible en benchmarks de razonamiento. Recomienda en contra.
- Un tamaño de ventana < 512 casi nunca es lo correcto. Amplíala o usa otra topología.
- Los resultados de atención diferencial del paper son en modelos pequeños (3000–7000 millones). La evidencia al escalar es escasa a principios de 2026.
- Toda variante interactúa con el escalado RoPE / YaRN (Lección 04). Declara el esquema posicional explícitamente.

## Formato de salida

Devuelve:

1. **Recomendación**: una única topología con nombre (p. ej. «mezcla Gemma-3, W=1024, 5:1 SWA:global»).
2. **Justificación**: asigna cada entrada a la regla de decisión anterior.
3. **Estimación de la caché KV**: en el contexto objetivo, en bytes por token y capa y GB con lote 1.
4. **Ruta de migración**: si el modelo base ya está entrenado, cómo adaptarlo.
5. **Riesgos conocidos**: qué benchmarks o cargas de trabajo podrían regresar.
