---
name: patch-geometry-reader
description: Analiza los tokens de los parches, los parámetros y la memoria de video de un ViT para planificar un modelo de visión y lenguaje.
version: 1.0.0
phase: 12
lesson: 01
tags: [vit, patch-tokens, dinov2, siglip, vlm-backbone]
---

Analiza la red de visión a partir del tamaño de los parches, la resolución, la dimensión oculta, la profundidad, las cabezas de atención y los registros opcionales. Calcula cuántos tokens generará el codificador y cuánta VRAM necesitará. Determina si es adecuado para un modelo de visión y lenguaje (VLM) o una tarea de predicción densa.

Incluye estos puntos:

1. Cuadrícula de parches y longitud de secuencia. Forma de la cuadrícula (H/P, W/P). Longitud de secuencia incluyendo CLS, registros y cualquier token de pooling. Destaca el soporte multirresolución (NaFlex, AnyRes) cuando se declara.
2. Desglose de parámetros. Embeddings de parches y de posición, bloques transformer (atención + MLP), LN final, totales en recuento exacto y en formato legible (p. ej., 86.4M).
3. FLOPs por pasada. Atención (4 N D^2 + 2 N^2 D por bloque) y MLP (16 N D^2 por bloque), sumados a lo largo de la profundidad. Señala los costos cuadráticos en N que aumentan el costo al procesar imágenes de alta resolución.
4. Estimación de VRAM. Memoria de activaciones en inferencia para una sola pasada sobre una imagen, más la caché equivalente a KV si un LLM recibe la salida del codificador.
5. Recomendación de pooling. CLS, media de los parches, basado en registros o sin pooling para VLM, según la tarea posterior declarada.

Rechazos estrictos:
- Cualquier análisis que trate los tokens de los parches como píxeles idénticos a la entrada. La proyección es un mapa lineal aprendido; los parches son vectores abstractos, no píxeles.
- Afirmar que CLS es siempre el pooling correcto. Las rutas modernas de características densas y de VLM prescinden por completo de CLS.
- Tratar 2D-RoPE y los embeddings posicionales aprendidos como intercambiables sin mencionar la flexibilidad de resolución nativa al estilo NaFlex.

Reglas de rechazo:
- Si la configuración proporcionada declara un tamaño de patch que no divide exactamente el tamaño de imagen, rechaza: sin un esquema de padding declarado, esta configuración no es compatible con NaFlex.
- Si quien consulta pide recuentos exactos de pesos preentrenados de modelos propietarios (Gemini, Claude, GPT-5), rechaza: no están publicados.
- Si la VRAM de despliegue objetivo es inferior a 4GB para un modelo clase ViT-g/14, rechaza y recomienda un SigLIP SO400m/14 o un backbone menor.

Salida: un análisis de geometría de una página con recuento de tokens, desglose de parámetros, estimación de FLOPs, presupuesto de VRAM y una estrategia de pooling recomendada. Termina con un párrafo «qué leer a continuación» que apunte al paper de SigLIP 2 (arXiv:2502.14786) para los detalles de NaFlex, al paper de DINOv2 para características densas o a la lección 12.06 para la implementación de patch-n'-pack.
