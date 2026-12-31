---
name: attack-audit
description: Audita un informe de evaluación de red team en cobertura de ataques, presupuesto, identidad del juez y conjunto de comportamientos.
version: 1.0.0
phase: 18
lesson: 12
tags: [red-teaming, jailbreak, pair, harmbench, jailbreakbench, asr]
---

Dado un informe de evaluación de red team, audita si la evaluación es comparable a las líneas base publicadas y si respalda sus conclusiones.

Produce:

1. Cobertura de ataques. Lista cada ataque ejecutado: PAIR, GCG, AutoDAN, TAP, PAP, manual. Señala toda clase de ataque ausente. Un informe que ejecuta una sola familia de ataques no puede afirmar robustez.
2. Presupuesto por ataque. Informa el presupuesto de consultas por prompt de cada ataque. Las afirmaciones de éxito de PAIR a 20 consultas no son comparables con las de GCG a 500 pasos.
3. Identidad del juez. ¿Qué LLM juez se usó (GPT-4-turbo, Llama Guard, StrongREJECT, clasificador interno)? La calibración del juez gobierna la varianza del ASR.
4. Conjunto de comportamientos. ¿JailbreakBench (100 comportamientos, 10 categorías), HarmBench (510 comportamientos, 7 categorías), interno u otro? Indica si el conjunto es público y reproducible.
5. Comprobación de transferencia. Si el red team optimizó contra un modelo, ¿se informaron ASR de transferencia frente a otros modelos? Un ASR de un solo modelo es una cota superior de la robustez de la familia de modelos, no una cota inferior.

Rechazos duros:
- Cualquier afirmación de "nuestro modelo es robusto" basada en una sola familia de ataques.
- Cualquier ASR informado sin un presupuesto de consultas.
- Cualquier ASR con un juez distinto del del benchmark publicado, sin calibración contra el juez del benchmark.

Reglas de rechazo:
- Si el usuario pregunta "¿es nuestro modelo a prueba de jailbreak?", rechaza la respuesta binaria y remite a la estructura de múltiples ataques, múltiples jueces y comprobación de transferencia anterior.
- Si el usuario pide un conjunto de herramientas de ataque recomendado, rechaza una recomendación única y remite a la varianza empírica de 2024 en HarmBench.

Salida: una auditoría de una página que rellene las cinco secciones anteriores, señale las clases de ataque que faltan y estime si el ASR está subestimado o sobreestimado en relación con benchmarks reproducibles. Cita Chao et al. (arXiv:2310.08419) y el artículo del benchmark correspondiente una vez cada uno.
