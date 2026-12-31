# Preentrenamiento de visión-lenguaje

> El codificador, la proyección y el decodificador están conectados. Ahora hay que entrenarlos juntos. Dos objetivos dirigen el aprendizaje: una pérdida contrastiva imagen-texto (InfoNCE) que acerca los pares coincidentes en el espacio de embeddings conjunto, y una pérdida de modelado de lenguaje que pide al decodificador generar un caption para cada imagen. Combinadas, enseñan a la red tanto a encontrar la imagen correcta para un caption como a escribir un caption para la imagen.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones 30-37 de la Fase 19 (fundamentos del Track B)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar la pérdida contrastiva InfoNCE sobre un batch de pares imagen-caption.
- Componer la pérdida contrastiva con la pérdida de modelado de lenguaje autorregresivo.
- Sintetizar un corpus simulado de 200 pares imagen-caption sin descargar ningún dataset real.
- Ejecutar un bucle de entrenamiento de demostración de 50 pasos y observar la disminución de ambas pérdidas.

## El problema

Un modelo de visión-lenguaje necesita dos habilidades. Debe hacer ranking: dado un caption, encontrar la imagen correcta entre muchas. Debe generar: dada una imagen, escribir un caption. Preentrenar el modelo con una sola habilidad deja la mitad del sistema. CLIP domina el ranking, pero no puede generar captions. GPT-4V puede generarlos, pero usa una cabeza de recuperación separada para el ranking. El preentrenamiento multiobjetivo consigue ambas habilidades en una sola pasada.

InfoNCE se encarga de la mitad del ranking. Para un batch de N pares, el modelo trata los N pares coincidentes como positivos y los `N^2 - N` pares no coincidentes como negativos, y luego aplica una pérdida de entropía cruzada sobre la matriz de similitud `(N, N)` resultante. La pérdida LM se encarga de la mitad de la generación: predicción estándar del siguiente token condicionada a la imagen. Ambas pérdidas son diferenciables y comparten los pesos del codificador y del proyector; el decodificador entrena únicamente con la pérdida LM.

## El concepto

```mermaid
flowchart TB
  Batch[lote de N pares imagen-subtítulo] --> Enc[codificador de visión]
  Batch --> Tok[tokenizar subtítulos]
  Enc --> Pool[pool CLS + proyección]
  Tok --> TxtEnc[pool medio del codificador de texto]
  Pool --> ImgEmb[embeddings de imagen N x D]
  TxtEnc --> TxtEmb[embeddings de texto N x D]
  ImgEmb --> Sim[matriz de similitud N x N]
  TxtEmb --> Sim
  Sim --> CL[InfoNCE bidireccional]
  Enc --> Dec[decodificador de cross-attention]
  Tok --> Dec
  Dec --> LM[entropía cruzada de modelado de lenguaje]
  CL --> Total[contrastivo + LM]
  LM --> Total
```

### InfoNCE en un párrafo

Apila los N embeddings de imagen como filas y los N embeddings de texto como filas. Normaliza ambos con la norma L2. Calcula la matriz `N x N` `S = I T^T / tau` donde `tau` es una temperatura aprendida. Las entradas de la diagonal son los pares coincidentes; las entradas fuera de la diagonal son negativos. Aplica entropía cruzada con el objetivo `argmax` descendiendo por la diagonal: la fila `i` debe tener su entrada más alta en la columna `i`. Haz lo mismo simétricamente a lo largo de las columnas. El total es el promedio de las dos. Esta es la pérdida de CLIP en ocho líneas.

### La temperatura importa

La temperatura `tau` controla qué tan concentrada está la distribución softmax. Si es muy pequeña (por ejemplo, `tau = 0.01`), el gradiente proviene solo del negativo más difícil y el entrenamiento es ruidoso. Si es muy grande, el softmax se aplana y el gradiente desaparece. CLIP aprende `tau` como un parámetro; la demo de aquí hace lo mismo.

### Pérdida de modelado de lenguaje

El decodificador consume los tokens de memoria de la imagen vía cross-attention y predice el siguiente token de texto en cada posición. La pérdida es la entropía cruzada estándar con el objetivo de la posición siguiente. Las posiciones de padding quedan enmascaradas fuera de la pérdida.

### Combinación de las pérdidas

`total = contrastive + lm_weight * lm` donde `lm_weight` es un escalar (a menudo 1.0). Las dos pérdidas comparten gradientes hacia el codificador y la proyección; el decodificador recibe gradiente solo de la pérdida LM. Esta es la receta multitarea que usan CoCa y BLIP, con distintas ponderaciones. SigLIP conserva solo el término contrastivo y reemplaza el softmax por una pérdida de pares con sigmoide.

| Component | Tarea de la pérdida | Afecta a |
|-----------|--------------|---------|
| InfoNCE | Ranking de pares en el espacio conjunto | Codificador + proyección + cabeza de texto |
| LM | Predicción de tokens condicionada a la imagen | Codificador + proyección + decodificador |
| Combinada | Multitarea | Todo el stack |

