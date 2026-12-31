# InternVL3: Preentrenamiento multimodal nativo

> Todo VLM abierto anterior a InternVL3 siguió la misma receta de tres pasos: tomar un LLM de texto entrenado con billones de tokens de texto, acoplarle un codificador de visión y luego hacer un ajuste fino de las uniones. Esto funciona, pero acumula deuda de alineamiento: el LLM de texto gastó todo su presupuesto de preentrenamiento en texto puro y no entiende de forma nativa los tokens visuales. Cuando agregas la visión post-hoc, el LLM debe reaprender a relacionar la entrada visual con su razonamiento textual sin olvidar el texto. InternVL3 (Zhu et al., abril de 2025) rechaza el enfoque post-hoc: un solo preentrenamiento, con texto y multimodalidad intercalados desde el primer paso. El resultado iguala a Gemini 2.5 Pro en MMMU-Pro con 78B de parámetros y pesos abiertos. Esta lección examina el argumento a favor del preentrenamiento nativo y qué cambia al adoptarlo.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript (stdlib, mezclador de corpus de entrenamiento)
**Prerrequisitos:** Fase 12 · 05, Fase 12 · 07 (recetas)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Explicar por qué el entrenamiento post-hoc de VLM acumula deuda de alineamiento, citando los tres síntomas medibles (olvido catastrófico, deriva de respuestas, inconsistencia visual-textual).
- Describir la mezcla del corpus de preentrenamiento nativo de InternVL3 y por qué importa la proporción de texto : intercalado : caption.
- Comparar V2PE (variable visual position encoding) con el M-RoPE de Qwen2-VL.
- Identificar las optimizaciones de despliegue Visual Resolution Router (ViR) y Decoupled Vision-Language (DvD).

## El problema

El entrenamiento post-hoc de VLM es el predeterminado. LLaVA, BLIP-2, Qwen-VL, Idefics — todos toman un LLM ya preentrenado (Llama, Vicuna, Qwen, Mistral) y le agregan visión. Las etapas de entrenamiento típicamente son:

1. LLM congelado + codificador de visión congelado + proyector entrenable, entrenados en pares de caption para alinear los embeddings.
2. Descongelar el LLM, entrenar con datos de instrucciones (LLaVA-Instruct, ShareGPT4V).
3. Ajuste fino opcional por tarea.

Aparecen tres síntomas de la deuda de alineamiento:

- Olvido catastrófico. El VLM post-hoc olvida las habilidades de solo texto. Las puntuaciones en GSM8K caen 5-10 puntos. Las de Hellaswag caen. Los agentes de texto puro retroceden.
- Deriva de respuestas. Pequeños cambios de formulación de la misma pregunta visual reciben respuestas distintas. El codificador de visión se conecta al LLM con vínculos más débiles que los propios tokens del LLM.
- Inconsistencia visual-textual. El VLM puede describir una imagen correctamente y luego responder una pregunta contradiciendo su propia descripción. Los tokens visuales no participan igual que el texto en las comprobaciones internas de consistencia del LLM.

Estos síntomas están bien documentados. La Sección 4 de MM1.5 los cuantifica. Las ablations de LLaVA-OneVision los insinúan. El preentrenamiento nativo es la respuesta.

## El concepto

### Preentrenamiento multimodal nativo

InternVL3 entrena desde cero sobre un corpus que es nativamente multimodal desde el primer paso. La mezcla es:

- 40% datos solo de texto (FineWeb, Proof-Pile-2, etc.)
- 35% datos intercalados de imagen-texto (OBELICS, estilo MMC4)
- 20% datos emparejados imagen-caption
- 5% datos video-texto

Los tokens visuales, los tokens de texto y las interacciones cross-modal participan todos en la misma pérdida desde el primer paso de gradiente. Sin preentrenamiento de alineamiento, sin etapa de congelación del proyector, sin olvido catastrófico del que recuperarse.

El entrenamiento es de una sola etapa para el modelo base. El instruction tuning viene después, pero el modelo base ya entiende los tokens visuales como ciudadanos de primera clase.

### V2PE (variable visual position encoding)

