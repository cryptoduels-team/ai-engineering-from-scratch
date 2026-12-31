# Janus-Pro: Codificadores desacoplados para modelos multimodales unificados

> Los modelos multimodales unificados tienen una tensión inevitable. La comprensión quiere características semánticas —vectores de salida de SigLIP o DINOv2 ricos en información a nivel de concepto. La generación quiere códigos aptos para la reconstrucción —tokens VQ que se vuelven a componer en píxeles nítidos. Los dos objetivos no son compatibles en un solo codificador. Janus (DeepSeek, octubre de 2024) y Janus-Pro (DeepSeek, enero de 2025) sostienen que la solución es dejar de intentarlo: desacoplar los dos codificadores. Compartir el cuerpo del transformer entre tareas, pero dirigir la comprensión a través de SigLIP y la generación a través de un tokenizador VQ. Con 7B, Janus-Pro supera a DALL-E 3 en GenEval mientras iguala a LLaVA en MMMU. Esta lección examina por qué funcionan dos codificadores donde uno falla.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, enrutamiento con doble codificador + señal de cuerpo compartido)
**Prerrequisitos:** Fase 12 · 13 (Transfusion), Fase 12 · 14 (Show-o)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Explicar por qué un único codificador compartido compromete la calidad de la comprensión o de la generación.
- Describir el enrutamiento de Janus-Pro: características de SigLIP en el lado de entrada para la comprensión, tokens VQ tanto en la entrada como en la salida para la generación.
- Rastrear el escalado de la mezcla de datos que hace que Janus-Pro tenga éxito donde Janus no lo tuvo.
- Comparar las arquitecturas desacoplada (Janus-Pro), acoplada-continua (Transfusion) y acoplada-discreta (Show-o).

## El problema

Los modelos unificados comparten un cuerpo de transformer entre la comprensión y la generación. Los intentos previos (Chameleon, Show-o, Transfusion) usan todos un solo tokenizador visual para ambas direcciones. El tokenizador es un compromiso:

- Optimizado para la reconstrucción (generación): VQ-VAE captura detalles finos de píxel, pero produce tokens con coherencia semántica débil.
- Optimizado para la semántica (comprensión): los embeddings de SigLIP agrupan imágenes de "gato" cerca de tokens de "gato", pero no permiten una buena reconstrucción.

Show-o y Transfusion pagan por esto con un impuesto de calidad visible en una de las direcciones. Janus-Pro pregunta: ¿por qué exigir un solo tokenizador cuando las tareas tienen necesidades distintas?

## El concepto

### Codificación visual desacoplada

La arquitectura de Janus-Pro separa los dos codificadores:

- Ruta de comprensión. Imagen de entrada → SigLIP-SO400m → MLP de 2 capas → cuerpo del transformer.
- Ruta de generación. Imagen de entrada (si se condiciona en una imagen existente) → tokenizador VQ → IDs de tokens → cuerpo del transformer.
- Generación de salida. Tokens de imagen predichos por el transformer → decodificador VQ → píxeles.

El cuerpo del transformer es compartido. Todo lo anterior y posterior al cuerpo es específico de la tarea.

Las entradas se desambiguan mediante el formato del prompt: una etiqueta `<understand>` dirige por SigLIP; `<generate>` dirige por VQ. O el enrutamiento es implícito según la tarea.

### Por qué funciona

La pérdida de comprensión recibe características de SigLIP, que el preentrenamiento al estilo CLIP ha ajustado para la similitud semántica. Los benchmarks de percepción del modelo mejoran respecto a Show-o / Transfusion porque las características de entrada son mejores para la tarea.

La pérdida de generación recibe tokens VQ, que un tokenizador ha ajustado para la reconstrucción. La calidad de imagen mejora respecto a Show-o porque los códigos VQ se recomponen limpiamente en píxeles.

El cuerpo del transformer compartido ve dos distribuciones de entrada (SigLIP y VQ) y aprende a trabajar con ambas. La afirmación: con suficientes datos + suficientes parámetros, el cuerpo absorbe la alternancia.

### Escalado de datos — Janus vs Janus-Pro

Janus (original, arXiv 2410.13848) introdujo el desacoplamiento, pero a pequeña escala (1.3B de parámetros, datos limitados). Janus-Pro (arXiv 2501.17811) escaló:

- 7B de parámetros (frente a 1.3B).
- 90M de pares imagen-texto para la etapa 1 (alineación), frente a 72M.
- 72M para la etapa 2 (unificada), frente a 26M.
- Se añadieron 200k muestras de instrucciones para generación de imágenes en la etapa 3.

El resultado: Janus-Pro-7B iguala a LLaVA en MMMU (60.3 vs ~58) y supera a DALL-E 3 en GenEval (0.80 vs 0.67). Un modelo abierto, competitivo en ambos extremos del espectro unificado.

### JanusFlow — la variante de flujo rectificado

JanusFlow (arXiv 2411.07975) sustituye la ruta de generación VQ por una ruta de generación de flujo rectificado (continua). La división pasa a ser SigLIP para la comprensión + flujo rectificado para la generación. El techo de calidad se eleva aún más. La arquitectura sigue siendo de codificadores desacoplados con cuerpo compartido.

### El trabajo del cuerpo compartido

El cuerpo del transformer procesa una secuencia unificada, pero con dos distribuciones de entrada. Su trabajo es:

