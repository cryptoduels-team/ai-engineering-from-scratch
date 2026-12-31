---
id: char-level-gpt-take-home
title: Take-home, a character-level decoder on a laptop
card: transformers
kind: take-home
level: 3
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [take-home, coding]
tags: [take-home, decoder-only, training-loop, validation-loss, sampling]
minutes: 15
lessons: [phases/07-transformers-deep-dive/14-build-a-transformer-capstone, phases/19-capstone-projects/34-transformer-block]
manuals: []
practice: [train-char-bigram]
cheatsheet: [gpt-from-scratch-training]
related: [transformers/loss-drops-to-zero-no-mask, transformers/modernize-a-2017-block]
updated: 2026-11-03
---

Este es el take-home que enviamos: entrena un transformer decoder-only pequeño sobre un corpus de texto de nivel de carácter de unos un megabyte, en una laptop, y devuelve el código, las curvas de pérdida y unas muestras. Dime cómo lo abordarías, qué revisa un revisor en tu envío, y qué resultados prueban que el modelo funciona.

## Respuesta corta

Construye la forma de referencia pequeña: un tokenizador de carácter sobre los 65 símbolos del corpus, un token embedding más un embedding posicional aprendido, una pila de bloques pre-norm con RMSNorm, atención multi-cabeza causal y una red SwiGLU, una norm final y una cabeza atada al embedding, entrenada con una cross-entropy shift-by-one sobre ventanas aleatorias de 256 caracteres. Usa AdamW, una schedule coseno con warmup y gradient clipping en 1.0, y sella el último 10 por ciento del texto para validación. La barra de la lección: un modelo de 4 capas, 4 cabezas de ancho 128, unos 800K parámetros, va de unos 4.2 a unos 1.5 de pérdida de entrenamiento en 2,000 pasos, unos 6 minutos en una laptop, con pérdida de validación bajo 2.0 que sigue la pérdida de entrenamiento y muestras que se parecen al corpus.

## Respuesta completa

### Qué construir

```text
tokens (B, N) -> embedding + posición -> [norm, atención causal, residual, norm, SwiGLU, residual] x L
            -> norm final -> cabeza atada al embedding -> logits (B, N, V) -> pérdida shift-by-one
```

Un tokenizador de carácter a nivel de byte no necesita entrenamiento. El split de datos es 90 a 10 por posición en el texto, para que el texto de validación nunca se vea en entrenamiento.

### El bucle de entrenamiento

```python
for step in range(max_steps):
    x, y = get_batch("train")
    logits = model(x)
    loss = F.cross_entropy(logits.view(-1, vocab_size), y.view(-1))
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
    opt.step()
    opt.zero_grad()
```

Registra la pérdida de entrenamiento y la de validación en el mismo eje. Muestrea después del entrenamiento con top-p y detente después de 500 caracteres.

### Qué chequea un revisor

1. **Correctitud del objetivo.** La máscara causal se aplica antes del softmax y los objetivos son las entradas desplazadas por uno. Una prueba unitaria que perturba un token posterior y comprueba que las salidas anteriores no cambian es una señal fuerte.
2. **La primera pérdida.** Alrededor de 4.2 en el paso cero, la línea base uniforme, el logaritmo de 65. Un arranque muy por debajo de eso es una razón para revisar una filtración.
3. **Disciplina de validación.** Un split sellado, registrado a intervalos, que sigue la pérdida de entrenamiento; la lección registra sobreajuste nulo a este tamaño y presupuesto. Una pérdida de validación mucho por debajo de la de entrenamiento es una razón para revisar el split y el código de pérdida, porque el último 10 por ciento de texto también puede ser más fácil.
4. **Higiene de entrenamiento.** Gradient clipping, una schedule, una seed fija, y una corrida que se reproduce.
5. **Lectura de las muestras.** Saltos de línea, palabras arcaicas y nombres de hablantes en mayúsculas aparecen; el texto tiene forma de corpus, no es el corpus.

### Qué prueba que funciona

La curva de pérdida de ~4.2 a ~1.5, una pérdida de validación bajo 2.0 que la sigue, y muestras que un lector reconoce como el estilo del corpus. Un informe escrito que nombre la falla que el candidato encontró y corrigió cuenta más que una pérdida más baja.

### Metas extra que separan a los candidatos

Reemplaza las posiciones aprendidas con rotación de las consultas y las claves y muestra que la pérdida de validación es al menos tan baja. Agrega una caché de claves y valores al bucle de muestreo y muestra que la muestra de 500 caracteres corre 5 a 20 veces más rápido. Entrena a 5,000 pasos y reporta si la validación sigue mejorando.

## Seguimientos

- **Nivel 2:** ¿Cuál es la pérdida de entrenamiento en el paso cero y cómo sabes que está bien? Esperado: alrededor del logaritmo del tamaño del vocabulario, ~4.2 para 65 símbolos, porque un modelo aleatorio es uniforme.
- **Nivel 3:** ¿Cómo sabe un revisor que tu máscara causal funciona sin leer el código? Esperado: una prueba que cambia un carácter posterior y asegura que los logits anteriores quedan sin cambios, y una pérdida que arranca en la línea base aleatoria.
- **Nivel 3:** ¿Por qué atar la cabeza al embedding a este tamaño? Esperado: ahorra parámetros y la lección registra una mejora de calidad; el peso de la cabeza es la transpuesta del embedding.
- **Nivel 4:** Un candidato cambia el tokenizador de carácter por un vocabulario de subword de ~50,000. ¿Qué más debe cambiar? Esperado: el embedding y la cabeza crecen de 65 filas a ~50,000, el modelo necesita más capacidad para usarlos, y las ventanas ahora cubren más texto por token.

## Respuestas equivocadas

- "Usa un modelo más grande para alcanzar una pérdida más baja dentro del presupuesto de tiempo." Un modelo más grande entrena más lento en una laptop y la barra de la lección se alcanza con 800K parámetros en unos 6 minutos.
- "Sáltate el split de validación; el corpus es diminuto." El split es la única comprobación contra una filtración y el revisor lo busca primero.
- "Reporta la calidad de la muestra en vez de la pérdida." Las muestras son evidencia, no una métrica; las curvas y la pérdida sellada son lo que un revisor compara entre candidatos.

## Enseñado en

El [capstone del transformer](../../../phases/07-transformers-deep-dive/14-build-a-transformer-capstone/) fija la arquitectura y los números objetivo, y el [capstone del bloque](../../../phases/19-capstone-projects/34-transformer-block/) construye el bloque que se apila.