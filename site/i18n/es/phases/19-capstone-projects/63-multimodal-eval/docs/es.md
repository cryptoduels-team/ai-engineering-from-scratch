# Evaluación multimodal

> El entrenamiento es la mitad del ciclo. La otra mitad es la medición. Esta lección construye tres superficies de evaluación a partir de primitivas: recuperación imagen-descripción reportada como R@1, R@5, R@10; visual question answering reportado como precisión de coincidencia exacta; e image captioning reportado como BLEU-4. Cada métrica es una función sobre las salidas del modelo y una suite de evaluación sintética que se ejecuta en segundos.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones 58-62 de la Fase 19 (fundamentos del Track E: encoder, transformer, proyección, fusión con cross-attention, preentrenamiento)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Calcular Recall@K a partir de una matriz de similitud entre embeddings de imágenes y descripciones.
- Calcular la precisión de coincidencia exacta en VQA a partir de un modelo que mapea pares (imagen, pregunta) a un vocabulario de respuestas fijo.
- Calcular BLEU-4 a partir de secuencias de tokens generadas y de referencia sin ninguna biblioteca externa.
- Ejecutar las tres evaluaciones contra una suite sintética construida sobre el modelo entrenado de la lección 62.

## El problema

La tentación es declarar terminado un modelo multimodal cuando la pérdida de entrenamiento se estanca. La pérdida de entrenamiento mide el ajuste sobre la distribución de entrenamiento; no mide si el modelo puede ordenar pares en un lote held-out, responder una pregunta o escribir una descripción que un humano aceptaría. Hay tres superficies de evaluación estándar:

- **Recuperación (R@1, R@5, R@10).** Construir el embedding conjunto para una descripción de consulta; ordenar todas las imágenes del pool de evaluación por similitud coseno; reportar si la imagen correspondiente cae en el top 1, top 5, top 10. La forma simétrica (imagen a texto) funciona de la misma manera.
- **Visual question answering (coincidencia exacta).** Dados (imagen, pregunta), el modelo emite un token de respuesta. La coincidencia exacta es de un bit por muestra: ¿la respuesta predicha fue igual a la respuesta de referencia? Promediar sobre el conjunto de evaluación.
- **Captioning (BLEU-4).** Generar una descripción. Calcular la media geométrica de las precisiones de 1-gram a 4-gram frente a descripciones de referencia, con una penalización por brevedad. La forma multi-referencia es la estándar (una imagen, varias descripciones de referencia).

Cada métrica es una función ligera. La lección las construye todas en código para que la matemática sea concreta y la superficie quede bajo tu control. Las suites de benchmark reales (MS-COCO, VQA v2, GQA, OK-VQA) encajan en las mismas formas de función.

## El concepto

```mermaid
flowchart TB
  Model[modelo multimodal entrenado] --> Embed[embeddings conjuntos en el conjunto de evaluación]
  Embed --> Sim[matriz de similitud]
  Sim --> R1[R en 1]
  Sim --> R5[R en 5]
  Sim --> R10[R en 10]
  Model --> VQA[predecir token de respuesta por pregunta]
  VQA --> EM[exactitud de coincidencia exacta]
  Model --> Caps[subtítulos generados]
  Caps --> BLEU[BLEU-4 vs referencias]
```

### Recall@K a partir de una matriz de similitud

Construye la matriz de similitud coseno `(N, N)` entre los embeddings de imágenes y descripciones. Para cada fila, ordena las columnas por similitud descendente. Recall@K es la fracción de filas donde el índice de columna de la diagonal cae dentro de las primeras K posiciones. El Recall@K simétrico (descripción a imagen) se calcula sobre la matriz traspuesta. Se reportan ambos números. Para una evaluación con N=100, R@1 = 0.6 significa que 60 de las 100 descripciones recuperaron su imagen correcta como la coincidencia principal.

### Coincidencia exacta en VQA

Para cada (imagen, pregunta, respuesta), codifica la imagen, calcula el embedding de la pregunta, fusiona mediante el decoder y lee el siguiente token. El id del token predicho se compara con el id de referencia; es correcto si coinciden. Promedia sobre el conjunto de evaluación. Los datasets reales de VQA vienen con múltiples respuestas anotadas por humanos por pregunta y usan una fórmula de soft-accuracy (1.0 si al menos 3 de 10 anotadores coinciden, escalada por debajo); la lección usa coincidencia exacta de respuesta única por claridad.

### BLEU-4

```math
\text{BLEU-4} = \text{BP} \cdot \exp\big(\text{mean}(\log p_1, \log p_2, \log p_3, \log p_4)\big)
```

Donde `p_n` es la precisión de n-gramas modificada (recuento recortado de los n-gramas generados que aparecen en alguna referencia, dividido por el total de n-gramas generados), y `BP` es la penalización por brevedad:

```math
\text{BP} = \begin{cases} 1 & \text{si longitud generada} > \text{longitud de referencia} \\ \exp(1 - r/g) & \text{si no, donde } r \text{ es la longitud de referencia y } g \text{ la generada} \end{cases}
```

El suavizado es necesario para muestras pequeñas donde algún `p_n` es cero. La implementación usa el «método 1» de Chen y Cherry (sumar 1 al numerador y al denominador para cualquier recuento cero), que es el valor por defecto más seguro para regímenes de recuentos bajos.

### Suite de evaluación sintética

Una suite de evaluación de 50 muestras se construye en memoria a partir del mismo patrón de corpus simulado usado en la lección 62, con una semilla held-out. Tres listas componen la suite:

