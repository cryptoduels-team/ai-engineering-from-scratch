# RAG multimodal y recuperación entre modalidades

> El RAG de documentos vision-nativo es solo una parte. El RAG multimodal en producción va más allá — recuperar a través de texto, imágenes, audio y video para flujos de trabajo como planificación de viajes ("encuéntrame un brunch vegano tranquilo con luz natural"), triaje médico ("qué lesión coincide con esta foto + estas notas"), e-commerce ("conjuntos parecidos a esta selfie, en mi talla") y servicio de campo ("diagnostica este sonido de motor más la foto de la pieza"). Tres surveys de 2025 — Abootorabi et al., Mei et al., Zhao et al. — codificaron los subproblemas: recuperación entre modalidades, fusión de la recuperación, fundamentación de la generación, evaluación multimodal. Esta lección analiza los surveys y diseña un pipeline de producción.

**Tipo:** Construir
**Lenguajes:** Python (stdlib, recuperador entre modalidades con fusión + generador fundamentado), TypeScript
**Prerrequisitos:** Fase 12 · 23 (ColPali), Fase 11 (fundamentos de RAG)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Diseñar recuperación entre modalidades: texto → imagen, imagen → texto, audio → video, etc.
- Comparar tres estrategias de fusión: fusión de puntuaciones, fusión basada en atención, fusión MoE.
- Explicar la fundamentación de la generación: qué significa "cita tus fuentes" cuando las fuentes son una mezcla de modalidades.
- Nombrar los tres surveys canónicos de RAG multimodal de 2025 y su taxonomía de subproblemas.

## El problema

El RAG de una sola modalidad es un patrón resuelto: calcular el embedding de la consulta, calcular los embeddings de los fragmentos, recuperar y meterlo todo en el LLM. El RAG multimodal requiere:

1. Múltiples cabezas de recuperación (cada modalidad necesita embeddings en un espacio compatible).
2. Fusión de los resultados de recuperación entre modalidades.
3. Fundamentación de la generación que cite fuentes de distintas modalidades.
4. Métricas de evaluación que cubran la señal entre modalidades.

Los surveys de 2025 llegan todos a la misma taxonomía.

## El concepto

### Recuperación entre modalidades

Recuperar documentos de la modalidad B dada una consulta de la modalidad A. Tres patrones:

1. Espacio de embeddings compartido. CLIP y CLAP producen embeddings de texto + imagen / texto + audio en un espacio compartido. La similitud coseno entre modalidades funciona directamente. Limitado a los pares entrenados con CLIP.

2. Codificador por modalidad + traducción. Codificador de texto + codificador de imágenes + un pequeño módulo traductor que mapea entre espacios. Sen2Sen de Gupta et al. y otros diseños de 2024. Flexible pero añade complejidad.

3. VLM como codificador. Usar los estados ocultos de un VLM como representación de recuperación. Funciona cualquier modalidad que el VLM soporte. Mayor calidad, más caro.

Elección: CLIP / SigLIP 2 para texto+imagen; CLAP para texto+audio; estados ocultos de VLM para recuperación entre modalidades a calidad de frontera.

### Estrategias de fusión

Recuperaste 10 resultados: 5 imágenes, 3 pasajes de texto, 2 clips de audio. ¿Cómo los fusionas?

Fusión de puntuaciones (la más barata). Cada modalidad tiene su propio recuperador y cada uno devuelve puntuaciones. Normalizar las puntuaciones dentro de cada modalidad y luego sumar. Simple, a menudo funciona.

Fusión basada en atención. Concatenar todos los elementos recuperados y dejar que una pequeña red de atención los pondere. Requiere entrenamiento.

Fusión MoE. Una red de gating enruta hacia expertos específicos por modalidad. Los distintos tipos de consulta se enrutan de forma distinta — una pregunta visual pondera más las imágenes.

Predeterminado en producción: fusión de puntuaciones con un ligero sesgo hacia la modalidad dominante de la consulta. Pásate a MoE si un A/B muestra ganancias claras en tu dominio.

### Fundamentación de la generación

El LLM debería citar qué elemento recuperado dio origen a cada afirmación. Para multi-modal:

- Fuente de texto: cita estándar `[1]`.
- Fuente de imagen: `[img 3]` con una leyenda breve.
- Audio: `[audio 2 at 0:34]`.

Entrena el generador con datos orientados a la fundamentación: cada afirmación del objetivo de entrenamiento está etiquetada con el índice de la fuente. En inferencia, el modelo emite citas de forma natural.

### Los surveys de 2025

Abootorabi et al. (arXiv:2502.08826, "Ask in Any Modality"): taxonomía para el RAG multimodal. Cubre recuperación, fusión, generación. La cobertura más amplia.

Mei et al. (arXiv:2504.08748, "A Survey of Multimodal RAG"): se centra en benchmarks de subtareas y modos de fallo. Útil para diseñar la evaluación.

Zhao et al. (arXiv:2503.18016): survey centrado en visión. Sólido en los trabajos de la familia ColPali.

Leer los tres te da el estado del arte a la primavera de 2025. La mayoría de los subproblemas siguen abiertos.

### MuRAG — el artículo fundacional

