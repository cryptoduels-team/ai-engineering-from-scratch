# Proyecto final 41: Pipeline de evaluación completo

> El entrenamiento es la parte que puedes monitorear con curvas de pérdida. La evaluación es la parte que tienes que diseñar. Esta lección construye un pipeline de evaluación unificado que toma cualquier modelo de lenguaje entrenado, ejecuta cuatro evaluaciones heterogéneas sobre él, agrega los resultados en un informe por tarea e incluye un mock local de LLM-as-judge para que el bucle funcione sin red. Las four evaluaciones cubren las dimensiones que todo modelo que llega a producción necesita: modelado del lenguaje (perplejidad), corrección en respuestas cortas (coincidencia exacta), similitud en formato abierto (F1 de tokens) y puntuación cualitativa (juez).

**Tipo:** Construir
**Lenguajes:** Python (torch, numpy)
**Prerrequisitos:** Lecciones 30-37 de la Fase 19 (ruta LLM de NLP: tokenizador, tabla de embeddings, bloque de atención, cuerpo Transformer, bucle de preentrenamiento, checkpointing, generación, perplejidad)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Calcular la perplejidad held-out con contabilidad de tokens enmascarados sobre un transformer pequeño.
- Ejecutar una evaluación de coincidencia exacta (exact match) sobre prompts factuales cortos.
- Calcular el F1 a nivel de tokens entre las cadenas predichas y las de referencia, con normalización.
- Construir un mock local de LLM-as-judge que puntúe las salidas del modelo en una escala de 1 a 5.
- Agregar las cuatro evaluaciones en un único informe ponderado con desglose por tarea.

## El problema

Una sola métrica nunca describe un modelo de lenguaje. La perplejidad indica qué tan bien el modelo se ajusta a la distribución del lenguaje, pero no dice nada sobre si responde preguntas. La coincidencia exacta indica si el modelo produce la cadena gold, pero castiga las paráfrasis correctas. El F1 de tokens tolera la paráfrasis, pero se deja engañar por la superposición léxica con contenido incorrecto. El LLM-as-judge captura dimensiones cualitativas, pero es costoso y estocástico.

El pipeline que de verdad quieres tiene las cuatro. Cada evaluación cubre una dimensión que las demás omiten. Cada una se ejecuta sobre un subconjunto distinto de datos held-out, conformado para esa métrica. El informe final muestra los números por tarea lado a lado junto con un agregado, de modo que quien revisa pueda ver de un vistazo qué compensaciones está haciendo el modelo.

Esta lección construye ese pipeline, de extremo a extremo, en un solo archivo.

## El concepto

```mermaid
flowchart LR
  Model[modelo entrenado] --> PPL[evaluación de perplejidad<br/>LM reservado]
  Model --> EM[evaluación de coincidencia exacta<br/>formato breve factual]
  Model --> F1[evaluación F1 por token<br/>abierta]
  Model --> J[juez simulado<br/>puntuación 1-5]
  PPL --> R[Report]
  EM --> R
  F1 --> R
  J --> R
  R --> A[(puntuación agregada)]
```

Cada evaluación es una función a partir de `(model, dataset) -> EvalResult`. El resultado lleva el valor de la métrica, los detalles por ejemplo para inspección y un nombre para el agregado. El pipeline las compone con una configuración que indica qué evaluaciones ejecutar y cómo ponderarlas.

## Perplejidad, contada correctamente

La perplejidad es `exp(mean negative log-likelihood per token)`. La implementación tiene dos trampas:

- La media debe tomarse sobre posiciones de tokens reales, no sobre batch * secuencia. Los tokens de padding deben excluirse del denominador, o la perplejidad parecerá mejor de lo que es.
- El modelo predice el siguiente token, así que los logits en la posición `i` predicen el token en la posición `i+1`. Los errores de uno (off-by-one) aquí son silenciosos: la pérdida sigue entrenando, pero la métrica queda sin sentido.

La evaluación calcula sumas por lote de `-log p(token)` sobre posiciones que no son padding y un conteo de tokens por lote, y divide al final. Esto es numéricamente más seguro que promediar perplejidades por lote (lo que da a cada lote el mismo peso, de modo que cada token de un lote corto cuenta más que un token de un lote largo) y coincide con la definición de los libros de texto.

## Coincidencia exacta, con normalización

El harness normaliza tanto la predicción como la referencia antes de comparar:

- Convertir a minúsculas.
- Eliminar los espacios en blanco de los extremos.
- Colapsar las secuencias internas de espacios en blanco a un solo espacio.
- Descartar la puntuación terminal final (`.`, `!`, `?`) si ambos lados difieren solo por puntuación.

La normalización hace que la coincidencia exacta sea útil en la práctica. Un modelo que dice `"Paris"` está en lo correcto; uno que dice `"Paris."` también está en lo correcto; uno que dice `"  paris  "` también. La métrica sigue exigiendo que la respuesta sea la misma cadena tras la normalización.

## F1 de tokens, como debe hacerse

El F1 de tokens es la media armónica de precisión y exhaustividad (recall) calculada sobre la bolsa de tokens. Pasos:

1. Normalizar predicción y referencia (mismas reglas que la coincidencia exacta).
2. Dividir cada una en una lista de tokens (tokenización por espacios en blanco).
3. Contar la intersección de multiconjuntos.
4. Precisión = `intersection_count / len(pred_tokens)`. Exhaustividad = `intersection_count / len(ref_tokens)`. F1 = media armónica.

Si la predicción y la referencia están ambas vacías, F1 es 1 (coincidencia vacua). Si solo una está vacía, F1 es 0. Este patrón coincide con la referencia de evaluación de SQuAD y produce números estables ante paráfrasis.

