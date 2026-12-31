# Métricas clásicas

> BLEU, ROUGE-L, F1, exact-match, accuracy. Cinco métricas que siguen representando la mayoría de los números de evaluación de LLM publicados. Implementa cada una desde primeros principios para que sepas qué significa el número.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fundamentos de la Fase 19 Track B, lección 70
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Implementar exact-match, F1 y accuracy a nivel de token con reglas de tokenización explícitas.
- Implementar BLEU-4 desde cero: precisión modificada de n-gramas, media geométrica para n de 1 a 4, penalización por brevedad.
- Implementar ROUGE-L usando la subsecuencia común más larga, con la combinación F-beta de precisión y recall.
- Despachar según el campo metric_name de la lección 70 para que el runner siga siendo agnóstico respecto a la métrica.
- Fijar el comportamiento con vectores de referencia tomados de ejemplos resueltos, no de una biblioteca de terceros.

```figure
cd-bleu-overlap
```

## Por qué reimplementar

Leerás artículos que reportan BLEU 28.3 y otros que reportan BLEU 0.283. Encontrarás puntuaciones de ROUGE-L que difieren en diez puntos entre dos bibliotecas porque una pasa a minúsculas y la otra no. La forma más rápida de dejar de confundirse es escribir las métricas tú mismo y luego señalar la línea donde se decide el tokenizador y la línea donde se aplica el suavizado. Después de eso, comparar números entre artículos pasa a ser una cuestión de leer la configuración de la métrica, no de discutir sobre bibliotecas.

La biblioteca estándar más numpy es suficiente. BLEU es conteo y un clamp. ROUGE-L es programación dinámica. F1 es una intersección de conjuntos sobre tokens. La parte más difícil es elegir un tokenizador y comprometerse con esa elección.

## Tokenización

El tokenizador es `re.findall(r"\w+", text.lower())`. Minúsculas, secuencias de caracteres de palabra (letras, dígitos y guion bajo), descartar todo lo demás. Cada métrica de esta lección usa exactamente este tokenizador. El runner no puede elegir. Si cambias de tokenizador, estás ejecutando otro benchmark.

```python
TOKEN_RE = re.compile(r"\w+", re.UNICODE)
def tokenize(text):
    return TOKEN_RE.findall(text.lower())
```

Esta es una simplificación deliberada. Los entornos de producción se preocuparán por CJK, contracciones e identificadores de código. El punto de la lección es que el tokenizador es un contrato, no un parámetro de ajuste.

## Exact match

```python
def exact_match(pred, targets):
    return float(any(pred.strip() == t.strip() for t in targets))
```

Devuelve 1.0 o 0.0 por tarea. El agregado sobre un conjunto de datos es la media. Es el caballo de batalla para tareas de aritmética, preguntas de opción múltiple y clasificación corta.

## F1 a nivel de token

Construye el multiconjunto de tokens para la predicción y el objetivo. La precisión es la intersección de los multiconjuntos dividida por el multiconjunto de la predicción. El recall es esa misma intersección dividida por el multiconjunto del objetivo. F1 es la media armónica. La implementación gestiona los casos límite de predicción vacía y objetivo vacío.

```mermaid
flowchart LR
    A[texto de predicción] -->|tokenizar| P[tokens de predicción]
    B[texto objetivo] -->|tokenizar| T[tokens objetivo]
    P --> X[intersección de multiconjuntos]
    T --> X
    X --> PR[precisión = inter / pred]
    X --> RE[recall = inter / target]
    PR --> F[F1 = 2 P R / P + R]
    RE --> F
```

Para tareas con múltiples objetivos, tomamos el mejor F1 sobre la lista de objetivos. Eso coincide con el comportamiento estilo SQuAD ampliamente reportado en la literatura.

## BLEU-4

BLEU es la métrica canónica de traducción automática y sigue apareciendo en trabajos de resumen. La formulación que usamos es BLEU-4 a nivel de oración, calculado por cada par de predicción y referencia, con la penalización por brevedad estándar y suavizado aditivo de uno sobre los recuentos modificados de n-gramas, de modo que un único 4-grama ausente no empuje la puntuación a cero.

Para cada par candidato-referencia, calculamos la precisión modificada de n-gramas para n igual a 1, 2, 3, 4. La precisión modificada recorta el recuento de n-gramas del candidato por el recuento máximo de ese n-grama en cualquier referencia, de modo que un candidato no puede inflarse repitiendo una misma frase. La media geométrica de las cuatro precisiones queda envuelta por la penalización por brevedad.

