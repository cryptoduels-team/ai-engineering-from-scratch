# Acumulación de gradientes

> Entrena con un batch efectivo que no puedes pagar, un micro-batch a la vez. Escala la pérdida, retén el paso del optimizador y deja que los gradientes se acumulen.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** lecciones 42 a 45 de la Fase 19
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Derivar la identidad del batch efectivo: `effective_batch = micro_batch * accum_steps * world_size`, que sobre el único dispositivo que usa esta lección es `micro_batch * accum_steps`.
- Implementar el escalado de la pérdida por micro-batch para que el gradiente acumulado coincida con un único backward de batch completo.
- Omitir la sincronización del optimizador hasta el último micro-batch (sync-on-last-step).
- Leer una curva de rendimiento frente a batch efectivo y explicar el rendimiento decreciente.

## El problema

Quieres entrenar con un batch efectivo de 512 porque la curva de pérdida es más suave y el paso del optimizador tiene más sentido a esa escala. El acelerador sobre la mesa admite 32 ejemplos antes de quedarse sin memoria. Duplicar el batch no es una opción. Reducir el modelo a la mitad no es una opción. El truco al que recurrió el campo en 2017 y que nunca dejó de usar es ejecutar 16 pases backward, dejar que los gradientes se acumulen dentro de los buffers de parámetros y ejecutar el paso del optimizador solo cuando el contador alcanza el objetivo.

El riesgo es que la pérdida ya no es el mismo número que era con el batch más grande. La entropía cruzada de 16 mini-batches, sumada de forma ingenua, es 16 veces la pérdida de un batch completo. Sin escalado, la dirección del gradiente es correcta pero la magnitud es incorrecta, y el paso del optimizador es 16 veces demasiado grande. La solución es una división. La solución también es fácil de olvidar.

## El concepto

```mermaid
flowchart LR
  start[start] --> zero[poner gradientes en cero]
  zero --> mb1[microlote 1: propagación y retropropagación con escala]
  mb1 --> mb2[microlote 2: propagación y retropropagación con escala]
  mb2 --> dots[...]
  dots --> mbN[microlote N: propagación y retropropagación con escala + sincronización]
  mbN --> step[paso del optimizador]
  step --> next[siguiente paso efectivo]
```

El contrato es breve:

- La pérdida de cada micro-batch se divide por `accum_steps` antes de `backward()`. PyTorch suma los gradientes en `param.grad` por defecto; la división devuelve la suma acumulada a la escala correcta.
- El paso del optimizador se ejecuta una vez por batch efectivo, después del backward del último micro-batch. Ejecutar el paso a mitad de la acumulación sesga cada parámetro del que depende el resto de la ejecución.
- El estado del optimizador (buffers de momentum, momentos de Adam) avanza una vez por paso efectivo, no una vez por micro-batch. De lo contrario, las medias móviles exponenciales verían una frecuencia incorrecta y consumirían el schedule demasiado rápido.
- En un único dispositivo esto es mera contabilidad. En un clúster multi-rank, el mismo patrón envuelve los micro-batches no finales en un contexto `no_sync` que omite el all-reduce de gradientes; el último micro-batch reduce el gradiente acumulado completo en un solo pase en lugar de pagar N veces el coste de red.

### La prueba de equivalencia en código

```python
loss = criterion(model(x_full), y_full)
loss.backward()
opt.step()
```

es equivalente a

```python
for x, y in chunks(x_full, y_full, n):
    scaled = criterion(model(x), y) / n
    scaled.backward()
opt.step()
```

salvo por el orden de suma en coma flotante. El buffer de gradiente acumulado al final del bucle es el mismo tensor que produciría un único backward de batch completo. El código de la lección lo verifica con una aserción de diferencia máx-abs menor que 1e-4 en `equivalence_check`.

### A dónde va el coste

Cada micro-batch cuesta un forward y un backward. Con acumulación intercambias memoria por tiempo. La curva de rendimiento en `outputs/accum-curve.json` muestra qué ocurre cuando el batch efectivo crece con micro-batch fijo:

```mermaid
flowchart TD
  micro[micro lote fijo] --> small[acumulación pequeña: presupuesto de ruido de pérdida bajo, alta rotación de pasos]
  micro --> large[acumulación grande: pérdida suave, paso del optimizador raro]
  small --> sps1[muestras por segundo se satura en el límite del hardware]
  large --> sps2[muestras por segundo aún alcanza el límite del hardware]
  sps1 --> note[muestras totales por paso del optimizador escala lineal con la acumulación]
  sps2 --> note
```

No hay almuerzo gratis. Duplicar `accum_steps` duplica el tiempo de reloj por paso del optimizador. Lo que cambia es la varianza de la estimación del gradiente: con el mismo presupuesto de reloj has hecho menos pasos del optimizador, pero cada uno se promedió sobre más muestras. La literatura trata el batch grande y el batch pequeño como problemas de optimización distintos; la lección aquí es mecánica, no estadística.

```figure
cc-grad-accumulation
```

## Constrúyelo

`code/main.py` es el artefacto ejecutable. Hace tres cosas.