### Por qué bastan 50 pasos para una demo

El corpus simulado es un conjunto sintético de 200 pares con imágenes aleatorias e ids de caption aleatorios. Tras 50 pasos de SGD con tamaño de batch 16, ambas pérdidas bajan visiblemente incluso si los valores absolutos se mantienen por encima de lo que alcanzaría un modelo con datos reales. El objetivo de la demo es confirmar que el cableado de los gradientes funciona de extremo a extremo y que añadir la pérdida LM no desestabiliza el objetivo contrastivo.

```figure
ch-infonce-diagonal
```

## Constrúyelo

`code/main.py` implementa:

- `MultimodalModel`, que combina un codificador ViT pequeño, el proyector MLP, un codificador muy pequeño del lado del texto (mean-pool sobre los ids embebidos) y el decodificador con cross-attention de la lección 61.
- `info_nce_loss(image_emb, text_emb, temperature)`, la pérdida contrastiva bidireccional estilo CLIP.
- `lm_loss(logits, target_ids, padding_id)`, entropía cruzada del siguiente token con enmascaramiento.
- `make_mock_corpus(seed, n_pairs)`, que devuelve 200 pares deterministas (imagen, caption_ids).
- Un bucle de entrenamiento de 50 pasos con tamaño de batch 16, optimizador Adam y un parámetro de log-temperatura aprendido. Ambas pérdidas se imprimen cada 5 pasos.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: la pérdida contrastiva baja de aproximadamente `ln(16) = 2.77` hacia 2.4; la pérdida LM baja desde una línea base aleatoria-uniforme de `ln(512) ≈ 6.24` hacia unos 4.7. Ambas disminuciones prueban que el gradiente está bien conectado. Los modelos reales entrenan durante millones de pasos; la dinámica es la misma.

## Úsalo

Esta es la misma receta de pérdidas que se usa en:

- **CLIP (2021).** Solo pérdida contrastiva imagen-texto, con una sonda de caption separada que usa un codificador congelado.
- **CoCa (2022).** Contrastivo imagen-texto más pérdida LM de captioning de imagen en un solo modelo. El patrón exacto que construye esta lección.
- **BLIP (2022) y BLIP-2.** Contrastivo más LM más una cabeza de emparejamiento imagen-texto. Tres pérdidas combinadas.
- **SigLIP (2023).** Sustituye InfoNCE por una pérdida de pares con sigmoide; mismo rol contrastivo, forma funcional distinta.
- **Familia LLaVA.** Entrenamiento en dos etapas donde la etapa uno es alineamiento (coseno sobre un LM congelado) y la etapa dos añade la pérdida LM con un LM descongelado. La lección 60 corresponde a la etapa uno; esta lección corresponde a la etapa dos.

## Pruebas

`code/test_main.py` cubre:

- La pérdida InfoNCE es simétrica entre las filas de imagen/texto
- La pérdida InfoNCE devuelve 0 cuando la matriz de similitud es una diagonal perfecta de números positivos grandes
- La pérdida LM enmascara correctamente las posiciones de padding
- el paso forward del modelo produce ambas pérdidas sin errores
- el bucle de entrenamiento de 5 pasos reduce la pérdida combinada

Ejecútalas:

```bash
python3 -m unittest code/test_main.py
```

## Ejercicios

1. Sustituye InfoNCE por una pérdida de pares con sigmoide estilo SigLIP y compara la convergencia en el corpus simulado.

2. Añade un paso de minería de hard negatives: cada dos batches, selecciona el par más difícil fuera de la diagonal del batch anterior y añádelo. Entrena y comprueba si la pérdida contrastiva baja más rápido.

3. Añade una cabeza binaria de emparejamiento imagen-texto sobre el embedding conjunto (verdadero/falso: ¿coinciden?) como una tercera pérdida, replicando la configuración de tres cabezas de BLIP.

4. Sustituye el corpus simulado por secuencias de ids de caption extraídas de una cadena de Markov cuya matriz de transición está condicionada al hash de la imagen. La pérdida de captioning debería bajar aún más porque hay una señal real aprendible.

5. Entrena el mismo modelo con `lm_weight = 0` y de nuevo con `lm_weight = 1`. Compara la pérdida contrastiva; la pérdida LM no debería degradar el objetivo de ranking.

## Términos clave

| Término | Qué significa |
|------|---------------|
| InfoNCE | Estimación contrastiva con ruido: entropía cruzada sobre una matriz de similitud |
| Temperature | Escalar que controla qué tan concentrada está la softmax contrastiva |
| Hard negative | Un par fuera de la diagonal que el modelo encuentra confuso, útil para el muestreo |
| LM loss | Entropía cruzada estándar del siguiente token en el lado del captioning |
| Espacio de embeddings conjunto | El espacio compartido donde viven los vectores de imagen y de texto tras la proyección |

## Lecturas adicionales

- El paper de CLIP para la receta contrastiva original.
- El paper de CoCa para contrastivo más captioning en un solo modelo.
- El paper de SigLIP para la variante de pérdida de pares con sigmoide y por qué escala mejor.