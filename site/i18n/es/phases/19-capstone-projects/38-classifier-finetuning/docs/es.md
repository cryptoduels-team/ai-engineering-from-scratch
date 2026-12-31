# Proyecto final 38: ajuste fino de un clasificador mediante sustitución de la cabeza

> El primer capstone del Track B. Un modelo de lenguaje preentrenado es una pila de bloques de autoatención que termina en una cabeza de predicción de tokens. Cuando lo que quieres es spam frente a ham, la cabeza está mal, pero el cuerpo está mayormente bien. Esta lección arranca la cabeza, pega una capa lineal de dos clases sobre la representación agrupada (pooled) y entrena el clasificador de dos maneras distintas: solo la última capa, y ajuste fino completo. La evaluación es precisión, recall y F1 sobre una partición apartada. Aprendes qué te da cada estrategia y qué te cuesta.

**Tipo:** Construir
**Lenguajes:** Python (torch, numpy)
**Prerrequisitos:** Fase 19, lecciones 30-37 (Track NLP LLM: tokenizador, tabla de embeddings, bloque de atención, cuerpo transformer, bucle de preentrenamiento, checkpointing, generación, perplejidad)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Reemplazar la cabeza de un modelo de lenguaje por una cabeza de clasificación sin reinicializar el cuerpo.
- Implementar dos regímenes de entrenamiento: cuerpo congelado (solo cabeza) y ajuste fino completo, compartiendo un único bucle de entrenamiento.
- Construir un pipeline de datos consciente del tokenizador que aplique padding, enmascare el padding y agrupe la salida de la atención.
- Calcular precisión, recall, F1 y una matriz de confusión a partir de logits crudos.
- Razonar sobre el compromiso entre número de parámetros, tiempo de entrenamiento y margen de mejora.

## El problema

Preentrenaste un transformer pequeño sobre un corpus genérico. La cabeza de salida proyecta el último estado oculto a un vocabulario de 1000 tokens. Ahora tienes 800 mensajes SMS etiquetados como spam o ham y quieres un clasificador binario. Existen tres opciones.

La opción equivocada es entrenar un clasificador nuevo desde cero con 800 ejemplos. El cuerpo del modelo preentrenado ya codifica estructura útil: identidad de palabras, posición, coocurrencia simple. Deshacerse de él desperdicia el cómputo que lo construyó.

Las dos opciones correctas son la sustitución de la cabeza con el cuerpo congelado, y la sustitución de la cabeza con el cuerpo entrenable. El entrenamiento de solo cabeza es rápido, casi gratuito en memoria y rara vez sobreajusta con tan pocos datos. El ajuste fino completo es más lento, puede sobreajustar con pocos datos, pero alcanza mayor exactitud cuando el dominio descendente se aleja del corpus de preentrenamiento.

Esta lección construye ambos, para que puedas compararlos sobre el mismo fixture.

## El concepto

```mermaid
flowchart LR
  T[Tokens] --> E[Embeddings de token + posición]
  E --> B[Cuerpo transformer<br/>N bloques]
  B --> H1[Antiguo: cabeza LM<br/>proyección de vocabulario]
  B --> H2[Nueva: cabeza clasificadora<br/>lineal a 2 logits]
  H2 --> L[Pérdida de entropía cruzada<br/>vs etiqueta]
```

El modelo es una función `f_theta(tokens) -> hidden_states`. La cabeza es una función `g_phi(hidden) -> logits`. Sustituir la cabeza significa conservar `theta` y reemplazar `g_phi`. Los parámetros del cuerpo son la parte costosa. La cabeza es una única capa lineal.

Dos conjuntos de parámetros entrenables importan:

- `theta` (el cuerpo): decenas de miles de pesos por bloque de atención.
- `phi` (la cabeza): `hidden_dim * num_classes` pesos más un sesgo.

En el entrenamiento de solo cabeza calculas gradientes respecto a `phi` y los pones a cero respecto a `theta`. PyTorch permite hacerlo fijando `requires_grad=False` en los parámetros del cuerpo. El optimizador entonces solo ve la cabeza y el cuerpo permanece congelado.

En el ajuste fino completo dejas que los gradientes fluyan hacia atrás a través de toda la pila. Los pesos del cuerpo se desplazan para ajustarse al objetivo de clasificación. El riesgo es el olvido catastrófico con pocos datos: el preentrenamiento del cuerpo queda diluido por el ruido del sobreajuste.

## La cuestión del pooling

Un clasificador necesita un vector por secuencia, no un vector por token. Tres opciones habituales:

- **Pool de media (mean pool)**: promedia los estados ocultos a lo largo de la secuencia, ponderado por la máscara de atención.
- **Pool CLS**: antepone un token especial y usa solo su salida. Esto es lo que hace BERT.
- **Pool del último token**: usa el último token que no es de padding. Esto es lo que hacen los clasificadores de la clase GPT.

Esta lección usa mean pooling con ponderación explícita por la máscara de atención. Es el más simple, da una señal estable en cualquier longitud de secuencia y no requiere preentrenar un token CLS.

```mermaid
flowchart LR
  H[Estados ocultos<br/>B x T x D] --> M[Enmascarar los pads]
  M --> S[Sumar sobre T]
  S --> N[Dividir por<br/>cuenta sin pads]
  N --> P[Pooled<br/>B x D]
  P --> C[Cabeza clasificadora<br/>D x 2]
```

