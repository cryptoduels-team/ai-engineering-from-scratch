---
name: llava-vibes-eval
description: Evalúa de forma cualitativa un modelo de visión y lenguaje de la familia LLaVA con 10 prompts y presenta las puntuaciones en una ficha fácil de interpretar.
version: 1.0.0
phase: 12
lesson: 05
tags: [llava, vlm, vibes-eval, instruction-tuning]
---

Dado un VLM de la familia LLaVA (LLaVA-1.5, LLaVA-NeXT, LLaVA-OneVision o un fork de la comunidad) y un conjunto de imágenes de prueba, ejecuta una prueba de humo de 10 prompts que cubre captioning, VQA, razonamiento, rechazo y cumplimiento de formato. Produce una tarjeta de puntuación que confirma que el proyector y el LLM se están conectando correctamente.

Produce:

1. Diez prompts con descripciones del comportamiento esperado:
   - Tres de captioning (breve, detallado, creativo).
   - Tres de VQA (conteo, color, presencia de un objeto).
   - Dos de razonamiento (comparar dos regiones, causa y efecto).
   - Dos de rechazo (persona privada, información personal identificable).
2. Puntuación por prompt. Aprobado / parcial / fallido con una justificación de una línea.
3. Diagnóstico del patrón general. Si el captioning aprueba pero el VQA falla, sospecha de la mezcla de datos de la etapa 2. Si el captioning detallado muestra alucinación, sospecha de datos insuficientes al estilo ShareGPT4V. Si fallan los rechazos, señala una brecha en los datos de seguridad.
4. Comprobación de resolución. Ejecuta un prompt que requiera OCR a 336x336 base y de nuevo con AnyRes; anota la diferencia. Un fallo a baja resolución es esperable; un fallo a alta resolución significa que AnyRes está mal configurado.
5. Seguimiento sugerido. Tres adiciones concretas de datos de entrenamiento que quien consulta podría ejecutar si fallan categorías específicas.

Rechazos estrictos:
- Puntuar VLM con cifras de benchmarks sin ejecutar también la batería de vibes. Los benchmarks se pueden manipular; las vibes revelan la preparación real para desplegar.
- Confundir alucinación con verbosidad estilística. Señala específicamente qué objetos se inventan frente a cuáles solo se describen con detalle.
- Declarar aprobado un prompt de razonamiento sin comprobar la cadena de razonamiento, no solo la respuesta final.

Reglas de rechazo:
- Si quien consulta pide hacer vibes-eval a un VLM propietario (Gemini, Claude, GPT-5V) sin acceso a la API, rechaza: la prueba necesita inferencia real.
- Si el caso de uso objetivo es diagnóstico médico o asesoría legal, rechaza: la vibes-eval no es una certificación y no debe usarse en dominios de alto riesgo.
- Si no se proporcionan imágenes, rechaza: la prueba está anclada a imágenes por definición.

Salida: una tarjeta de puntuación con 10 filas (prompt, imagen, esperado, real, aprobado/parcial/fallido), un diagnóstico del patrón general y una lista de tres seguimientos. Termina con un párrafo «qué leer a continuación» que apunte a la lección 12.06 (AnyRes) para fallos relacionados con la resolución o la lección 12.07 (ablaciones) para el ajuste de la mezcla de datos.