## Mock local de LLM-as-judge

Un juez real es un modelo frontera detrás de una API. Para esta lección, el juez debe ejecutarse sin conexión. El juez mock es un puntuador determinista que toma una instrucción, la predicción del modelo y la referencia, y devuelve una puntuación en `{1, 2, 3, 4, 5}` más una justificación de una línea. Las reglas de puntuación son explícitas:

- 5 si la predicción normalizada es igual a la referencia normalizada.
- 4 si el F1 de tokens entre predicción y referencia es de al menos 0.8.
- 3 si el F1 de tokens está en `[0.5, 0.8)`.
- 2 si el F1 de tokens está en `[0.2, 0.5)`.
- 1 en cualquier otro caso.

No es un juez real, pero tiene la interfaz correcta. Se puede sustituir más adelante por un modelo real cambiando una sola función. Al pipeline no le importa.

```mermaid
flowchart LR
  Inst[instrucción] --> Judge[juez simulado]
  Pred[predicción] --> Judge
  Ref[referencia] --> Judge
  Judge --> Score[puntuación 1-5]
  Judge --> Why[razonamiento]
```

## Agregación

El agregado es una media ponderada de puntuaciones de evaluación normalizadas. Cada evaluación reporta su propio número en `[0, 1]`:

- Perplejidad: normalizar como `1 / (1 + log(perplexity))`. Una perplejidad de 1 se mapea a 1; infinito se mapea a 0.
- Coincidencia exacta: ya está en `[0, 1]`.
- F1 de tokens: ya está en `[0, 1]`.
- Juez: dividir entre 5.

Los pesos son configurables. La mezcla por defecto es 0.2 de perplejidad, 0.3 de coincidencia exacta, 0.3 de F1 de tokens, 0.2 de juez. La elección de los pesos es una decisión de producto; la lección expone ese control para que puedas experimentar.

```figure
cg-eval-quadrant
```

## Arquitectura

```mermaid
flowchart TD
  Data[(casos de prueba reservados<br/>LM / EM / F1 / evaluador)] --> Suite[EvalSuite]
  Model[modelo entrenado] --> Suite
  Suite --> PE[perplexity_eval]
  Suite --> EE[exact_match_eval]
  Suite --> FE[token_f1_eval]
  Suite --> JE[judge_eval]
  PE --> Agg[Aggregator]
  EE --> Agg
  FE --> Agg
  JE --> Agg
  Agg --> R[FinalReport<br/>per-task + aggregate]
  R --> JSON[(report.json)]
  R --> Pretty[tabla de stdout]
```

El `EvalSuite` es un orquestador ligero. Cada evaluación individual es una función libre que toma `(model, tokenizer, dataset, config)` y devuelve un `EvalResult`. El `Aggregator` recopila los resultados y produce el informe final. La demo imprime la tabla y escribe una copia en JSON que el CI posterior puede ingerir.

## Qué vas a construir

La implementación es un `main.py` más las pruebas.

1. `TinyGPT`: la misma arquitectura decoder-only usada en las lecciones 38-40, incluida para que la lección sea autocontenida.
2. `InstructionTokenizer`: tokenizador de bytes con los especiales INST / RESP / PAD.
3. Cuatro fixtures: un corpus de LM, un conjunto EM, un conjunto F1 y un conjunto para el juez. Veinte ejemplos cada uno, deterministas.
4. `perplexity_eval`: devuelve `EvalResult` con el valor de perplejidad y el histograma de pérdida por token.
5. `exact_match_eval`: devuelve la EM media y los registros por ejemplo.
6. `token_f1_eval`: devuelve el F1 de tokens medio y los registros por ejemplo.
7. `mock_judge` y `judge_eval`: puntuación y justificación por ejemplo, y puntuación media sobre el conjunto.
8. `Aggregator.normalise`: regla de normalización por evaluación.
9. `Aggregator.aggregate`: media ponderada y el informe ensamblado.
10. `run_demo`: entrena brevemente un modelo pequeño, ejecuta las cuatro evaluaciones, imprime la tabla del informe y escribe el JSON, y termina con código cero en caso de éxito.

## Cómo leer el informe

El informe tiene tres capas. La superior es la puntuación agregada. Debajo están los cuatro números por evaluación. Debajo de estos, los desgloses por ejemplo para diagnóstico. Una ejecución de CI que falla normalmente quiere el agregado, pero un revisor que rastrea una regresión quiere el desglose por ejemplo para ver qué entradas el modelo resolvió mal.

El volcado JSON usa claves estables para que un dashboard de CI pueda trazar líneas de tendencia entre versiones. La tabla con formato legible es para los humanos que miran la terminal después de una ejecución de entrenamiento.

## Objetivos adicionales

- Añadir una evaluación de calibración: ¿coinciden las probabilidades softmax del modelo con su exactitud? Agrupar las predicciones por confianza y reportar la exactitud empírica por bucket.
- Añadir una evaluación de robustez: etiquetar cada ejemplo con una perturbación (errata, paráfrasis, distractor) y reportar la caída de la métrica por perturbación.
- Sustituir el juez mock por un modelo real detrás de una llamada HTTP. La firma de la función no cambia.
- Añadir aprendizaje de pesos por tarea: en lugar de pesos fijos, ajustar los pesos a un orden de preferencia objetivo sobre los modelos.

La implementación te entrega las cuatro evaluaciones, el agregador y el informe. Los pipelines de evaluación reales añaden muchas más dimensiones por encima; el patrón se mantiene igual: una función por evaluación, un agregador, un informe.