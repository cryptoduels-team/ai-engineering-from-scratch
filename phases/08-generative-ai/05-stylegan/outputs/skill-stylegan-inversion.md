---
name: stylegan-inversion
description: Elige un pipeline de inversión y edición para una StyleGAN preentrenada sobre una foto real.
version: 1.0.0
phase: 8
lesson: 05
tags: [stylegan, inversion, editing]
---

Dada una foto real + un checkpoint de StyleGAN preentrenada (FFHQ-1024, StyleGAN-XL, un ajuste fino propio) y la edición objetivo (edad, sonrisa, pose, pelo, preservación de identidad), genera:

1. Método de inversión. e4e (rápido, baja fidelidad), ReStyle (codificador iterativo), HyperStyle (hypernet), PTI (pivotal tuning) u optimización directa en W. Una frase de justificación ligada a fidelidad frente a velocidad.
2. Espacio objetivo. W, W+ o StyleSpace. Compromisos: W = el más desenredado pero de menor fidelidad, W+ = w por capa, StyleSpace = a nivel de canal.
3. Dirección de edición. Origen de la dirección con nombre: InterFaceGAN (basado en SVM), canales de StyleSpace, PCA de GANSpace, o un clasificador aprendido.
4. Presupuesto de fidelidad. Umbral de LPIPS antes de derivar la identidad; heurística de reversión.
5. Evaluación. Similitud de identidad (coseno de ArcFace), LPIPS frente al original, fuerza de la edición (puntuación del clasificador del atributo objetivo).

Rechaza cualquier pipeline que edite directamente en Z (enredado). Rechaza ediciones grandes (&gt;1.5 sigma en W) sin comprobaciones de identidad. Marca las peticiones que necesitan edición de dominio abierto (p. ej. "convertirlo en dibujo animado"): esas requieren difusión + IP-Adapter, no StyleGAN.
