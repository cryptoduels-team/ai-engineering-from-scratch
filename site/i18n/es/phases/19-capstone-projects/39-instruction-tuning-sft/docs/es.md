# Proyecto final 39: Ajuste fino supervisado para seguir instrucciones

> Un modelo base preentrenado puede continuar una secuencia pero no puede seguir una instrucción. El ajuste fino supervisado es el cambio más pequeño que corrige esto: alimentar al modelo con ejemplos emparejados de una instrucción y una respuesta deseada, y entrenar el cuerpo para predecir los tokens de la respuesta. El truco está en que solo quieres que la pérdida cuente la respuesta, no la instrucción. Esta lección construye un bucle SFT al estilo Alpaca con una función collate personalizada que enmascara los tokens de la instrucción con `ignore_index=-100`, entrena con 200 pares instrucción-respuesta y evalúa en una partición held-out mediante exact-match.

**Tipo:** Construir
**Lenguajes:** Python (torch, numpy)
**Prerrequisitos:** Fase 19, lecciones 30-37 (trayectoria LLM de PLN: tokenizador, tabla de embeddings, bloque de atención, cuerpo del transformer, bucle de pre-entrenamiento, checkpointing, generación, perplejidad)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Formatear datos emparejados instrucción-respuesta en una única secuencia causal con tokens de frontera explícitos.
- Construir una función collate que enmascare los tokens de la instrucción para que la entropía cruzada solo cuente los tokens de la respuesta.
- Entrenar un cuerpo transformer diminuto bajo el objetivo SFT y observar cómo se mueve la métrica de evaluación.
- Implementar generación greedy y con muestreo por temperatura que respete la frontera de inicio de la respuesta.
- Calcular exact-match en el conjunto held-out sobre las completaciones generadas.

## El problema

Un modelo base entrenado con predicción del siguiente token no tiene idea de qué es una instrucción. Muéstrale la cadena `"What is the capital of France?"` y continuará la pregunta o inventará una frase nueva. El modelo tiene el lenguaje pero no el contrato de formato.

El contrato SFT es una plantilla de cadena. Cada ejemplo de entrenamiento se convierte en una única secuencia con tres regiones:

```text
<INST> What is the capital of France? <RESP> The capital of France is Paris.
```

Los tokens de frontera son tokens especiales reservados en tiempo de entrenamiento. El modelo aprende que todo lo que sigue a `<RESP>` es la respuesta y que la respuesta es lo que se califica. El objetivo de siguiente token del modelo base sigue vigente; simplemente se entrena sobre un corpus donde cada ejemplo tiene esta forma.

Pero hay una trampa. Si alimentas la secuencia completa a una pérdida de entropía cruzada estándar, estás entrenando al modelo para predecir también los tokens de la instrucción. La instrucción ya está dada. Quieres gradiente cero en esas posiciones. La solución es la máscara.

## El concepto

```mermaid
flowchart LR
  Pair[instrucción + respuesta] --> Tmpl[aplicar plantilla<br/>tokens INST + RESP]
  Tmpl --> Tokens[ids de tokens]
  Tokens --> Mask[máscara de pérdida<br/>-100 en la instrucción]
  Mask --> Model[cuerpo transformer + cabeza LM]
  Model --> CE[entropía cruzada<br/>ignore_index=-100]
  CE --> Step[retropropagación y paso del optimizador]
```

`ignore_index` es una característica de `torch.nn.functional.cross_entropy`. Cualquier posición objetivo igual a `ignore_index` aporta pérdida cero y gradiente cero. La convención en PyTorch es `-100`. La función collate construye dos tensores por ejemplo: `input_ids` (la secuencia completa) y `labels` (una copia de `input_ids` con las posiciones de instrucción sobrescritas por `-100`).

El modelo ve la secuencia completa durante el paso hacia adelante; la atención puede atender a la instrucción. La pérdida solo cuenta los tokens de la respuesta. Esto es exactamente lo que quieres: condicionar en la instrucción, predecir la respuesta.

## Los datos

Se generan doscientos pares instrucción-respuesta de forma determinista en `main.py`. Cubren seis tipos de tareas:

- factual de respuesta única (capital de X)
- aritmética
- extracción de listas
- resumen de una frase
- código (print, sort)
- definición

Cada tarea tiene una instrucción con plantilla y una respuesta determinista. Esto es simple a propósito. El exact-match es frágil, y la lección usa un fixture donde la respuesta correcta es una cadena específica. Los conjuntos de datos SFT reales necesitan métricas difusas; el principio es idéntico.

Las particiones son 160 de entrenamiento y 40 de prueba. El conjunto de prueba cubre los seis tipos de tareas, de modo que se puede reportar el exact-match por categoría.

## Tokenización y padding

El tokenizador es de nivel de byte con tres especiales reservados:

- `INST_ID = 256`: marca el inicio de la región de instrucción.
- `RESP_ID = 257`: marca la frontera entre instrucción y respuesta.
- `PAD_ID = 258`: padding para lotes de longitud variable.

La secuencia es `[INST] inst_bytes [RESP] resp_bytes [PAD]*`. La función collate:

1. Tokeniza cada ejemplo.
2. Aplica padding a cada ejemplo del lote hasta la longitud de la secuencia más larga del lote.
3. Construye `labels` = `input_ids` desplazado en uno (objetivo del LM causal), con:
   - La región de instrucción reemplazada por `-100`.
   - La región de padding reemplazada por `-100`.
   - La propia posición de frontera `RESP_ID` reemplazada por `-100` (no se entrena al modelo para predecir el token de frontera; predice lo que sigue).

