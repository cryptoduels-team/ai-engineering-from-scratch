---
id: rmsnorm-vs-layernorm
title: Swap the final LayerNorm for RMSNorm without breaking it
card: coding
kind: code-reading
level: 3
roles: [inference-engineer, applied-ai-engineer, ai-data-engineer]
rounds: [coding, ml-depth]
tags: [layernorm, rmsnorm, normalization]
minutes: 10
lessons: [phases/19-capstone-projects/35-gpt-model-assembly]
manuals: []
practice: [layer-norm-rms-norm]
cheatsheet: [transformers-attention, gpt-from-scratch-training]
related: [coding/decay-split-param-groups]
updated: 2026-11-03
---

La lección de ensamblaje dice que cambiar la activación y reemplazar LayerNorm por RMSNorm convierte su modelo en la siguiente familia de modelos abiertos. Un candidato entrega este RMSNorm:

```python
def rms_norm(x, weight, eps):
    mean = x.mean(axis=-1, keepdims=True)
    var = ((x - mean) ** 2).mean(axis=-1, keepdims=True)
    return weight * (x - mean) / np.sqrt(var) + eps
```

¿Qué está mal y qué calcula la función correcta?

## Respuesta corta

Esto es un LayerNorm sin shift, no un RMSNorm, y suma epsilon después de la raíz cuadrada en vez de dentro de ella. RMSNorm no resta la media. Divide la entrada por la raíz de la media de los cuadrados sobre el último eje, con epsilon dentro de la raíz, y multiplica por un peso aprendido.

## Respuesta completa

### Las dos normalizaciones

```python
def layer_norm(x, gamma, beta, eps):
    mean = x.mean(axis=-1, keepdims=True)
    var = ((x - mean) ** 2).mean(axis=-1, keepdims=True)
    return gamma * (x - mean) / np.sqrt(var + eps) + beta


def rms_norm(x, weight, eps):
    ms = (x ** 2).mean(axis=-1, keepdims=True)
    return weight * x / np.sqrt(ms + eps)
```

LayerNorm centra y escala cada vector de token, luego aplica una escala y un shift aprendidos. RMSNorm conserva la dirección del vector y solo fija su magnitud. No tiene resta de media ni shift, lo que ahorra una reducción por token y un vector de parámetros por capa.

### El epsilon

Epsilon existe para mantener la división definida cuando la varianza o la media cuadrática está cercana a cero. Dentro de la raíz acota el denominador por abajo. Fuera de la raíz no hace nada con una varianza cero y desplaza cada salida por una constante, lo cual está mal en ambos casos. La tarea de práctica tiene un mutante para cada una de estas colocaciones.

### Sobre qué eje

Ambas normalizaciones reducen sobre el último eje, el eje de características, independientemente para cada token en cada elemento del lote. Reducir sobre el eje de batch convierte la capa en una estadística de lote, que cambia con la composición del lote y rompe la inferencia de un solo ejemplo.

### Varianza sesgada

LayerNorm usa la varianza sesgada, la media de las desviaciones al cuadrado sobre el conteo de características. La estimación insesgada con uno menos en el denominador es una convención estadística que no pertenece aquí y hace que la salida discrepe con cada versión de biblioteca estándar por un factor que depende del ancho.

### Por qué el swap es seguro en el ensamblaje

La normalización final está entre el último bloque y la cabecera atada, y ambas funciones toman y devuelven la misma forma. Cambia la clase, quita el parámetro de shift, y la cabecera, el embedding y el bucle de generación quedan intactos.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué controla el argumento epsilon de quien hace la llamada, y qué pasa si la función lo ignora? Esperado: el piso del denominador; ignorarlo y usar una constante fija hace que falle una comparación con la referencia cuando quien hace la llamada pasa un valor distinto.
- **Nivel 3:** ¿Por qué RMSNorm no tiene parámetro de shift? Esperado: no centra la entrada, así que no hay media que restaurar; el sesgo de la capa lineal siguiente puede absorber un shift si se necesitara.
- **Nivel 4:** Un checkpoint preentrenado tiene escalas y shifts de LayerNorm y tú intercambias RMSNorm. ¿Qué se rompe? Esperado: el shift no tiene dónde cargarse y la escala se aprendió sobre entradas centradas, así que el modelo cargado ya no coincide con la función entrenada.

## Respuestas equivocadas

- "RMSNorm es LayerNorm con el shift removido." También remueve la resta de media; sin esa diferencia no sería una capa distinta.
- "La colocación de epsilon no importa para inputs normales." Importa exactamente para las entradas para los que existe, los de varianza cercana a cero.
- "Usa la varianza insesgada, es más correcta." Las versiones de biblioteca estándar usan la forma sesgada; la elección es un contrato, no una pregunta de estadística.

## Enseñado en

La [lección de ensamblaje del GPT](../../../phases/19-capstone-projects/35-gpt-model-assembly/) coloca el LayerNorm final y nombra el swap por RMSNorm, y la [práctica de normalización](../../../practice/layer-norm-rms-norm/) revisa ambas funciones.