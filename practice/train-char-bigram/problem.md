Un modelo de lenguaje de bigramas predice el siguiente carácter solo a partir del actual. Es el modelo más pequeño que usa contexto, y su pérdida es la misma entropía cruzada de siguiente token que entrena a un GPT. En esta tarea entrenas una tabla de logits del siguiente carácter con descenso de gradiente. Las comprobaciones luego la miden sobre un texto reservado que tu código nunca ve.

## Tarea

Escribe dos funciones.

1. `train(ids, vocab_size, rng)` entrena el modelo sobre una trayectoria larga de ids de caracteres y devuelve el modelo.
2. `next_log_probs(model, prev_ids)` devuelve $\log P(\text{next} \mid \text{prev})$ para cada contexto de `prev_ids`.

El modelo es una matriz $W$ de forma $(V, V)$. La fila $a$ guarda los logits del carácter que sigue al carácter $a$, así $P(\cdot \mid a) = \mathrm{softmax}(W_a)$. Los pares de entrenamiento son $(x_t, x_{t+1})$ para $t = 0, \dots, T - 2$. Entrena $W$ con descenso de gradiente sobre la log-verosimilitud negativa media

$$L = -\frac{1}{T - 1} \sum_{t=0}^{T-2} \log P(x_{t+1} \mid x_t).$$

El texto de entrenamiento es `TEXT` de `support.py`. Contiene las líneas "What it actually means" de las primeras 26 entradas del glosario del curso, `glossary/terms.md`, desde "Activation Checkpointing" hasta "Benchmark Contamination". El texto está en minúsculas. Todo carácter fuera de `VOCAB` es un espacio. `VOCAB` tiene 29 caracteres: el espacio, las letras de la a a la z, el punto y la coma. `encode(text)` da los ids y `decode(ids)` devuelve el texto.

Durante el entrenamiento, llama `report(step, loss)` de `practice_check` una vez por cada paso de actualización. El primer paso es 0. La página dibuja estos valores como una curva de pérdida en vivo, y las comprobaciones los cuentan.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `ids` | arreglo de tipo int | `(T,)` | los ids de carácter del texto de entrenamiento, de 0 a `vocab_size - 1` |
| `vocab_size` | int | | el número de caracteres, 29 |
| `rng` | `np.random.Generator` | | la única fuente de números aleatorios |
| `model` | cualquiera | | el valor que devuelve `train` |
| `prev_ids` | arreglo de tipo int | `(M,)` | los caracteres de contexto |

- `train` devuelve el modelo. El modelo puede ser cualquier valor de Python, por ejemplo la matriz $W$.
- `next_log_probs` devuelve un arreglo de tipo float de forma `(M, 29)`. La fila $i$ guarda las logaritmo de la probabilidades de los 29 caracteres tras `prev_ids[i]`.

## Restricciones

- Presupuesto: como mucho 300 pasos de actualización, o sea como mucho 300 llamadas a `report`.
- Objetivo: una log-verosimilitud negativa media de como mucho 2.55 nats por carácter sobre un texto reservado de otras entradas del glosario. Esta página no muestra ese texto. Un modelo uniforme da $\log 29 = 3.367$. Un modelo unigrama que ignora el contexto da unos 2.9.
- Entrena con descenso de gradiente. Los pares que nunca aparecen en el texto deben conservar una logaritmo de la probabilidad finitaite log probability.
- Toma cada número aleatorio de `rng`. La misma semilla debe dar el mismo modelo.
- No modifiques `ids`.
- Usa solo NumPy. Un Envío completo tiene un límite de 15 segundos.

## Ejemplos

```python
ids = encode(TEXT)
model = train(ids, len(VOCAB), np.random.default_rng(1))
np.exp(next_log_probs(model, encode("q"))[:, encode("u")])
```

```text
[[0.9663]]
```

La salida está redondeada a 4 decimales. Tras el `q`, el modelo da a la letra `u` una probabilidad de 0.9663. La referencia empieza con logits cerca de 0, así que su primera pérdida informada es 3.3666, cerca de $\log 29$. Tras 300 pasos su pérdida sobre el texto de entrenamiento es 2.3148. Un modelo unigrama da 2.9110 sobre el mismo texto.
