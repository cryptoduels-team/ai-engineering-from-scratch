Un benchmark de serving da una tabla de números por cada configuración. Tienes que leer la tabla y decidir. En este laboratorio lees ejecuciones reales de SGLang 0.5.22 de Qwen3-8B en una NVIDIA L4. Encuentras dónde deja de subir el throughput, dónde rompe el SLO de latencia, qué aporta FP8 y si un bloque de precarga más pequeño ayuda.

Los datos vienen de `manuals/sglang-101/capture/gpu/summary/l4.json` en este repositorio. `support.py` tiene una copia de las filas que el laboratorio necesita. Cada valor es la mediana de tres semillas. Las filas `MIXED` también guardan el `min` y el `max` de las tres semillas.

## Tarea

Escribe cinco funciones auxiliares y `answers()`, y después el experimento en `answers()`.

1. `gains(ys)` devuelve un arreglo de tipo float de longitud $n - 1$. La entrada $i$ es $y_{i+1} / y_i - 1$.
2. `saturation_point(xs, ys, min_gain=0.05)` encuentra el primer paso $i` con ganancia estrictamente por debajo de `min_gain`. Devuelve `xs[i]`, el último nivel antes de ese paso. Si ningún paso tiene ganancia por debajo de `min_gain`, devuelve `xs[-1]`.
3. `largest_within(xs, ys, limit)` devuelve el mayor `x` cuyo `y` es menor o igual que `limit`. Si ningún `y` cumple el límite, devuelve `None`.
4. `pct_change(new, old)` devuelve $100 \cdot (new - old) / old$.
5. `ranges_overlap(a, b)` recibe dos dicts con las claves `"min"` y `"max"`. Devuelve `True` cuando $a_{min} \le b_{max}$ y $b_{min} \le a_{max}$.

Haz después el experimento en `answers()`. Usa las funciones auxiliares.

1. Barre la concurrencia de 1 a 64 en `LOAD["default"]`. Mide `output_throughput`. Informa el punto de saturación con `min_gain = 0.05` como `saturation_default`.
2. Repite el paso 1 para `LOAD["fp8"]`. Informa `saturation_fp8`.
3. En `LOAD["default"]`, mide `p99_ttft_ms` en cada concurrencia. Informa la mayor concurrencia con `p99_ttft_ms` dentro de `SLO["ttft_ms"]` como `slo_concurrency_default`.
4. En `LOAD["default"]`, mide `goodput_rps`. Informa la concurrencia con el mayor goodput como `best_goodput_concurrency_default`. Si dos niveles tienen el mismo goodput, usa la concurrencia menor.
5. En la concurrencia 32, divide el `output_throughput` de FP8 por el `output_throughput` por defecto. Informa la razón como `fp8_speedup_c32`.
6. Cambia el bloque de precarga del valor por defecto (4096 tokens) a 1024 tokens. Compara `MIXED["chunk-1024"]` con `MIXED["default"]` a la misma tasa. Usa el campo `"median"`. Informa la media sobre las tres tasas de `pct_change` de `median_ttft_ms` como `chunk_ttft_change_pct`. Informa la misma media para `output_throughput` como `chunk_throughput_change_pct`. El valor nuevo es el del bloque de 1024. El valor antiguo es el por defecto.
7. Para cada tasa, comprueba si los rangos de semillas de `median_ttft_ms` de las dos configuraciones se solapan. Informa el número de tasas con solapamiento como `chunk_overlap_rates`.

## Entrada y salida

| Nombre | Tipo | Forma | Significado |
|---|---|---|---|
| `xs` | lista de números | `(n,)` | los niveles de la variable que cambias, en orden creciente |
| `ys` | lista de floats | `(n,)` | el valor medido en cada nivel, todos por encima de 0 para `gains` |
| `min_gain` | float | escalar | la menor ganancia relativa que cuenta como subida |
| `limit` | float | escalar | el límite del SLO, en la unidad de `ys` |
| `new`, `old` | float | escalar | el valor cambiado y el valor base, `old` no es 0 |
| `a`, `b` | dict | claves `min`, `max` | un rango de semillas cada uno |

- `gains` devuelve un arreglo de tipo float de forma `(n - 1,)`.
- `saturation_point` y `largest_within` devuelven un elemento de `xs`. `largest_within` puede devolver `None`.
- `pct_change` devuelve un float. `ranges_overlap` devuelve un bool.
- `answers()` devuelve un dict con las ocho claves anteriores. Cada valor es un `float` de Python.

## Restricciones

- `2 <= n <= 20` para `gains` y `saturation_point`.
- No cambies las listas de entrada.
- No redondees las respuestas. Las comprobaciones aceptan una diferencia relativa de `1e-6` respecto de la ejecución de referencia.
- Usa solo los datos de `support.py`. Usa solo NumPy y la biblioteca estándar.

## Ejemplos

```python
gains([13.42, 31.2, 61.54])
```

```text
[1.32488823 0.9724359 ]
```

```python
saturation_point([1, 2, 4, 8], [10.0, 20.0, 20.5, 30.0])
```

```text
2
```

La ganancia de 2 a 4 es 0.025, por debajo de 0.05. La serie vuelve a subir en 8, pero la regla para en la primera ganancia baja.

```python
largest_within([1, 2, 4, 8], [100.0, 900.0, 1000.0, 1200.0], 1000.0)
```

```text
4
```

```python
pct_change(37411.99, 35999.18)
```

```text
3.9245616150145577
```

`answers()["saturation_default"]` es `32.0`.
