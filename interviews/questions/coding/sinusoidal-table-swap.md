---
id: sinusoidal-table-swap
title: Swap the learned position table for a fixed one
card: coding
kind: take-home
level: 2
roles: [applied-ai-engineer, inference-engineer, ai-data-engineer]
rounds: [coding, take-home]
tags: [positional-encoding, sinusoidal, parameter-count]
minutes: 20
lessons: [phases/19-capstone-projects/35-gpt-model-assembly]
manuals: []
practice: [sinusoidal-positional-encoding]
cheatsheet: [positional-encoding, gpt-from-scratch-training]
related: [coding/top-k-then-sample]
updated: 2026-11-03
---

La configuración de referencia del GPT pequeño usa un position embedding aprendido de forma 1024 por 768. Reemplázalo con una tabla sinusoidal calculada en tiempo de construcción, súmala a un lote de token embeddings, y dime cuánto cambia el conteo de parámetros y por qué el modelo sigue haciendo forward.

## Respuesta corta

Construye una tabla con una fila por posición y una columna por característica, donde la columna `2i` guarda el seno y la columna `2i + 1` guarda el coseno de la posición dividida por la base elevada a `2i` sobre el ancho del modelo. Regístrala como buffer, corta las primeras `T` filas en cada forward y súmalas a los token embeddings sin cambiar el arreglo de quien hace la llamada. La tabla tiene la misma forma que la aprendida, así que el forward queda igual, y el conteo baja en 786,432 parámetros porque la tabla ya no es aprendida.

## Respuesta completa

### La tabla

```python
def sinusoidal_pe(max_len, d_model, base):
    pos = np.arange(max_len)[:, None]
    end = 2 * (d_model // 2)
    i = np.arange(0, end, 2)
    angle = pos / base ** (i / d_model)
    pe = np.zeros((max_len, d_model))
    pe[:, 0:end:2] = np.sin(angle)
    pe[:, 1:end:2] = np.cos(angle)
    return pe


class SinusoidalPositions(nn.Module):
    def __init__(self, max_len, d_model, base):
        super().__init__()
        table = torch.as_tensor(sinusoidal_pe(max_len, d_model, base)).float()
        self.register_buffer("pe", table)

    def forward(self, x):
        return x + self.pe[: x.shape[1]]
```

El exponente es `2i` sobre el ancho, así que las frecuencias caen desde uno hasta uno sobre la base a través de las columnas. Las columnas alternan entre seno y coseno; poner todos los senos en la primera mitad y todos los cosenos en la segunda es un layout distinto y no coincide con la referencia. Las posiciones empiezan en cero. Un ancho impar no tiene par para su última columna, así que esa columna queda en cero. La tabla se construye una vez con numpy y se guarda como buffer de torch, así que se mueve al device del modelo y la suma ve dos tensors en el mismo device.

### Por qué el forward queda igual

El ensamblaje suma un vector de posición a cada vector de token antes del primer bloque. Nada aguas abajo sabe si ese vector vino de una tabla aprendida o de una fija. El contrato de forma es el mismo, así que los bloques, el LayerNorm final y la cabecera atada corren sin cambios.

### El conteo de parámetros

La tabla aprendida sostiene 1024 filas de 768 valores cada una. Quitarla de la lista de parámetros baja el conteo único de parámetros en 786,432. El contador de parámetros debe contar tensors únicos, para que la cabecera de modelo de lenguaje atada no se cuente dos veces, y no debe contar buffers.

### Dos errores que hay que evitar

- Sumar la tabla in situ con `+=` cambia los embeddings de quien hace la llamada, que el training loop aún sostiene.
- Dividir el exponente por el ancho de la parte par en vez del ancho completo le da a un ancho impar las frecuencias de un modelo más angosto.

## Preguntas de seguimiento

- **Nivel 2:** ¿Por qué intercalar seno y coseno en vez de ponerlos en dos mitades? Esperado: un checkpoint entrenado con el layout intercalado espera que cada par de columnas vecinas forme una rotación, y los dos layouts no son intercambiables.
- **Nivel 2:** ¿Qué controla la base? Esperado: la frecuencia más baja, y por tanto el rango de posiciones más largo antes de que las columnas más lentas se repitan.
- **Nivel 3:** ¿Qué esquema de posición dice la lección de ensamblaje que convierte este modelo en la siguiente familia de modelos? Esperado: un esquema rotario aplicado dentro de la atención reemplaza la tabla aditiva y deja el bloque y la cabecera sin cambios.
- **Nivel 3:** Una tabla fija no tiene parámetros; ¿qué pierde el modelo? Esperado: la capacidad de aprender features de posición desde los datos, a cambio de una tabla que extiende a cualquier longitud en la construcción.

## Respuestas equivocadas

- "Registra la tabla como parámetro para que el optimizador la refine." Entonces es de nuevo una tabla aprendida y el conteo no baja.
- "Empieza las posiciones en uno para que la primera fila no sea toda ceros y unos." La referencia empieza en cero; la fila cero es el código de la posición cero.
- "Usa el mismo exponente para las columnas de seno y coseno pero una base distinta." Las dos columnas de un par comparten un ángulo; solo difiere la función.

## Enseñado en

La [lección de ensamblaje del GPT](../../../phases/19-capstone-projects/35-gpt-model-assembly/) fija este swap como ejercicio y da el delta de parámetros, y la [práctica de encoding sinusoidal](../../../practice/sinusoidal-positional-encoding/) revisa el layout intercalado.