# Conjunto de datos tokenizado con ventana deslizante

> Una ejecución de preentrenamiento es una función de los ids de tokens a los gradientes. Esta lección construye la cinta transportadora que alimenta los ids.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones de la Fase 04, lecciones de Transformer de la Fase 07, Lección 30 de esta fase
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Convertir un corpus en bruto en un flujo de ids de tokens mediante una única llamada al tokenizador.
- Dividir el flujo de ids en ventanas de longitud fija con un paso de solapamiento configurable.
- Construir un Dataset de PyTorch que devuelva tensores de entrada y de objetivo para la predicción del siguiente token.
- Envolver el dataset en un DataLoader con un barajado determinista con semilla asignada por época.
- Razonar sobre el compromiso entre el paso, la redundancia y el tamaño efectivo del dataset.

```figure
cap-sliding-window
```

## El marco

Una ejecución de preentrenamiento lee un batch de ids de tokens a la vez y actualiza el modelo. La forma de cada batch está fijada por el contrato de entrenamiento. Para un modelo de lenguaje causal, el batch contiene `(B, T)` ids de entrada y `(B, T)` ids de objetivo, donde el objetivo es la entrada desplazada una posición a la izquierda. El trabajo del pipeline de datos es producir ese contrato a demanda, de forma determinista y reproducible, a partir de un corpus que puede ocupar varios gigabytes de texto en bruto.

Esta lección construye el pipeline. El tokenizador de la lección anterior convierte el texto en una lista plana y larga de ids. Una ventana deslizante corta esa lista en ejemplos de entrenamiento. Un Dataset personalizado expone los ejemplos como tensores. Un DataLoader los agrupa en batches y los baraja con una semilla conocida.

## El contrato de forma

Un LM causal consume ids de forma `(B, T)` donde `B` es el tamaño de batch y `T` es la longitud del contexto. El objetivo en la posición `t` es la entrada en la posición `t+1`. Eso significa que cada ejemplo de entrenamiento cubre `T+1` ids en bruto. El paso de la ventana controla cuánto solapamiento hay entre ejemplos consecutivos.

```mermaid
flowchart LR
    A[texto bruto del corpus] --> B[tokenizer.encode]
    B --> C[lista plana de ids]
    C --> D[segmentador de ventana deslizante]
    D --> E[(id_window_0)]
    D --> F[(id_window_1)]
    D --> G[(id_window_n)]
    E --> H[PyTorch Dataset]
    F --> H
    G --> H
    H --> I[DataLoader con mezcla reproducida]
    I --> J[lotes de B x T+1 ids]
    J --> K[dividir en entrada y objetivo]
```

El cortador nunca cruza el límite del corpus. Si la última ventana no tiene suficientes ids para llenar `T+1` posiciones, el cortador la descarta. Rellenar la cola con `<|pad|>` también es una opción válida, pero complica la máscara de pérdida. En esta lección descartamos.

## Por qué una ventana deslizante

Un corpus de preentrenamiento es un único flujo largo de ids. Si el modelo solo viera ventanas sin solapamiento, cada ejemplo de entrenamiento le enseñaría los mismos límites `T`. Ajustar el paso mueve esos límites para que el modelo vea tareas más diversas de predicción del siguiente token.

Un paso de `T` produce ventanas sin solapamiento. Un paso de `T // 2` produce un solapamiento del cincuenta por ciento y duplica el dataset efectivo. Un paso de `1` produce el solapamiento máximo y multiplica el dataset por un factor de `T`. El coste es más cómputo por época. El beneficio es más diversidad de límites. La mayoría de las ejecuciones de preentrenamiento usan un paso igual a la longitud del contexto, porque el corpus ya es mucho más grande de lo que el modelo puede recorrer en una época, así que el argumento de la diversidad de límites es más débil.

## La clase Dataset

Un Dataset de PyTorch tiene dos métodos obligatorios. `__len__` devuelve el número de ejemplos. `__getitem__` devuelve un ejemplo como un par de tensores. Nuestro Dataset almacena el flujo de ids codificado y el paso. Indexarlo calcula el inicio de la ventana al vuelo, de modo que el coste de memoria es una única copia del flujo de ids sin importar cuántos ejemplos produzca el paso.