- Para la comprensión: consumir características de SigLIP + tokens de texto → emitir texto autorregresivamente.
- Para la generación: consumir tokens de texto + (tokens VQ de imagen opcionales) → emitir tokens VQ de imagen autorregresivamente.

El cuerpo no tiene pesos específicos por modalidad en cada bloque. Es el transformer de estilo texto que uno esperaría encontrar dentro de Qwen o Llama, más los dos adaptadores de entrada.

Curiosamente, esto significa que el cuerpo de Janus-Pro podría inicializarse desde un LLM preentrenado. Janus-Pro de hecho se inicializa desde DeepSeek-MoE-7B. Esa elección importa: el LLM aporta capacidad de razonamiento que a los modelos unificados entrenados desde cero les cuesta alcanzar.

### Comparación con InternVL-U

InternVL-U (Lección 12.10) es la continuación de 2026. Combina:

- Preentrenamiento multimodal nativo (backbone InternVL3).
- Enrutamiento con codificadores desacoplados (SigLIP a la entrada, cabezas de VQ + difusión a la salida).
- Comprensión + generación + edición unificadas.

InternVL-U subsume la elección arquitectónica de Janus-Pro en un marco más amplio. La idea del codificador desacoplado es ahora la opción por defecto para los modelos unificados a gran escala.

### Limitaciones

Los codificadores desacoplados añaden complejidad arquitectónica. Dos tokenizadores que entrenar, dos rutas de entrada que mantener, dos conjuntos de modos de fallo. Para productos que no necesitan generación, Janus-Pro es sobreingeniería — elegir un modelo de comprensión de la familia LLaVA.

Para productos que no necesitan comprensión, Janus-Pro queda sobrecalificado — elegir un modelo Stable Diffusion 3 / Flux.

Para productos que necesitan ambas cosas, Janus-Pro es ahora la arquitectura abierta de referencia.

```figure
l5-janus-decouple
```

## Úsalo

`code/main.py` simula el enrutamiento de Janus-Pro:

- Dos codificadores simulados: uno tipo SigLIP (produce vectores semánticos de 256 dimensiones) y otro tipo VQ (produce códigos enteros).
- Un enrutador de prompts que elige el codificador según una etiqueta de tarea.
- Un cuerpo compartido (sustituto) que procesa secuencias de tokens independientemente de qué codificador las produjo.
- Un calendario de muestreo ponderado con conmutación de la etapa 1 (alineación) a la etapa 3 (ajuste por instrucciones).

Imprime las rutas de enrutamiento para 3 ejemplos: QA de imágenes, T2I y edición de imágenes.

## Lánzalo

Esta lección produce `outputs/skill-decoupled-encoder-picker.md`. Dado un producto que quiere generación + comprensión unificadas con calidad casi de frontera, elige Janus-Pro, JanusFlow o InternVL-U, con una recomendación concreta de escala de datos.

## Ejercicios

1. Janus-Pro-7B supera a DALL-E 3 en GenEval. Explica por qué un modelo abierto de 7B puede igualar a un modelo propietario frontera en generación, pero no en comprensión.

2. Implementa una función de enrutamiento: dado el texto de un prompt, clasifícalo como `understand` o `generate`. ¿Cómo manejas prompts ambiguos como "describe y luego haz un boceto"?

3. JanusFlow reemplaza la ruta VQ por flujo rectificado. ¿Qué produce ahora el cuerpo del transformer y qué cambia en la pérdida?

4. Propón una cuarta tarea que la arquitectura de Janus-Pro podría manejar con un codificador desacoplado adicional. Ejemplos: segmentación de imágenes (estilo DINO), profundidad (estilo MiDaS).

5. Lee la Sección 4.2 de Janus-Pro sobre el escalado de datos. ¿Qué etapa de datos aporta más a la ganancia de calidad en T2I respecto a Janus?

## Términos clave

| Término | Lo que se dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Codificación desacoplada | "Dos codificadores visuales" | Un tokenizador o codificador separado por dirección: semántico para la comprensión, de reconstrucción para la generación |
| Cuerpo compartido | "Un solo transformer" | Un único transformer procesa la salida de cualquiera de los dos codificadores; sin pesos específicos por modalidad |
| SigLIP para la comprensión | "Características semánticas" | Torre visual de la familia CLIP que aporta características conceptuales ricas pero una mala reconstrucción |
| VQ para la generación | "Códigos de reconstrucción" | Tokens vector-cuantizados que se decodifican limpiamente de vuelta a píxeles |
| JanusFlow | "Variante de flujo rectificado" | Janus-Pro con una cabeza de generación por flow matching continuo en lugar de VQ |
| Etiqueta de enrutamiento | "Etiqueta de tarea" | Marcador en el prompt (`<understand>` / `<generate>`) que elige el codificador de entrada |

## Lecturas adicionales

- [Wu et al. — Janus (arXiv:2410.13848)](https://arxiv.org/abs/2410.13848)
- [Chen et al. — Janus-Pro (arXiv:2501.17811)](https://arxiv.org/abs/2501.17811)
- [Ma et al. — JanusFlow (arXiv:2411.07975)](https://arxiv.org/abs/2411.07975)
- [InternVL-U (arXiv:2603.09877)](https://arxiv.org/abs/2603.09877)
- [Dong et al. — DreamLLM (arXiv:2309.11499)](https://arxiv.org/abs/2309.11499)