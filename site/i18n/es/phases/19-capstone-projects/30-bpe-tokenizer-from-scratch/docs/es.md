# Tokenizador BPE desde cero

> Bytes a la entrada, ids a la salida, y de vuelta de ids a los mismos bytes. Construye el tokenizador del que todavía parte todo modelo de texto moderno.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** lecciones de la Fase 04, lecciones de transformer de la Fase 07
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje
- Entrenar un vocabulario Byte-Pair Encoding a partir de un corpus de texto en bruto, fusionando repetidamente el par de símbolos adyacentes más frecuente.
- Implementar una tabla de fusiones determinista y aplicarla a texto nuevo para producir un flujo de ids de subpalabras.
- Llevar cualquier entrada UTF-8 a ids y de vuelta sin pérdida de información.
- Reservar y proteger los tokens especiales (`<|endoftext|>`, `<|pad|>`) para que sobrevivan al entrenamiento y a la decodificación.
- Razonar por qué un alfabeto a nivel de bytes es la base correcta para un tokenizador de propósito general.

```figure
cap-bpe-merge
```

## El marco

Un modelo de lenguaje nunca ve texto. Ve enteros. El mapa que va de una cadena a una lista de enteros y de vuelta es el tokenizador. Si esta capa está mal, cada curva de pérdida de la ejecución de entrenamiento estará midiendo algo equivocado.

La familia dominante de tokenizadores de subpalabras para modelos de texto generales es Byte-Pair Encoding. La idea es pequeña. Empieza a partir de un alfabeto conocido. Encuentra el par de símbolos adyacentes que aparece con más frecuencia en el corpus de entrenamiento. Fusiónalo en un símbolo nuevo. Repite hasta que el vocabulario alcance el tamaño objetivo. La codificación de texto nuevo reutiliza la misma lista de fusiones en el mismo orden.

Construiremos la variante a nivel de bytes. El alfabeto son los 256 bytes en bruto, no los puntos de código Unicode. Esa elección es precisamente la que permite al tokenizador manejar cualquier entrada UTF-8 sin tener que recurrir a un token desconocido.

## El pipeline

```mermaid
flowchart LR
    A[texto bruto del corpus] --> B[división en bytes por palabra]
    B --> C[contar frecuencias de pares adyacentes]
    C --> D{¿tabla de pares vacía?}
    D -- no --> E[fusionar el par más frecuente]
    E --> F[agregar la fusión a la tabla de fusiones]
    F --> G[ampliar el vocabulario en un id]
    G --> C
    D -- sí --> H[vocabulario final + fusiones]
    H --> I[codificar texto nuevo]
    H --> J[decodificar ids a bytes]
```

El lado de entrenamiento y el lado de inferencia comparten la tabla de fusiones. Ese compartir es el contrato. Si cambias el orden de las fusiones en la inferencia, decodificarás un flujo de ids distinto.

## El alfabeto de bytes

Los primeros 256 ids están reservados para los bytes en bruto de 0x00 a 0xFF. Eso garantiza que cualquier cadena de entrada pueda expresarse en el vocabulario antes de que ocurra cualquier fusión. Tras el bloque de bytes reservamos un rango pequeño para tokens especiales. El bucle de entrenamiento nunca propone esos ids como objetivos de fusión, porque los mantenemos completamente fuera del flujo pretokenizado.

El pretokenizador divide el corpus en los límites de espacios en blanco y puntuación antes de que el entrenamiento lo vea. Sin esa división, el paso de fusión de BPE aprendería sin problema fusiones que cruzan límites de palabra, y el vocabulario acabaría lleno de frases comunes completas. Con la división, las fusiones se quedan dentro de una palabra y el resultado generaliza.

## El bucle de entrenamiento

En cada paso de entrenamiento, el bucle hace tres cosas. Recorre cada palabra del corpus y cuenta con qué frecuencia aparece cada par adyacente de símbolos actuales, ponderado por la frecuencia con la que aparece la propia palabra. Elige el par con la cuenta más alta. Reescribe cada aparición de ese par en un único símbolo nuevo cuyo id es el siguiente hueco libre del vocabulario. Después registra la fusión.