Qwen2-VL usa M-RoPE con una asignación fija de ejes. InternVL3 introduce V2PE: la codificación posicional varía según el tipo de modalidad (texto, imagen, video) con un escalado aprendible. En la práctica:

- Los tokens de texto reciben posición 1D (índice de texto).
- Los parches de imagen reciben posición 2D (fila, columna).
- Los fotogramas de video reciben posición 3D (tiempo, fila, columna).

Los tres comparten la misma base de frecuencias de RoPE, pero la asignación de dimensiones ocultas por banda es un parámetro aprendido en lugar de una división fija. Libertad para equilibrar la resolución de frecuencia temporal frente a la espacial durante el preentrenamiento.

La afirmación de ablation de V2PE: 1-2 puntos en benchmarks de video sobre M-RoPE con el mismo cómputo. No es una revolución, pero es más limpio.

### Visual Resolution Router (ViR)

Optimización de despliegue. No todas las imágenes necesitan codificación a resolución completa. Una foto con un solo objeto en bajo detalle desperdicia tokens si se codifica a los 1280px nativos. ViR es un clasificador pequeño que predice la resolución mínima necesaria para responder la pregunta, antes de codificar.

El enrutamiento tiene tres niveles: baja resolución (256 tokens), media (576), alta (2048+). Para el 60% de las consultas en el tráfico de producción, basta con baja o media. Efecto neto: 2-3x de rendimiento a igual calidad.

### Despliegue Decoupled Vision-Language (DvD)

Cuando sirves un VLM grande, el codificador de visión se ejecuta una vez por imagen, pero el LLM se ejecuta de forma autorregresiva por cada token de salida. Los dos componentes tienen cuellos de botella distintos (visión = ancho de banda de memoria de GPU para conv + atención; LLM = caché KV). DvD los separa en GPUs distintas, con streaming entre ellas.

Para un modelo de 8B + codificador de 400M, DvD aproximadamente duplica el rendimiento por nodo en comparación con co-ubicarlos.

### Calidad en una sola etapa vs múltiples etapas

La afirmación principal de benchmarks de InternVL3: a 78B de parámetros, igualar el MMMU-Pro de Gemini 2.5 Pro. A 38B, igualar GPT-4o. A 8B, liderar el ranking de los abiertos de 8B. Todo con una receta de preentrenamiento en una sola etapa + instruction tuning.

La hipótesis de la deuda de alineamiento es medible: InternVL3-8B pierde menos puntos en benchmarks de texto (MMLU, GSM8K) que Qwen2.5-VL-7B por unidad de ganancia en benchmarks de visión. El modelo es más generalista porque el entrenamiento fue una sola pieza, no dos.

### InternVL3.5 e InternVL-U

InternVL3.5 (agosto de 2025) escala la receta. Mismo enfoque de preentrenamiento nativo, más datos, más parámetros. Las mejoras en MMMU son incrementales.

InternVL-U (2026) agrega generación unificada — salida de imagen mediante cabezas MMDiT sobre el mismo backbone. La "U" viene de "Understanding + generation" (comprensión + generación), en la línea de los modelos unificados estilo Transfusion (Lección 12.13). El mismo backbone de preentrenamiento nativo soporta tanto cabezas de comprensión como de generación.

### Contrapartidas del preentrenamiento nativo

El preentrenamiento nativo no es gratis:

- Cómputo. Entrenar un VLM nuevo desde cero cuesta lo mismo que entrenar un LLM de texto — millones de horas de GPU. La adaptación post-hoc reutiliza pesos de LLM existentes y ahorra la mayor parte del costo.
- Datos. Los corpus intercalados de imagen-texto a gran escala son escasos. OBELICS tiene 141M de documentos; MMC4, 571M. El texto solo ya se consigue a 15T de tokens. La escasez de datos de preentrenamiento multimodal es una restricción dura.
- Reutilización del LLM base. El preentrenamiento nativo renuncia a la opción de incorporar un LLM nuevo más adelante. El post-hoc permite sustituir Llama-3.1 por Llama-4 reentrenando solo el adaptador.

La apuesta de InternVL3: la deuda de alineamiento es peor que la pérdida en reutilización. Los benchmarks respaldan la afirmación. El costo de producción disuade a los laboratorios futuros de replicarla de forma barata. Los VLM post-hoc seguirán existiendo porque siguen siendo más baratos para la mayoría de los proyectos.

