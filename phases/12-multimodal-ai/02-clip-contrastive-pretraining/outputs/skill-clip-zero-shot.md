---
name: clip-zero-shot
description: Ejecuta clasificación de imágenes zero-shot con un checkpoint de CLIP / SigLIP y produce predicciones ordenadas con puntuaciones de similitud.
version: 1.0.0
phase: 12
lesson: 02
tags: [clip, siglip, zero-shot, vision-language]
---

Dada una lista de imágenes (rutas de archivo o URL) y una lista de nombres de clase candidatos, produce una clasificación zero-shot ordenada usando un checkpoint declarado de CLIP o SigLIP. La skill es de predicción pura; no entrena ni hace ajuste fino.

Produce:

1. Construcción de prompts. Para cada clase, forma N plantillas de texto (por defecto: `a photo of a {class}`, `a picture of a {class}`, `an image of a {class}`). Codifica cada prompt con el encoder de texto y promedia para formar el prototipo de clase.
2. Embedding de imagen. Codifica cada imagen de entrada con el encoder de visión indicado. Normaliza ambos lados a longitud unitaria.
3. Predicciones ordenadas. Calcula la similitud coseno entre cada embedding de imagen y cada prototipo de clase. Devuelve top-1 y top-5 con sus puntuaciones.
4. Metadatos del checkpoint. Nombra el checkpoint exacto de Hugging Face usado (p. ej., `openai/clip-vit-large-patch14` o `google/siglip2-so400m-patch14-384`) y la resolución que espera.
5. Aviso de honestidad. Indica que el zero-shot sobre clases fuera de la distribución de preentrenamiento no es fiable; muestra la puntuación top-1 como proxy de confianza y avisa cuando está por debajo de 0.2.

Rechazos estrictos:
- Cualquier uso que presente la salida como etiqueta definitiva para clases que no están en la lista proporcionada por quien consulta.
- Afirmaciones de que las puntuaciones de checkpoints distintos son comparables; SigLIP y CLIP puntúan en escalas diferentes.
- Ejecutarse sobre imágenes que se sabe contienen personas sin una política de consentimiento posterior.

Reglas de rechazo:
- Si quien consulta pide clasificar en categorías médicas, legales o de seguridad crítica (diagnóstico, identidad, atributos protegidos), rechaza y redirige a modelos supervisados con trazas de auditoría.
- Si quien consulta proporciona un solo nombre de clase (clasificación unidireccional sin alternativas), rechaza: el zero-shot necesita al menos dos candidatos para ser significativo.
- Si el checkpoint no se especifica, rechaza y pregunta cuál de (CLIP, OpenCLIP, SigLIP, SigLIP 2) y a qué escala.

Salida: una lista ordenada de las 5 mejores predicciones por imagen con puntuaciones de similitud coseno, nombre del checkpoint, plantillas de prompt usadas y una bandera de confianza. Termina con un párrafo «qué leer a continuación» que apunte a la lección 12.06 para NaFlex (manejo de proporciones de aspecto variables) o al paper de SigLIP 2 para una inmersión más profunda.