```mermaid
sequenceDiagram
    participant Corpus
    participant PairCount
    participant MergeTable
    participant Vocab
    Corpus->>PairCount: contar pares adyacentes
    PairCount->>MergeTable: elegir el par más frecuente (a,b)
    MergeTable->>Vocab: asignar nuevo id = a+b
    MergeTable->>Corpus: reescribir cada (a,b) al nuevo id
    Corpus->>PairCount: recontar para el siguiente paso
```

El coste de cada paso es lineal en el tamaño del corpus expresado como una lista de secuencias de símbolos. Con un millón de palabras y un vocabulario objetivo de diez mil ids, el bucle completa su ejecución en segundos, porque las secuencias de símbolos se acortan a medida que las fusiones se aplican.

## Codificación de texto nuevo

La inferencia no llama al contador de fusiones. Aplica la tabla de fusiones en el mismo orden en que se aprendió. Para una palabra nueva, el codificador parte de la división en bytes. Escanea la secuencia actual buscando la fusión de rango más bajo (la primera que aplica). Realiza esa fusión. Escanea de nuevo. El bucle termina cuando ninguna fusión de la tabla aplica a la secuencia actual.

El ordenamiento por rango es la propiedad que hace la codificación determinista y que coincide con el comportamiento del entrenamiento sobre la misma entrada. Una fusión aprendida primero ocupa la parte superior de la tabla y se aplica primero. Si dos fusiones pudieran aplicar en la misma posición, gana la de rango más bajo.

## Tokens especiales

Los tokens especiales son ids que el flujo de bytes no puede producir jamás. Los reservamos a mano. Dos bastan para esta lección.

- `<|endoftext|>` separa documentos durante el preentrenamiento. Le dice al modelo «aquí empieza un documento nuevo: no dejes que se filtre el contexto del anterior».
- `<|pad|>` rellena las secuencias cortas para que un lote pueda ser un tensor rectangular. La máscara de pérdida lo oculta durante el entrenamiento.

El codificador acepta un flag para permitir tokens especiales en la entrada. Con el flag desactivado, las cadenas `<|endoftext|>` y `<|pad|>` se tokenizan como los bytes que las escriben. Con el flag activado, las cadenas literales se mapean a sus ids reservados y no están sujetas a ninguna fusión.

## Garantía de ida y vuelta

Codificar y después decodificar debe devolver exactamente los bytes de entrada. El decodificador concatena en orden la expansión en bytes de cada id. Como cada id es, o bien un byte en bruto, o bien la concatenación de dos ids conocidos previamente, la expansión recursiva termina siempre en bytes en bruto. La decodificación devuelve entonces la cadena UTF-8 que esos bytes forman.

La suite de pruebas de esta lección comprueba esa propiedad sobre una frase no vista, sobre una frase con un emoji Unicode y sobre una frase que contiene un token literal `<|endoftext|>`.

## Lo que esta lección no hace

No construye un pretokenizador basado en expresiones regulares al estilo de los mayores tokenizadores de producción. El pretokenizador de aquí es una división pequeña por espacios en blanco y puntuación. Es suficiente para producir fusiones razonables sobre un corpus de entrenamiento pequeño, y el contrato con el resto de la cadena de lecciones sigue siendo el mismo. La siguiente lección trata el tokenizador como una caja negra y construye sobre él el conjunto de datos de ventana deslizante.

No paraleliza el contador de pares. Un bucle en Python sobre un corpus de unos pocos miles de palabras termina en mucho menos de un segundo. Para corpus más grandes, el movimiento obvio es contar los pares por palabra en paralelo y reducir.

## Cómo leer el código

`main.py` define cuatro objetos. `BPETokenizer` contiene el vocabulario, la tabla de fusiones y la tabla de tokens especiales. `train` es el bucle de entrenamiento. `encode` es la ruta de inferencia. `decode` es la concatenación de bytes. La demo del final entrena un tokenizador pequeño sobre un corpus integrado, codifica una frase de prueba (held-out), decodifica los ids de vuelta e imprime ambas. Las pruebas de `code/tests/test_bpe.py` fijan la propiedad de ida y vuelta, la reserva de tokens especiales y el orden de las fusiones.

Ejecuta la demo. Después cambia el tamaño objetivo del vocabulario en la demo de 300 a 600 y observa cómo cae la longitud codificada de la frase de prueba. Esa curva es la curva de compresión de BPE.