```figure
l5-native-pretrain
```

## Úsalo

`code/main.py` es un mezclador de corpus de entrenamiento y un simulador del router ViR. Hace lo siguiente:

- Toma una mezcla de corpus objetivo (%texto, %intercalado, %caption, %video) y calcula los pasos esperados por modalidad.
- Simula el enrutamiento ViR sobre un lote de consultas (distribución: 50% de bajo detalle, 30% medio, 20% de alto detalle) e informa el conteo promedio de tokens.
- Informa estimaciones de rendimiento de DvD dados los FLOPs del codificador frente a los del LLM.
- Imprime una comparación lado a lado de post-hoc vs preentrenamiento nativo en parámetros, cómputo, datos y síntomas esperados de deuda de alineamiento.

## Entrégalo

Esta lección produce `outputs/skill-native-vs-posthoc-auditor.md`. Dado un plan de entrenamiento de VLM propuesto, audita si conviene la vía nativa o la post-hoc, señala el riesgo de deuda de alineamiento y recomienda una mezcla de corpus. Úsalo cuando estés dimensionando un nuevo proyecto de VLM abierto y necesites elegir la estrategia de entrenamiento.

## Ejercicios

1. Estima el delta de cómputo entre InternVL3-8B (preentrenamiento nativo) y LLaVA-OneVision-7B (post-hoc). ¿Cuál es aproximadamente la proporción de horas de GPU? ¿Qué explica la brecha?

2. InternVL3 reporta 40% texto / 35% intercalado / 20% caption / 5% video. Si tu tarea objetivo depende mucho del video, propone una nueva proporción y argumenta por qué el modelo base todavía necesita una cantidad sustancial de datos de texto y captions.

3. Lee la Sección 4 de MM1.5 sobre el olvido. Nombra el benchmark exacto donde el entrenamiento post-hoc mostró la mayor regresión. ¿Cuánto costó esa regresión?

4. ViR enruta el 60% del tráfico a codificación de baja resolución. ¿Qué tipos de consultas enruta mal (las envía a baja resolución cuando se necesitaba alta)? Propón tres modos de fallo del router.

5. DvD separa la visión y el LLM en GPUs distintas. ¿Bajo qué patrón de tráfico DvD perjudica el rendimiento en lugar de mejorarlo?

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Preentrenamiento multimodal nativo | "Desde cero y en conjunto" | Los tokens de texto + imagen + video participan en la pérdida desde el paso 1, no se agregan después |
| Deuda de alineamiento | "Penalización post-hoc" | Regresión medible en habilidades de texto y consistencia de respuestas que proviene de acoplar visión a un LLM congelado |
| V2PE | "Codificación posicional visual variable" | Asignación de codificación posicional aprendible por modalidad; sucesor del M-RoPE de InternVL3 |
| ViR | "Router de resolución" | Clasificador pequeño que elige la resolución mínima necesaria por consulta antes de codificar, ahorrando tokens de inferencia |
| DvD | "Despliegue desacoplado" | Codificador de visión en una GPU, LLM en otra, con entrega por streaming; duplica el rendimiento de los VLM grandes |
| InternVL-U | "Comprensión + generación unificadas" | Continuación de 2026 que agrega cabezas de generación de imagen al backbone de preentrenamiento nativo |
| Corpus intercalado | "OBELICS / MMC4" | Documentos con texto e imágenes en orden de lectura natural; la materia prima del preentrenamiento nativo |

## Lecturas adicionales

- [Chen et al. — InternVL 1 (arXiv:2312.14238)](https://arxiv.org/abs/2312.14238)
- [Zhu et al. — InternVL3 (arXiv:2504.10479)](https://arxiv.org/abs/2504.10479)
- [InternVL3.5 (arXiv:2508.18265)](https://arxiv.org/abs/2508.18265)
- [InternVL-U (arXiv:2603.09877)](https://arxiv.org/abs/2603.09877)
- [Zhang et al. — MM1.5 (arXiv:2409.20566)](https://arxiv.org/abs/2409.20566)