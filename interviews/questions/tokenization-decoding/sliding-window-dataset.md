---
id: sliding-window-dataset
title: Count the windows a token stream gives you
card: tokenization-decoding
kind: code-reading
level: 2
roles: [ai-data-engineer, applied-ai-engineer, inference-engineer]
rounds: [coding, ml-depth]
tags: [dataset, sliding-window, stride, shift-by-one, reproducibility]
minutes: 8
lessons: [phases/19-capstone-projects/31-tokenized-dataset-sliding-window]
manuals: []
practice: []
cheatsheet: [gpt-from-scratch-training]
related: [tokenization-decoding/read-the-decoder-round-trip]
updated: 2026-11-03
---

Lee este código de dataset de la lección. `ids` es todo el corpus como un tensor de ids de tokens.

```python
@staticmethod
def count_windows(num_ids, context_length, stride):
    usable = num_ids - (context_length + 1)
    if usable < 0:
        return 0
    return 1 + usable // stride

def __getitem__(self, index):
    start = index * self.stride
    end = start + self.context_length + 1
    window = self.ids[start:end]
    return window[:-1].clone(), window[1:].clone()
```

¿Por qué cada ventana necesita un id más que la longitud de contexto, cómo cambia el conteo cuando reduce el stride a la mitad, y qué hace el loader para que dos ejecuciones vean el mismo orden?

## Respuesta corta

El target es la entrada desplazada a la izquierda por uno, así que un ejemplo de T ids de entrada necesita T más 1 ids, y el conteo es 1 más el piso de (N menos T menos 1) sobre el stride, o cero cuando el flujo es muy corto. Reducir el stride de T a T sobre 2 da unos dos veces los ejemplos con la mitad de cada ventana compartida con su vecina, y un stride de 1 multiplica el conteo por unas T veces. El cargador siembra un generador con la semilla base más el índice de época (epoch), de modo que el orden aleatorio es el mismo en cada reinicio y cada época recibe un orden nuevo.

## Respuesta completa

### El contrato de forma

Un modelo de lenguaje causal consume ids de entrada `(B, T)` e ids de target `(B, T)` donde el target en la posición t es la entrada en t más 1. Un slice de T más 1 ids da ambos tensores desde la misma memoria, lo cual hace imposible el error de desplazamiento: `window[:-1]` y `window[1:]`.

### El conteo

```text
examples = max(0, 1 + (N - (T + 1)) // S)
```

La última ventana se descarta cuando no puede llenar T más 1 ids. Rellenarla con padding también es válido, pero complica la máscara de pérdida, así que la lección la descarta.

### Stride contra redundancia

| Stride | Solapamiento | Ejemplos |
|---|---|---|
| T | ninguno | ~N sobre T |
| T sobre 2 | la mitad de cada ventana | ~dos veces tantos |
| 1 | casi todos | ~T veces tantos |

Más solapamiento mueve las fronteras de la ventana, de modo que el modelo ve más tareas distintas de predecir el siguiente token por época, al precio de más cómputo por época. La mayoría de las ejecuciones de pre-entrenamiento usan un stride igual a la longitud de contexto porque el corpus ya es más grande de lo que una época puede cubrir.

### Memoria

El dataset guarda una copia del flujo de ids y computa el inicio de cada ventana sobre la marcha, así que el costo de memoria no crece con el número de ejemplos que el stride crea.

### Determinismo

```python
generator = torch.Generator()
generator.manual_seed(base_seed + epoch)
```

La misma semilla base da el mismo orden en cada época de cada ejecución, y el índice de época le da a cada época un orden nuevo. Sin esto, dos ejecuciones que difieren en un hiperparámetro también difieren en el orden de los datos, y las curvas de pérdida divergen por razones ajenas al cambio.

## Seguimientos

- **Nivel 2:** ¿Por qué no rellenar la última ventana en vez de descartarla? Esperado: el padding necesita una máscara de pérdida para que las posiciones de relleno no cuenten; descartarla mantiene la pérdida simple.
- **Nivel 3:** ¿Por qué sembrar por época y no una vez por corrida? Esperado: un generador sembrado una vez y avanzado a través de las épocas también es reproducible, pero el orden de la época k depende entonces de reproducir cada época anterior; sembrar con la semilla base más el índice de época construye el orden de la época k directamente, lo cual una ejecución reanudada necesita.
- **Nivel 3:** ¿Qué cuesta y qué compra un stride de 1? Esperado: ~T veces el cómputo por época y redundancia pesada, contra la máxima diversidad de fronteras.
- **Nivel 4:** Divides el flujo de ids en entrenamiento y validación después de crear las ventanas. ¿Qué sale mal? Esperado: las ventanas solapadas cruzan el split, así que texto de validación aparece en entrenamiento; divide el flujo primero y luego crea las ventanas de cada parte.

## Respuestas equivocadas

- "El número de ejemplos es N dividido T." Eso ignora el id extra por ventana y el stride; la fórmula incluye ambos.
- "Una semilla fija hace que cada época vea el mismo orden." El índice de época se suma a la semilla, así que cada época recibe un orden nuevo y cada ejecución es reproducible.
- "El target es la misma ventana que la entrada." Es la ventana desplazada a la izquierda por uno; los mismos ids dan ambos tensores desde un slice.

## Enseñado en

El [capstone del dataset de ventana deslizante](../../../phases/19-capstone-projects/31-tokenized-dataset-sliding-window/) da la fórmula del conteo, el slice desplazado por uno y el cargador sembrado.