### Paso 1: comprobación de equivalencia

`equivalence_check()` construye dos copias de la misma red con la misma semilla. Una ve un batch de 16 muestras en un solo pase forward. La otra ve cuatro fragmentos de 4 muestras con la pérdida dividida por cuatro. La función compara los buffers de gradiente antes del paso del optimizador y los parámetros después. La aserción es `max_abs_diff < 1e-4`.

### Paso 2: patrón sync-on-last-step

`train_one_optimizer_step` recorre los micro-batches. Para cada micro-batch excepto el último entra en `no_sync_context(model)`. En un solo proceso el contexto es un no-op; en DDP es aquí donde se omite el all-reduce de gradientes. La contabilidad es la misma en cualquier caso. Un `sync_counter` registra cuántas veces salimos del ámbito no_sync; con N micro-batches el conteo es uno por paso efectivo, no N.

### Paso 3: la curva de rendimiento

`sweep_effective_batches` ejecuta el mismo modelo con un micro-batch fijo y una lista de pasos de acumulación. Para cada configuración registra:

- `samples_per_sec`: muestras totales vistas divididas por tiempo de reloj
- `median_step_ms`: percentil 50 por paso efectivo
- `sync_calls`: puntos colectivos ejercitados
- `avg_loss`: promedio sobre los pasos del optimizador del barrido

La salida termina en `outputs/accum-curve.json` y es reutilizable desde un notebook.

Ejecútalo:

```bash
python3 code/main.py
```

El script imprime el diff de equivalencia, luego la tabla del barrido, luego la ruta JSON. Código de salida cero.

## Úsalo

En el entrenamiento de producción, la acumulación de gradientes vive tras un único parámetro de control. El patrón de PyTorch es `accumulation_steps = effective_batch // (micro_batch * world_size)`. Los frameworks que aquí no tienes permitido usar envuelven el mismo bucle, pero los pasos son los mismos: escalar la pérdida, omitir la sincronización en los micro-batches no finales, acumular y dar un solo paso.

Tres patrones en el mundo real:

- El tamaño del micro-batch se elige para saturar la memoria del dispositivo. Cualquier valor menor desperdicia ciclos del acelerador. Cualquier valor mayor se cuelga.
- El batch efectivo se elige a partir de un schedule de tasa de aprendizaje. Los batches efectivos grandes necesitan tasas de aprendizaje escaladas y warmup; esta es la regla de escalado lineal de la que se habla desde 2017.
- El número de acumulaciones es el puente entre ambos y el único parámetro de control que puedes ajustar en tiempo de ejecución sin reescribir el data loader.

## Entrégalo

`outputs/skill-gradient-accumulation.md` captura la receta para que un colega pueda incorporarla en un repositorio nuevo: escalar la pérdida por `accum_steps`, omitir la sincronización del optimizador en los micro-batches no finales, ejecutar el paso del optimizador una vez por batch efectivo y registrar el rendimiento frente al batch efectivo como JSON para que el trade-off sea visible.

## Ejercicios

1. Vuelve a ejecutar el barrido con `--num-steps 100` y grafica muestras por segundo frente a batch efectivo. ¿Dónde se aplana la curva?
2. Añade una variante de escalado incorrecta (sin división) y muestra el diff de parámetros en el paso 1 contra la referencia.
3. Cambia SGD por AdamW y confirma que el estado del optimizador avanza una vez por paso efectivo, no una vez por micro-batch.
4. Introduce un wrapper real de `DistributedDataParallel` y enruta el `no_sync_context` a su método. Confirma que sync_calls cae en N-1 por batch efectivo.
5. Modifica la comprobación de equivalencia para comparar dos repartos de micro-batches distintos (2 por 8 frente a 4 por 4) y explica cualquier tolerancia que necesites relajar.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---------|----------------------|------------------------------|
| Micro batch | El batch que pasas por el forward | El fragmento que cabe en memoria en un solo pase forward |
| Accum steps | Pases backward por paso | Número de backwards sumados antes de un paso del optimizador |
| Batch efectivo | El batch | Micro batch por accum steps por el world size del paralelismo de datos |
| Escalado de la pérdida | Dividir por N | División por micro-batch para que los gradientes sumados coincidan con el batch completo |
| Sync on last | Omitir el resto | Ejecutar el colectivo de gradientes solo en el último backward de la ventana |

## Lecturas adicionales

- Documentación de PyTorch sobre `DistributedDataParallel.no_sync` para la versión de producción del truco sync-on-last-step.
- Goyal et al., 2017, sobre escalado lineal para entrenamiento con batch grande, la razón canónica para preocuparse por el batch efectivo.
- El issue tracker de PyTorch sobre las interacciones de la acumulación de gradientes con el unscaling de precisión mixta.
- Las lecciones 42 a 45 de la Fase 19 cubren el modelo, el data loader, el optimizador y el andamiaje del trainer que esta lección asume.
- La lección 47 de la Fase 19 cubre el checkpoint y la reanudación para que una ejecución larga de acumulación sobreviva a un límite de tiempo de reloj.