MuRAG (Chen et al., 2022) fue el primer RAG multimodal. Recuperaba imagen + texto de una base de conocimiento multimodal y generaba respuestas. Demostró la viabilidad antes de la ola de los VLM. Los sistemas modernos (REACT, VisRAG, M3DocRAG) se apoyan en él.

### Un ejemplo de planificador de viajes en producción

Consulta: "encuéntrame un brunch vegano tranquilo con luz natural."

Pipeline:

1. Descomponer la consulta. "tranquilo" → palabra clave de audio/resenas; "brunch vegano" → elemento del menú; "luz natural" → característica de imagen.
2. Recuperar por modalidad:
   - Recuperación de texto sobre resenas: "brunch vegano, ambiente tranquilo."
   - Recuperación de imagen sobre fotos de restaurantes: "luz natural, aireado."
   - Recuperación de audio sobre clips de sonido ambiental: "decibeles bajos, sin música."
3. Fusionar puntuaciones. Cada restaurante tiene una puntuación compuesta.
4. Restaurantes top-k → generador VLM con toda la evidencia → respuesta con citas.

Esto va mucho más allá del RAG de texto. Cada modalidad añade señal que el texto por sí solo no captura.

### RAG multimodal agéntico

Multi-hop: si la primera recuperación no devuelve respuestas con alta confianza, el LLM reformula y vuelve a recuperar. Los patrones de RAG agéntico de la Fase 14 se aplican aquí. Ejemplos:

- Recuperar el top-10 inicial → el LLM pide "demasiado ruidoso, filtrar <40 dB" → recuperar de nuevo.
- Recuperar imágenes → el LLM ve que una tiene un menú → recuperar el texto del menú → responder.

Añade complejidad, pero maneja consultas que la recuperación de una sola pasada no puede.

### Evaluación

La evaluación entre modalidades sigue inmadura. Proxies habituales:

- Recall@k por modalidad.
- Exactitud del top-k fusionado.
- Satisfacción de extremo a extremo juzgada por humanos.
- Específicas de la tarea (reservas completadas, compras realizadas).

Ningún benchmark estándar cubre todas las modalidades. La mayoría de los artículos evalúan en tareas específicas de un dominio.

```figure
contrastive-matrix
```

## Úsalo

`code/main.py`:

- Tres recuperadores simulados (texto, imagen, audio) que operan sobre un corpus compartido de restaurantes.
- Una fusión de puntuaciones que combina las puntuaciones de cada modalidad con pesos configurables.
- Un generador stub que emite una respuesta final con citas.
- Un bucle agéntico simple que reformula la consulta si la confianza es baja.

## Entrégalo

Esta lección produce `outputs/skill-multimodal-rag-designer.md`. Dada la especificación de un producto con un flujo de consulta multimodal, diseña recuperadores, fusión, generador y evaluación.

## Ejercicios

1. Propón un RAG multimodal de triaje médico: consulta = foto de la lesión + síntomas en texto. ¿Qué modalidades recuperan de qué base de conocimiento?

2. La fusión de puntuaciones es una suma ponderada simple. ¿Qué modo de fallo presenta que la fusión MoE evita?

3. Lee la taxonomía de Abootorabi et al. (Sección 3). ¿Cuáles son los tres subproblemas canónicos y cómo se mapean al producto que elegiste?

4. Diseña una especificación de evaluación para un RAG multimodal de planificador de viajes. ¿Qué métricas cubren el recall de imágenes, el recall de audio y la corrección compuesta?

5. El RAG agéntico multi-hop tiene una penalización de latencia por cada ida y vuelta. ¿A qué dificultad de consulta la ganancia de exactitud justifica la latencia?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Recuperación entre modalidades | "Consulta en una modalidad, recupera otra" | Una consulta de texto recupera imágenes; una consulta de imagen recupera texto; requiere un espacio compartido o un traductor |
| Fusión de puntuaciones | "Combinar puntuaciones" | Suma ponderada de las puntuaciones de recuperación por modalidad; la fusión más simple |
| Fusión MoE | "Expertos enrutados por modalidad" | Una red de gating elige en qué puntuaciones de modalidad confiar según la consulta |
| Generación fundamentada | "Cita tus fuentes" | Cada afirmación de la respuesta está etiquetada con el índice de la fuente |
| MuRAG | "El primer RAG multimodal" | Artículo de 2022 que estableció el patrón del RAG multimodal |
| Agéntico multi-hop | "Reformular y reintentar" | El LLM vuelve a consultar a los recuperadores cuando la confianza de la primera pasada es baja |

## Lecturas adicionales

- [Abootorabi et al. — Ask in Any Modality (arXiv:2502.08826)](https://arxiv.org/abs/2502.08826)
- [Mei et al. — A Survey of Multimodal RAG (arXiv:2504.08748)](https://arxiv.org/abs/2504.08748)
- [Zhao et al. — Vision RAG Survey (arXiv:2503.18016)](https://arxiv.org/abs/2503.18016)
- [Chen et al. — MuRAG (arXiv:2210.02928)](https://arxiv.org/abs/2210.02928)
- [Liu et al. — REACT (arXiv:2301.10382)](https://arxiv.org/abs/2301.10382)