```mermaid
flowchart TD
    A[tokens candidatos] --> B[contar n-gramas n=1..4]
    R[tokens de referencia] --> C[conteo máximo por n-grama]
    B --> D[conteo recortado de n-gramas]
    C --> D
    D --> E[precisión modificada p_n]
    A --> F[longitud del candidato c]
    R --> G[longitud de referencia r]
    F --> BP[BP = 1 si c>=r else exp 1 - r/c]
    G --> BP
    E --> M[media geométrica de p_n]
    M --> S[BLEU = BP * media geométrica]
    BP --> S
```

La regla de suavizado es la que Lin y Och llamaron método 1: sumar uno al numerador y al denominador de cada precisión de n-gramas antes de tomar el logaritmo. Esto evita `log 0` cuando una referencia no tiene ningún 4-grama coincidente y se mantiene cerca del valor sin suavizar en candidatos largos.

## ROUGE-L

ROUGE-L compara la subsecuencia común más larga de las secuencias de tokens del candidato y la referencia. La LCS captura el orden de las palabras sin exigir contigüedad, por eso es la métrica por defecto para resumen. Calculamos la longitud de la LCS con una tabla de programación dinámica estándar, y luego derivamos el recall como `lcs / reference length`, la precisión como `lcs / candidate length`, y las combinamos con F-beta, donde beta es igual a uno para la forma simétrica del F1.

```python
def lcs_length(a, b):
    n, m = len(a), len(b)
    dp = numpy.zeros((n + 1, m + 1), dtype=int)
    for i in range(n):
        for j in range(m):
            if a[i] == b[j]:
                dp[i+1, j+1] = dp[i, j] + 1
            else:
                dp[i+1, j+1] = max(dp[i+1, j], dp[i, j+1])
    return int(dp[n, m])
```

La tabla con numpy hace la implementación legible; listas puras de Python también funcionarían. Las tareas que optan por ROUGE-L pagan el costo $O(n m)$ por tarea. Para longitudes de resumen típicas, eso se mantiene por debajo de un milisegundo.

## Accuracy

Para tareas de clasificación, accuracy se reduce a exact-match: la predicción puntúa 1 si coincide con cualquier objetivo normalizado de la lista. La exponemos como una función separada para que el dispatcher pueda despachar según `metric_name` sin pasar por comparaciones de cadenas dentro del runner.

## Contrato de despacho

El único punto de entrada es `score(metric_name, prediction, targets)`. Devuelve un float en `[0, 1]`. El runner no hace bifurcaciones según el nombre de la métrica. Transfiere la llamada y escribe el resultado. Esta es la superficie que la lección 75 conectará con la especificación de tarea de la lección 70.

```python
def score(metric_name, pred, targets):
    if metric_name == "exact_match":
        return exact_match(pred, targets)
    if metric_name == "f1":
        return max(f1_score(pred, t) for t in targets)
    if metric_name == "bleu_4":
        return max(bleu4(pred, t) for t in targets)
    if metric_name == "rouge_l":
        return max(rouge_l(pred, t) for t in targets)
    if metric_name == "accuracy":
        return accuracy(pred, targets)
    raise ValueError(f"unknown metric_name: {metric_name}")
```

`code_exec` se maneja en la lección 72 y allí se integra en el dispatcher.

## Lo que esta lección no hace

No llama a un modelo. No normaliza las generaciones más allá de lo que ya hicieron las reglas de posprocesamiento de la lección 70. No calcula intervalos de confianza. No hace BLEURT ni BERTScore (esos requieren un modelo y se tratan en otra lección). El punto es la base: cinco métricas, un tokenizador, una tabla de despacho.

## Cómo leer el código

`main.py` define cada métrica como una función libre más el dispatcher. Los vectores de referencia están en el bloque `_reference_examples` al final del archivo. La demo ejecuta el dispatcher sobre ocho ejemplos e imprime las puntuaciones por métrica. Las pruebas de `code/tests/test_metrics.py` fijan los vectores de referencia y someten a prueba cada caso límite (predicción vacía, referencia vacía, sin tokens compartidos, exact match, recorte de frase repetida).

Lee `main.py` de arriba a abajo. Las funciones están ordenadas por complejidad. exact_match y accuracy son de una línea cada una. F1 son seis líneas. BLEU y ROUGE-L son las partes más pesadas e incluyen comentarios detallados sobre la regla de suavizado y la recurrencia de la LCS.

## Para profundizar

Las métricas clásicas son necesarias, no suficientes. Premian la superposición superficial y no capturan el significado. La solución es superponer métricas basadas en modelo (BLEURT, BERTScore, GEval) una vez que confías en la base clásica. Eso es materia de una lección posterior. Por ahora: haz que estas cinco funcionen, fíjalas con pruebas, y tendrás una pila de métricas auditable, rápida y reproducible.