```mermaid
sequenceDiagram
    participant Trainer
    participant DataLoader
    participant Dataset
    participant Tokenizer
    Trainer->>DataLoader: iter(dataloader)
    DataLoader->>Dataset: __len__
    DataLoader->>Dataset: __getitem__(i)
    Dataset->>Dataset: window = ids[start:start+T+1]
    Dataset->>DataLoader: (input_ids, target_ids)
    DataLoader->>Trainer: batch (B,T) input, (B,T) target
    Note over Tokenizer,Dataset: tokenizer.encode se ejecuta una vez en la construcción
```

El desplazamiento en uno ocurre dentro de `__getitem__`. El Dataset devuelve `(input, target)` donde `input = window[:-1]` y `target = window[1:]`. Ambos son tensores long de PyTorch. El bucle de entrenamiento los trata como la verdad de referencia.

## Barajado determinista

Un DataLoader con `shuffle=True` lee de un generador aleatorio de PyTorch. Al pasar un `torch.Generator` explícito con una semilla asignada por época, obtenemos el mismo barajado cada vez que se reinicia la ejecución. Esa propiedad importa cuando quieres comparar dos ejecuciones que difieren solo en un único hiperparámetro. Sin semilla, dos ejecuciones ven los datos en órdenes distintos y las curvas de pérdida divergen por razones ajenas al cambio.

El contrato de semilla en esta lección es simple. `epoch_seed = base_seed + epoch_index`. La semilla base se pasa en la construcción. El índice de época lo incrementa el entrenador al inicio de cada época. Una reejecución con la misma semilla base siempre ve el mismo orden en cada época.

## Muestreador de batches

El muestreador por defecto de PyTorch elige índices uniformemente al azar con el reemplazo desactivado. Eso es lo que queremos para el preentrenamiento. Para el ajuste fino sobre un dataset pequeño, el contrato es el mismo. El DataLoader ensambla un batch llamando a `__getitem__` `B` veces y apilando los resultados. Como todos los ejemplos tienen la misma longitud por construcción, no hace falta lógica de relleno.

La lección mantiene `num_workers=0` por simplicidad. En una ejecución de producción los workers paralelizan las llamadas a `__getitem__`. Con nuestro pipeline eso es casi un no-op, porque el trabajo es solo una porción de un tensor en memoria, pero la misma API de Dataset admite workers de forma limpia.

## Contar los ejemplos

Para un flujo de ids de longitud `N`, una longitud de contexto `T` y un paso `S`, el número de ejemplos es `max(0, 1 + (N - (T + 1)) // S)`. La lección expone ese cálculo como un método estático del Dataset para que el entrenador pueda calcular el total de pasos por época sin iterar.

## Lo que esta lección no hace

No lee en streaming desde disco. El corpus se codifica por completo en memoria y se guarda como un único tensor. Para un corpus de unos pocos millones de ids, eso queda muy por debajo de cien megabytes y es la forma adecuada para la lección. El streaming desde disco es una preocupación aparte que se conecta sustituyendo el almacenamiento, pero mantiene el contrato del Dataset.

No maneja múltiples documentos. El corpus se trata como un único flujo de ids continuo. El límite entre documentos se codifica insertando `<|endoftext|>` ids cuando el corpus se construye a partir de varios documentos. El modelo aprende a predecir alrededor del límite.

## Cómo leer el código

`main.py` define dos clases y una función auxiliar. `SlidingWindowDataset` es el Dataset de PyTorch. `make_dataloader` devuelve un DataLoader configurado con un generador con semilla. `_encode_corpus_to_ids` es la llamada única al tokenizador. La demo del final construye un tokenizador pequeño dentro del mismo proceso, codifica un corpus integrado, construye el dataset y el dataloader, imprime un batch y comprueba el contrato de forma. Las pruebas en `code/tests/test_dataset.py` fijan la fórmula de conteo de ventanas, la propiedad de desplazamiento en uno, el barajado determinista y el compromiso del paso.

Ejecuta la demo. Después, cambia la longitud del contexto de 16 a 32 y observa cómo cae el número de ejemplos por época. Ese número es tu presupuesto de pasos por época.