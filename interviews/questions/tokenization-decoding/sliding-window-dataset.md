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

¿Por qué cada ventana necesita un id más que la longitud de contexto, cómo cambia el conteo cuando reduce el stride a la mitad, y qué hace el loader para que dos corridas vean el mismo orden?

## Respuesta corta

El target es el input desplazado a la izquierda por uno, así que un ejemplo de T ids de input necesita T más 1 ids, y el conteo es 1 más el piso de (N menos T menos 1) sobre el stride, o cero cuando el stream es muy corto. Reducir el stride de T a T sobre 2 da unos dos veces los ejemplos con la mitad de cada ventana compartida con su vecina, y un stride de 1 multiplica el conteo por unas T veces. El loader siembra un generador con la seed base más el índice de epoch, de modo que el shuffle es el mismo en cada reinicio y cada epoch recibe un shuffle nuevo.

## Respuesta completa

### El contrato de forma

Un modelo de lenguaje causal consume ids de input `(B, T)` e ids de target `(B, T)` donde el target en la posición t es el input en t más 1. Un slice de T más 1 ids da ambos tensors desde la misma memoria, lo cual hace imposible el error de shift: `window[:-1]` y `window[1:]`.

### El conteo

```text
examples = max(0, 1 + (N - (T + 1)) // S)
```

La última ventana se descarta cuando no puede llenar T más 1 ids. Rellenarla con padding también es válido, pero complica la máscara de pérdida, así que la lección la suelta.

### Stride contra redundancia

| Stride | Solapamiento | Ejemplos |
|---|---|---|
| T | ninguno | ~N sobre T |
| T sobre 2 | la mitad de cada ventana | ~dos veces tantos |
| 1 | casi todos | ~T veces tantos |

Más solapamiento mueve las fronteras de la ventana alrededor, de modo que el modelo ve más tareas distintas de predecir-el-siguiente-token por epoch, al precio de más cómputo por epoch. La mayoría de las corridas de pre-entrenamiento usan un stride igual a la longitud de contexto porque el corpus ya es más grande de lo que un epoch puede cubrir.

### Memoria

El dataset guarda una copia del stream de ids y computa el inicio de cada ventana sobre la marcha, así que el costo de memoria no crece con el número de ejemplos que el stride crea.

### Determinismo

```python
generator = torch.Generator()
generator.manual_seed(base_seed + epoch)
```

La misma seed base da el mismo orden en cada epoch de cada corrida, y el índice de epoch le da a cada epoch un shuffle nuevo. Sin esto, dos corridas que difieren en un hiperparámetro también difieren en orden de datos, y las curvas de pérdida divergen por razones ajenas al cambio.

## Seguimientos

- **Nivel 2:** ¿Por qué no rellenar la última ventana en vez de soltarla? Esperado: el padding necesita una máscara de pérdida para que las posiciones de pad no cuenten; soltarla mantiene la pérdida simple.
- **Nivel 3:** ¿Por qué sembrar por epoch y no una vez por corrida? Esperado: un generador sembrado una vez y avanzado a través de los epochs también es reproducible, pero el orden del epoch k depende entonces de reproducir cada epoch anterior; sembrar con la seed base más el índice de epoch construye el orden del epoch k directamente, lo cual una corrida reanudada necesita.
- **Nivel 3:** ¿Qué cuesta y qué compra un stride de 1? Esperado: ~T veces el cómputo por epoch y redundancia pesada, contra la máxima diversidad de fronteras.
- **Nivel 4:** Divides el stream de ids en train y validación después de windowing. ¿Qué sale mal? Esperado: las ventanas solapadas cruzan el split, así que texto de validación aparece en entrenamiento; divide el stream primero, luego ventana cada parte.

## Respuestas equivocadas

- "El número de ejemplos es N dividido T." Eso ignora el id extra por ventana y el stride; la fórmula tiene ambos.
- "Una seed fija hace que cada epoch vea el mismo orden." El índice de epoch se suma a la seed, así que cada epoch recibe un shuffle nuevo y cada corrida es reproducible.
- "El target es la misma ventana que el input." Es la ventana desplazada a la izquierda por uno; los mismos ids dan ambos tensors desde un slice.

## Enseñado en

El [capstone del dataset de ventana deslizante](../../../phases/19-capstone-projects/31-tokenized-dataset-sliding-window/) da la fórmula del conteo, el slice shift-by-one y el loader sembrado.