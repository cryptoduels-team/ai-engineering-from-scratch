---
name: skill-frame-sampler-auditor
description: Audita el muestreador de fotogramas de un pipeline de vídeo en busca de errores de uno en uno, manejo de clips cortos y consistencia del recorte
version: 1.0.0
phase: 4
lesson: 12
tags: [computer-vision, video, sampling, debugging]
---

# Auditor de muestreadores de fotogramas

El muestreo de fotogramas es donde se rompen los pipelines de vídeo. Los errores aquí se propagan a todas las métricas posteriores.

## Cuándo usarlo

- Escribir un cargador de datos de vídeo nuevo.
- Reproducir números de un paper y la exactitud de entrenamiento sale menor que la reportada.
- Depurar un modelo de vídeo cuya exactitud de evaluación es inestable entre ejecuciones.

## Entradas

- `sampler_code`: función Python que recibe (num_frames_total, T) y devuelve T índices.
- `T`: longitud de clip objetivo.
- Casos de prueba opcionales: valores de `num_frames_total` que ejercitar (p. ej. `[3, T-1, T, T+1, 30, 300, 3000]`).

## Comprobaciones

### 1. Manejo de clips cortos
Alimenta `num_frames_total < T`. Todo índice devuelto debe estar en `[0, num_frames_total - 1]`. La política estándar de relleno es repetir el último fotograma en las posiciones restantes.

### 2. Índices de frontera
Alimenta `num_frames_total == T`. Los índices devueltos deben ser exactamente `[0, 1, ..., T-1]`.

### 3. Distribución uniforme
Alimenta `num_frames_total == 10 * T`. Los índices devueltos deben ser monótonamente crecientes y aproximadamente equidistantes.

### 4. Límites de ventana densa
Para muestreo denso, alimenta `num_frames_total == 3 * T`. Los índices devueltos deben formar una ventana contigua, sin cruzar nunca el final del clip.

### 5. Determinismo
Llama al muestreador dos veces con las mismas entradas y (para muestreadores deterministas) el mismo RNG. Los índices deben coincidir.

### 6. Consistencia del recorte
Si el pipeline también devuelve un recorte espacial por fotograma, ejecuta el muestreador dos veces para el mismo clip con la misma semilla y confirma que todos los fotogramas usan la misma caja de recorte (mismo `(x, y, w, h)`). Recortes distintos por fotograma dentro de un clip destruye la coherencia temporal y es un error silencioso clásico. Variación aceptable: aumento aplicado *por clip*, consistente dentro de un clip.

## Informe

```
[sampler audit]
  name: <function name>
  T:    <int>

[short-clip handling]
  passed | failed (<details>)

[boundary]
  passed | failed

[uniform spacing]
  passed | failed (<stddev of gaps>)

[dense window]
  passed | failed (<details>)

[determinism]
  passed | failed

[crop consistency]
  passed | failed (<per-frame crop varies: yes/no>)

[verdict]
  ok | fix required
```

## Reglas

- Nunca marques un muestreador como "ok" si el manejo de clips cortos devuelve índices fuera de rango.
- Los muestreadores densos nunca deben devolver una ventana que cruce `num_frames_total - 1`.
- Si el muestreador es estocástico (denso), prueba el determinismo solo con un RNG con semilla explícita.
- Sugiere, pero no corrijas en silencio, las políticas canónicas: rellenar con el último fotograma, acotar la ventana al final, redondear intervalos semiabiertos.