- `pairs`: 50 pares (image, caption_ids) para recuperación.
- `vqa`: 50 tripletas (image, question_ids, answer_id).
- `caps`: 50 entradas (image, [reference_caption_ids, ...]) con hasta 3 referencias por imagen.

La suite es determinista a partir de la semilla y está held-out respecto al corpus de entrenamiento, así que las métricas se calculan sobre datos que el modelo nunca vio. Persistir la suite en JSON queda como ejercicio (ver abajo).

| Métrica | Rango | Línea base aleatoria (N=50) |
|--------|-------|------------------------|
| R@1 | 0 a 1 | 0.02 (1 / N) |
| R@5 | 0 a 1 | 0.10 |
| R@10 | 0 a 1 | 0.20 |
| VQA EM | 0 a 1 | 1 / vocab |
| BLEU-4 | 0 a 1 | pequeño pero no cero |

Para una ejecución de entrenamiento de 50 pasos sobre datos sintéticos, no se espera que las métricas sean altas; se espera que estén por encima de la línea base aleatoria, que es lo que comprueba la demo.

```figure
ch-recall-window
```

## Constrúyelo

`code/main.py` implementa:

- `recall_at_k(sim_matrix, k)`, que devuelve un float en `[0, 1]` para ambas direcciones.
- `vqa_exact_match(predictions, references)`, que devuelve la media sobre la igualdad `int`.
- `bleu4(generated, references, smoothing=True)`, con soporte multi-referencia.
- `build_eval_suite(seed, n_samples, vocab_size, max_len)`, que devuelve tres listas de evaluación deterministas.
- `evaluate(model, suite)`, que ejecuta las tres métricas y devuelve un `dict` de números.
- Una demo que carga un modelo multimodal recién inicializado de la lección 62, lo evalúa, luego lo entrena durante 50 pasos y evalúa de nuevo, imprimiendo las métricas antes/después.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: la tabla de métricas antes/después muestra la recuperación mejorando desde un nivel casi aleatorio hacia la señal aprendida del modelo, el VQA mejorando por encima del azar y BLEU-4 mejorando (la estructura sintética basta para una mejora en la precisión de 4-gramas).

## Úsalo

Cada métrica se mapea directamente sobre un benchmark de producción:

- **Recuperación.** MS-COCO 5K val y Flickr30K son problemas de R@K sobre la misma matriz de similitud. ImageNet zero-shot también usa esa matriz, con un embedding de prompt por clase, pero reporta precisión de clasificación top-1, que es R@1 sobre los prompts de clase. Reemplaza la evaluación sintética por los archivos reales y la firma de la función queda igual.
- **VQA.** VQA v2, GQA, OK-VQA usan la misma forma de coincidencia exacta (con soft-acc en lugar de EM de respuesta única para VQA v2).
- **BLEU-4.** MS-COCO captioning, NoCaps y Flickr30K captioning usan todos BLEU-4 más CIDEr y METEOR. Añadir CIDEr es una función más.

Para benchmarks reales, cambia `build_eval_suite` por un loader real y conserva los cuerpos de las funciones. La matemática es agnóstica del benchmark.

## Pruebas

`code/test_main.py` cubre:

- recall@k devuelve 1.0 sobre una matriz de similitud identidad perfecta y 0.0 sobre una matriz invertida para k < N
- recall@k respeta el límite superior `k <= N`
- bleu4 devuelve 1.0 cuando lo generado es exactamente igual a una de las referencias
- bleu4 devuelve 0.0 con vocabularios disjuntos
- la coincidencia exacta en vqa es igual a la fracción de pares iguales
- build_eval_suite devuelve el número esperado de pares, ítems de vqa y entradas de descripciones

Ejecútalas:

```bash
python3 -m unittest code/test_main.py
```

## Ejercicios

1. Añade CIDEr a las métricas de captioning. CIDEr usa ponderación TF-IDF sobre los n-gramas, lo que recompensa los tokens informativos.

2. Implementa VQA con soft-accuracy: múltiples respuestas humanas por pregunta; la precisión es `min(human_count / 3, 1)` si alguna coincide. Replica VQA v2.

3. Añade una variante segura ante NaN de `bleu4` que maneje secuencias generadas vacías sin fallar.

4. Calcula la media del rango recíproco (mean reciprocal rank, MRR) junto a R@K. El MRR es sensible a dónde cae el ítem correcto más allá del top K; R@K es sensible a si cae dentro del top K.

5. Ejecuta la evaluación sobre el modelo en seis checkpoints durante el entrenamiento (paso 0, 10, 20, 30, 40, 50) y grafica la curva de aprendizaje. Comprueba que las trayectorias de las métricas siguen la trayectoria de la pérdida.

## Términos clave

| Término | Qué significa |
|------|---------------|
| R@K | Fracción de consultas donde la coincidencia correcta cae dentro de los primeros K resultados |
| Coincidencia exacta | La puntuación más simple de VQA: la respuesta predicha es igual a la referencia |
| BLEU-4 | Media geométrica de las precisiones de 1-gram a 4-gram, con penalización por brevedad |
| Multi-referencia | Una métrica de captioning acepta varias descripciones de referencia por imagen |
| Held-out | El conjunto de evaluación se muestrea con una semilla disjunta del corpus de entrenamiento |

## Lecturas adicionales

- Paper de VQA v2 para la fórmula de soft-accuracy y las estadísticas del conjunto de datos.
- Paper de CIDEr para el captioning con n-gramas ponderados por TF-IDF.
- El BLEU original (Papineni et al., 2002) para las variantes de suavizado.
- Los scripts de evaluación de captioning de MS-COCO para la implementación de referencia canónica.