```mermaid
flowchart TD
  Batch[(ejemplos)] --> Tok[codificar + insertar especiales]
  Tok --> Pad[rellenar al más largo]
  Pad --> Shift[desplazar etiquetas uno]
  Shift --> Mask[fijar -100 en<br/>inst / pad / frontera]
  Mask --> Out[(input_ids, labels)]
```

El desplazamiento es el truco causal estándar: la posición `i` de `input_ids` predice la posición `i+1`, por eso `labels[i] = input_ids[i+1]` (con la última posición eliminada de la entrada y la primera eliminada del objetivo). La máscara se aplica después del desplazamiento para que caiga en las posiciones correctas.

## Entrenamiento

```mermaid
flowchart LR
  DL[Cargador de entrenamiento<br/>200 pares] --> Fwd[propagación hacia delante]
  Fwd --> Logits[B x T x V]
  Logits --> Loss[CE con máscara -100]
  Loss --> Bwd[retropropagación]
  Bwd --> Opt[Optimizador Adam]
  Opt --> Body[(cuerpo actualizado)]
```

El bucle es el bucle SFT estándar de PyTorch. Adam, tasa de aprendizaje en torno a 3e-4 a 1e-3, de diez a veinte épocas en este fixture, sin scheduler. El modelo es lo bastante pequeño (dimensión oculta 96, 2 bloques, longitud máxima 64) para entrenar hasta convergencia en CPU en menos de dos minutos.

Cada cinco épocas el bucle ejecuta un pequeño pase de evaluación sobre el conjunto held-out e imprime el exact-match. Ver el exact-match pasar de 0.0 en la época uno a algo como 0.85 en la época quince es la recompensa de la lección: puedes ver al modelo aprendiendo el formato y las respuestas al mismo tiempo.

## Generación

En la evaluación, el modelo recibe el prefijo de instrucción `[INST] inst_bytes [RESP]` y genera tokens hasta que:

- la secuencia alcanza `max_len`, o
- el modelo emite una heurística de parada especial: dos bytes consecutivos de fin de frase (`.`, `!`, `?`).

La lección incluye decodificación greedy además de un muestreador de temperatura opcional. El exact-match usa greedy porque la temperatura haría estocástica la métrica. Los sistemas reales suelen muestrear y luego juzgar de forma difusa; ese pipeline es la lección 41.

## Evaluación con exact-match

El exact-match es la métrica de texto más estricta. La cadena de la respuesta predicha se normaliza (minúsculas, eliminar espacios en blanco, colapsar dobles espacios) y se compara con la respuesta de referencia, normalizada de la misma manera. La métrica es 1 o 0 por ejemplo. El agregado es la media.

Los pipelines SFT reales complementan el exact-match con F1 a nivel de token (lección 41) y un modelo juez. El exact-match sigue siendo útil porque es inequívoco; si dice 0.7, exactamente el 70 por ciento de las instrucciones de prueba produjo la respuesta gold carácter por carácter.

```figure
cc-sft-loss-mask
```

## Lo que vas a construir

La implementación es un único `main.py` más pruebas.

1. `InstructionTokenizer`: codificador de nivel de byte con especiales reservados. Codifica ya sea un prefijo de instrucción o un par completo.
2. `make_dataset`: genera 200 pares de los seis tipos de tareas con una semilla fija.
3. `SFTDataset`: devuelve `(input_ids, labels)` por ejemplo, con la máscara ya aplicada.
4. `sft_collate`: padding dinámico, construye el tensor del lote, establece `-100` en las posiciones de instrucción y de padding.
5. `TinyGPT`: cuerpo transformer más una cabeza LM tied o untied.
6. `train_sft`: el bucle SFT, con hooks de evaluación por época.
7. `generate`: decodificación causal a partir de un prefijo, greedy o muestreada, con la heurística de parada.
8. `exact_match`: comparación de cadenas normalizada, devuelve un flotante en `[0, 1]`.
9. `run_demo`: construye los datos, entrena durante veinte épocas, evalúa, imprime un desglose por categoría y termina con código cero en caso de éxito.

## Por qué importa la máscara

Sin la máscara, la pérdida trata los tokens de la instrucción como objetivos. El modelo aprende a predecir la instrucción. Este es un objetivo diferente y produce un modelo peor en dos sentidos. Primero, la capacidad del modelo se desperdicia reconstruyendo entradas que el usuario siempre proporciona. Segundo, la pérdida de la respuesta es más pequeña en la suma del gradiente porque los tokens de instrucción superan en número a los de respuesta en la mayoría de los lotes; la tasa de aprendizaje efectiva del optimizador sobre la parte que te importa es más baja de lo que pretendes. La máscara no es un pulido; es el objetivo.

## Objetivos adicionales

- Añade un warmup de la tasa de aprendizaje seguido de un decaimiento coseno. El SFT es más sensible a la LR que el pre-entrenamiento.
- Añade registro de la pérdida por token y grafica la curva de pérdida a lo largo del entrenamiento. Notarás que las primeras épocas están dominadas por tokens de plantilla (`<RESP>`, prefijos comunes) y las últimas por los tokens de la respuesta real.
- Extiende la evaluación a BLEU-1 o chrF. El exact-match subestima a los modelos que producen una paráfrasis con la misma respuesta.
- Añade una plantilla de chat con formato multiturno y entrena con un fixture que incluya preguntas de seguimiento.

La implementación te da el contrato de formato, la máscara y el bucle. El cambio de objetivo, de modelo base a seguidor de instrucciones, es una única función collate.