## Los datos

Ochocientos mensajes SMS, balanceados en 400 spam y 400 ham, se generan de forma determinista en `code/main.py`. El generador usa una semilla fija, elige plantillas y sustituye los rellenos de las ranuras, y emite mensajes de entre 5 y 25 tokens de longitud. Los conjuntos de datos reales tienen ruido que este fixture no tiene. El objetivo del fixture es la reproducibilidad.

Los datos se dividen 80/20: 640 de entrenamiento, 160 de prueba. Las particiones son estratificadas, así que el conjunto de prueba conserva el balance 50/50. Un conjunto apartado con un balance conocido permite leer la precisión y el recall como cifras honestas.

## Las métricas

Clasificación binaria con la clase 1 como clase positiva (spam). Los conteos son:

- `TP`: predicho spam, era spam.
- `FP`: predicho spam, era ham.
- `FN`: predicho ham, era spam.
- `TN`: predicho ham, era ham.

Las tres métricas principales:

- `precision = TP / (TP + FP)`. De los mensajes marcados como spam, ¿qué fracción lo son realmente?
- `recall = TP / (TP + FN)`. Del spam real, ¿qué fracción marcó el modelo?
- `F1 = 2 * P * R / (P + R)`. La media armónica de las dos.

Una matriz de confusión imprime los cuatro conteos como una cuadrícula de 2x2. La demo escribe esto en stdout para ambos regímenes de entrenamiento.

```figure
cap-classifier-head-swap
```

## Arquitectura

```mermaid
flowchart TD
  Toks[(Fixture de SMS<br/>800 etiquetados)] --> Tok[ByteTokenizer<br/>vocab 260]
  Tok --> DS[ClassificationDataset<br/>pad + máscara]
  DS --> DL[DataLoader<br/>batched]
  DL --> M[Clasificador<br/>cuerpo + mean-pool + cabeza]
  M --> L[Pérdida de entropía cruzada]
  L --> O[Optimizador Adam]
  O -->|solo cabeza| M
  O -->|ajuste completo| M
  M --> E[Evaluador<br/>P / R / F1]
```

El cuerpo es un transformer deliberadamente diminuto: vocabulario 260, oculto 64, 4 cabezas de atención, 2 bloques, secuencia máxima 32. Es lo bastante pequeño para entrenar ambos regímenes hasta la convergencia en menos de noventa segundos en CPU. No se preentrena en la lección; en su lugar, el helper `pretrain_quick` hace cinco épocas de entrenamiento LM sobre el texto del mismo fixture para darle al cuerpo un punto de partida no trivial. Esto mantiene la lección autocontenida.

## Qué vas a construir

La implementación es un solo `main.py` más un módulo de pruebas (`code/tests/test_main.py`).

1. `ByteTokenizer`: mapea bytes a ids y reserva un id de padding.
2. `Block`: un bloque transformer con atención multi-cabeza y una capa feed-forward. Pre-norm.
3. `LMBody`: embeddings de token + posición más una pila de bloques. Devuelve los estados ocultos.
4. `MeanPool`: promedio ponderado por la máscara sobre el eje de secuencia.
5. `Classifier`: cuerpo, pool y cabeza lineal. El cuerpo es la misma instancia en ambos regímenes.
6. `freeze_body` y `unfreeze_body`: conmutan `requires_grad` en los parámetros del cuerpo.
7. `train_classifier`: un único bucle compartido. Acepta el modelo y un optimizador configurado para el grupo de parámetros que sea entrenable.
8. `evaluate`: ejecuta el conjunto de prueba y devuelve `Metrics(precision, recall, f1, confusion)`.
9. `run_demo`: preentrena brevemente el cuerpo, entrena y evalúa primero solo cabeza y luego completo, imprime ambos informes y termina con código de salida cero.

## Por qué importa la comparación

El régimen de solo cabeza suele entrenar más rápido y fallar por subajuste de manera más benigna. En este fixture, tras veinte épocas de entrenamiento de solo cabeza, normalmente verás precisión cercana a 0.9 y recall cercano a 0.85. El ajuste fino completo tarda unas tres veces más y queda a un par de puntos por encima o por debajo, según la semilla aleatoria.

La lección no elige un ganador. Te enseña a leer las cifras y el costo. Con 800 ejemplos y un cuerpo diminuto, solo cabeza es la decisión correcta. Con 80.000 ejemplos y un cuerpo más grande, el ajuste fino completo empieza a valer la pena. El contrato que te llevas de esta lección es la API: la misma función `train_classifier` maneja ambos casos, y el conmutador es una sola llamada.

## Objetivos de ampliación

- Añade un tercer régimen que descongela únicamente el último bloque. Esto a veces se llama ajuste fino parcial. Cuesta menos que el FT completo y aprende más que solo cabeza.
- Añade un scheduler de tasa de aprendizaje. Un calendario coseno sobre la cabeza junto con una tasa constante menor sobre el cuerpo es una configuración común en producción.
- Sustituye el mean pooling por un pool de atención aprendido: una capa de atención pequeña con una única query aprendida. Esto suele superar al pool de media en secuencias más largas.

La implementación te da los hooks. Las pruebas fijan el contrato. Queda en tus manos empujar las cifras.