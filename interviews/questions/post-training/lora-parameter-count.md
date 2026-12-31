---
id: lora-parameter-count
title: Count the parameters of one LoRA adapter
card: post-training
kind: estimate
level: 1
roles: [applied-ai-engineer, inference-engineer]
rounds: [screen, ml-depth]
tags: [lora, rank, parameter-count, adapters]
minutes: 6
lessons: [phases/11-llm-engineering/08-fine-tuning-lora]
manuals: []
practice: [lora-forward]
cheatsheet: [lora-fine-tuning]
related: [post-training/qlora-on-one-gpu]
updated: 2026-11-03
---

Una proyección de atención en tu modelo es una matriz cuadrada con 4,096 filas y 4,096 columnas. Le añades un adapter LoRA de rank 16. ¿Cuántos valores entrena el adapter, y qué proporción de la matriz congelada es esa? Luego di qué cambia cuando doblas el rank.

## Respuesta corta

El adapter son dos matrices delgadas: A con 16 filas y 4,096 columnas, y B con 4,096 filas y 16 columnas. Cada una sostiene 65,536 valores, así que el adapter entrena 131,072 parámetros. La matriz congelada sostiene 16,777,216, así que el adapter es el 0.78 por ciento de ella. Un rank doblado duplica el adapter, porque su tamaño es lineal en el rank.

## Respuesta completa

### El conteo

```text
y = W x + (alpha / r) B A x
A: r x d_in  = 16 x 4096 = 65,536
B: d_out x r = 4096 x 16 = 65,536
adapter      = 131,072
W            = 4096 x 4096 = 16,777,216
share        = 0.78 percent
```

### Por qué tan pocos parámetros funcionan

La actualización que el fine-tuning hace a una matriz de pesos tiene un rank intrínseco bajo. Un rank de 16 o 32 captura la mayor parte. La lección reporta LoRA en rank 16 dentro de cerca de un punto del fine-tuning completo en los benchmarks que lista.

### La tabla de ranks

| Rank | Parámetros para una matriz de 4096 por 4096 |
|---|---|
| 4 | 32,768 |
| 8 | 65,536 |
| 16 | 131,072 |
| 32 | 262,144 |
| 64 | 524,288 |

### Alpha

La escala `alpha / r` fija cuánto cuenta la salida del adapter. Con alpha igual al rank, la escala es uno; una convención común fija alpha en el doble del rank. Alpha cambia el tamaño de paso efectivo, no el conteo de parámetros.

### Qué matrices

El conteo de arriba es una matriz. Los adapters en las proyecciones de consulta y value de cada capa son el arranque usual. Añadir las proyecciones de clave y output y las capas del MLP eleva un poco la calidad y, en la tabla de 7B de la lección, eleva el conteo de 9.4M a 37.7M.

## Preguntas de seguimiento

- **Nivel 1:** ¿Por qué B empieza en cero? Esperado: el producto B A es entonces cero, así que el modelo arranca desde su comportamiento original y aprende el cambio paso a paso.
- **Nivel 2:** ¿Cómo cambia el conteo para una matriz que no es cuadrada? Esperado: A es r por el ancho de entrada y B es la altura de salida por r, así que el conteo es r por la suma de los dos lados; sigue siendo lineal en el rank.
- **Nivel 2:** ¿A qué rank empieza a desvanecerse la ventaja de memoria? Esperado: la lección sitúa el punto de retornos decrecientes más allá de 64, donde la calidad deja de mejorar y los adapters dejan de ser pequeños.
- **Nivel 3:** Después de entrenar, ¿cómo eliminas el costo del segundo producto de matrices en inferencia? Esperado: fusiona, computa W más alpha sobre r por B A una vez, y guarda una matriz completa del tamaño original.

## Respuestas incorrectas

- "El adapter entrena r al cuadrado de parámetros." Entrena r por la suma de los dos lados de la matriz; r al cuadrado sería un bloque diminuto, no las dos matrices delgadas.
- "Doblar el rank duplica la calidad." La ganancia se aplana rápido; la lección encuentra rank 16 dentro de cerca de un punto del fine-tuning completo y poca ganancia más allá de 64.
- "Alpha añade parámetros." Alpha es un escalar fijo sobre la salida del adapter; cambia el tamaño de paso efectivo, no el conteo.

## Enseñado en

La [lección de LoRA](../../../phases/11-llm-engineering/08-fine-tuning-lora/) cuenta los parámetros del adapter y construye la capa en PyTorch.