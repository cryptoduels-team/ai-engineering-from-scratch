---
id: kv-cache-capacity-slide
title: A KV cache that loses its last slot
card: coding
kind: code-reading
level: 3
roles: [inference-engineer, applied-ai-engineer]
rounds: [coding, debugging]
tags: [kv-cache, decode, capacity, sliding-window]
minutes: 10
lessons: [phases/19-capstone-projects/35-gpt-model-assembly]
manuals: []
practice: [kv-cache-append]
cheatsheet: [inference-optimization]
related: [coding/top-k-then-sample]
updated: 2026-11-03
---

Un bucle de decode mantiene keys y values en un cache preasignado y hace atender una consulta sobre el prefijo almacenado. La generación siempre se detiene un token antes de la longitud de contexto configurada, y los primeros tokens de un prompt largo atienden a filas de ceros extras. El código del cache es:

```python
class KVCache:
    def __init__(self, max_len, d_k, d_v):
        self.k = np.zeros((max_len, d_k))
        self.v = np.zeros((max_len, d_v))
        self.n = 0

    def append(self, k, v):
        k = np.atleast_2d(k)
        v = np.atleast_2d(v)
        self.n += k.shape[0]
        if self.n >= self.k.shape[0]:
            raise ValueError("cache full")
        self.k[self.n - k.shape[0]:self.n] = k
        self.v[self.n - k.shape[0]:self.n] = v

    def keys(self):
        return self.k
```

Explica los dos síntomas desde el código y corrígelos.

## Respuesta corta

El test de capacidad rechaza un append que termina exactamente en la capacidad, así que el último slot nunca se usa y la generación se detiene un token antes. El contador también se actualiza antes del test, así que un append rechazado deja la longitud mal. El accesor devuelve todo el buffer en vez del prefijo lleno, así que la atención ve las filas vacías de ceros. Revisa que la longitud más los pasos nuevos no exceda la capacidad antes de tocar el contador, y devuelve vistas de las primeras `n` filas.

## Respuesta completa

### Defecto uno: el borde

Un append que llena el cache hasta su capacidad es válido. El test debe rechazar solo cuando la longitud nueva excedería la capacidad. Con la comparación estricta la última fila queda muerta, y un bucle de generación que dimensiona el cache desde la longitud de contexto se detiene un token antes.

### Defecto dos: el contador

Sumar a la longitud antes del chequeo significa que un append fallido deja el cache reclamando pasos que nunca almacenó. La siguiente llamada entonces escribe más allá de los datos reales o rechaza un append válido. La regla de la práctica es que un append rechazado no cambia nada.

### Defecto tres: la vista

`keys()` devuelve cada fila del buffer, llena o no. El query entonces atiende sobre filas de cero que llevan peso después del softmax, lo que diluye la salida para prefijos cortos. Devuelve solo las primeras `n` filas.

### La clase corregida

```python
    def append(self, k, v):
        k = np.atleast_2d(k)
        v = np.atleast_2d(v)
        if k.shape[0] != v.shape[0]:
            raise ValueError("keys and values differ in steps")
        if self.n + k.shape[0] > self.k.shape[0]:
            raise ValueError("cache full")
        self.k[self.n:self.n + k.shape[0]] = k
        self.v[self.n:self.n + k.shape[0]] = v
        self.n += k.shape[0]

    def keys(self):
        return self.k[:self.n]

    def values(self):
        return self.v[:self.n]
```

La copia dentro del buffer también protege el cache de cambios posteriores en los arreglos de quien hace la llamada.

### Cómo esto encuentra al bucle de generación

El generador de la lección de ensamblaje mantiene la ventana activa dentro de la longitud de contexto descartando los tokens más viejos cuando el prompt más los tokens generados la excedería. Un cache con capacidad fija necesita la misma regla un nivel abajo: o rechaza el append y deja que el bucle deslice la ventana, o evicta las filas más viejas. La práctica fija la versión que rechaza para que el borde sea explícito.

## Preguntas de seguimiento

- **Nivel 3:** ¿Qué hace el paso de decode con las claves almacenadas? Esperado: puntúa una consulta contra cada key almacenada, divide por la raíz cuadrada del tamaño de clave, toma un softmax y pondera los values almacenados.
- **Nivel 3:** Un segundo bug escribe cada append en la fila cero. ¿Cuál es el síntoma? Esperado: los pasos nuevos sobreescriben a los viejos, así que la atención solo ve el último append y el modelo pierde su contexto.
- **Nivel 4:** ¿Dónde cambia un cache pageado este diseño? Esperado: la capacidad se vuelve un pool de bloques de tamaño fijo compartidos por solicitudes, así que un append que necesita un bloque nuevo puede esperar o ser preemption en vez de fallar la solicitud.

## Respuestas equivocadas

- "Usa mayor-o-igual para que el cache nunca se desborde." También rechaza el llenado exacto y desperdicia el último slot.
- "Devuelve el buffer completo; las filas de cero no tienen efecto." Las claves de cero aún reciben peso de softmax y jalan la salida hacia los valores de cero.
- "Actualiza el conteo primero para que los índices de slice sean más simples." Un append rechazado entonces corrompe la longitud.

## Enseñado en

La [lección de ensamblaje del GPT](../../../phases/19-capstone-projects/35-gpt-model-assembly/) acota la generación a la longitud de contexto con una ventana deslizante, y la [práctica del KV cache](../../../practice/kv-cache-append/) fija la regla de capacidad y las vistas del prefijo lleno.