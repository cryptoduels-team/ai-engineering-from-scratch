# Multimodal

Archivo generado por `node scripts/interviews/validate.js --write`. No lo edites a mano.

Cómo los modelos de visión y lenguaje combinan imágenes y texto, y cómo se entrenan.

| Pregunta | Tipo | Nivel | Minutos |
|---|---|---|---|
| [Cuánto contexto cuesta una imagen](image-tokens-per-image.md) | Estimación | 1 Inicial | 8 |
| [Por qué la primera etapa del VLM entrena solo el puente](train-only-the-projector.md) | Concepto | 1 Inicial | 8 |
| [Las tres partes de un modelo de visión y lenguaje](vlm-three-parts.md) | Concepto | 1 Inicial | 8 |
| [Un decoder de captions con sus máscaras intercambiadas](cross-attention-mask-bug.md) | Lectura de código | 2 Intermedio | 12 |
| [Tokens de adaptador o un único vocabulario compartido para las imágenes](early-or-late-fusion.md) | Compromiso | 2 Intermedio | 12 |
| [Cuánto cuesta una imagen generada en códigos y segundos](emu3-generation-cost.md) | Estimación | 2 Intermedio | 10 |
| [Qué control mueve la puntuación de razonamiento multimodal](llm-size-sets-ceiling.md) | Concepto | 2 Intermedio | 10 |
| [Cualquier número de imágenes, un número fijo de tokens cada una](perceiver-fixed-tokens.md) | Concepto | 2 Intermedio | 12 |
| [Construye y prueba una proyección entre dos modelos congelados](projector-alignment-take-home.md) | Tarea para casa | 2 Intermedio | 30 |
| [Puente de consultas o MLP para el conector](qformer-or-mlp.md) | Compromiso | 2 Intermedio | 12 |
| [Un VLM general para determinar en qué estante está el artículo](spatial-reasoning-limit.md) | Compromiso | 2 Intermedio | 10 |
| [Predice la siguiente escala en lugar del siguiente token](var-next-scale.md) | Concepto | 2 Intermedio | 10 |
| [Una ejecución con early-fusion que diverge al escalar](chameleon-diverged.md) | Depuración | 3 Avanzado | 12 |
| [Un fine-tune de un VLM gated que olvidó cómo escribir](gate-opened-too-fast.md) | Depuración | 3 Avanzado | 12 |
| [Captions humanos densos o dos millones destilados](human-captions-beat-distillation.md) | Compromiso | 3 Avanzado | 12 |
| [Tres formas de generar una imagen a partir de un único transformer](show-o-parallel-decoding.md) | Compromiso | 3 Avanzado | 12 |
| [Supervisa un VLM desplegado para detectar objetos inventados](vlm-hallucination-kpi.md) | Diseño | 3 Avanzado | 15 |
| [¿Por qué el tokenizador limita una imagen generada?](vq-tokenizer-ceiling.md) | Concepto | 3 Avanzado | 12 |
| [Tres ejecuciones para cerrar una brecha en un benchmark de VLM](which-knob-first.md) | Compromiso | 3 Avanzado | 15 |
| [Diseña un VLM para un agente de UI en el dispositivo](mobile-ui-agent-vlm.md) | Diseño | 4 Principal | 20 |
| [Un único modelo abierto para responder, editar y generar](pick-a-unified-model.md) | Diseño | 4 Principal | 15 |
| [Dos pérdidas, un transformer, un paso de gradiente](transfusion-two-losses.md) | Concepto | 4 Principal | 15 |

[Todas las fichas](../../README.md)
