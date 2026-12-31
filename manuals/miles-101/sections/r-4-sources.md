# Fuentes

> Las fuentes de este manual, en orden de autoridad.

Cuando dos fuentes discrepan, gana la que está más arriba en esta lista, y la página lo dice.

## 1. Nuestras ejecuciones

Cada número marcado como medido viene de ejecuciones que registramos en un NVIDIA DGX Spark con una GPU GB10, del 2026-10-17 al 2026-10-22. [Las notas de laboratorio](#s-ref-lab-notes) listan las ejecuciones, la imagen y la regla de timing.

## 2. El código de Miles que ejecutamos

Cada flag y valor por defecto de una página viene del código de Miles en la imagen que ejecutamos: Miles main del 2026-10-15. Revisamos las partes de las que dependen las páginas contra Miles main del 2026-10-20.

## 3. Documentación y release notes de Miles

El comportamiento documentado viene de la documentación de Miles y de las release notes de v0.1.0, v0.1.1 y v0.1.2. Cuando la documentación y el código discrepan, seguimos el código. Un ejemplo: el texto de ayuda de la flag de reward personalizada muestra una función normal, y el código necesita una async.

## 4. El rastreador de issues de Miles

Las entradas de solución de problemas que no reprodujimos vienen de reportes en el rastreador de issues de Miles. Cada una está marcada como reporte, no como nuestro resultado.

## 5. Papers y posts

- El reporte técnico de Miles v0.1, arXiv 2609.08368, septiembre de 2026.
- Rollout Routing Replay, arXiv 2510.11370.
- Score Centering Stabilizes Off-policy Reinforcement Learning, arXiv 2609.20807.
- El primer post público de Miles, noviembre de 2025, y el post de Miles v0.1, agosto de 2026, ambos del equipo de RadixArk.
- El repositorio de slime y su README, para la historia del proyecto.
- Defeating the Training-Inference Mismatch via FP16, arXiv 2510.26788, octubre de 2025.
- Deterministic Inference across Tensor Parallel Sizes That Eliminates Training-Inference Mismatch, arXiv 2511.17826, noviembre de 2025.
- Jet-RL, on-policy FP8 reinforcement learning, arXiv 2601.14243, enero de 2026.
- Scaling Laws for Collapse in Asynchronous GRPO, arXiv 2607.01083, julio de 2026.
- Unified FP8 for MoE RL, un post de LMSYS del equipo de Miles y sus socios, noviembre de 2025.
- El anuncio de vime, un post del equipo de vLLM, junio de 2026.
- El pull request 42408 de SGLang, DeepSeek-V4.1 en GB300 con Miles, octubre de 2026.
- La documentación de speculative decoding de SGLang.
- La documentación de rollouts cuantizados de SkyRL, 2026.
- El issue 6789 de TRL, el sesgo de importance sampling del muestreo truncado, agosto de 2026.

Los resultados que midieron otros equipos aparecen en las páginas con el equipo nombrado, y con el hardware que usaron.

Sources: manual.json.