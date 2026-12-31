# Recorte de gradientes y precisión mixta

> El optimizador y el schedule de la lección anterior suponen que los gradientes son razonables. Normalmente no lo son. Un único lote defectuoso puede disparar la norma del gradiente en tres órdenes de magnitud. El entrenamiento en precisión mixta amplifica esto al introducir desbordamiento de FP16 del lado de la pérdida. Esta lección construye los dos cinturones de seguridad sin los que el entrenamiento de producción no puede desplegarse: el recorte de gradientes a una norma L2 global configurada, y un bucle de precisión mixta con autocast y GradScaler que detecta NaN e Inf, omite el paso de forma limpia y registra el factor de escalado para el análisis forense.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 30-37
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Calcular la norma L2 global sobre los gradientes de todos los parámetros y recortar in situ cuando supere un umbral configurado.
- Envolver un paso de entrenamiento en autocast más un GradScaler para que los pases hacia adelante y hacia atrás en FP16 sobrevivan al desbordamiento.
- Detectar NaN e Inf en la pérdida o en el gradiente, omitir el paso del optimizador y registrar la omisión.
- Informar el factor de escalado del GradScaler en cada paso para que una secuencia larga de omisiones sea visible de inmediato.

## El problema

Una ejecución de entrenamiento que ayer funcionó sin problemas produce una curva de pérdida que se hace vertical en el paso 8217. El culpable es un único lote cuya norma de gradiente es 4200, veinte veces el pico anterior. Sin recorte, el optimizador aplica un paso que deshace todo lo que el modelo había aprendido en la hora previa. Con un recorte L2 global en norma 1.0, el mismo lote contribuye una actualización de norma unidad; la pérdida se mantiene en su línea de tendencia; la ejecución sobrevive.

El entrenamiento en precisión mixta multiplica el rendimiento por 2-3x al calcular el pase hacia adelante y la mayor parte del pase hacia atrás en FP16. El precio es que FP16 tiene un rango de exponente estrecho. Un gradiente típico que se desborda en FP16 se evalúa como Inf, que se propaga a las capas siguientes como NaN y que en el siguiente paso del optimizador establece cada peso en NaN. El GradScaler de PyTorch resuelve esto multiplicando la pérdida por un factor de escalado grande antes del pase hacia atrás y dividiendo los gradientes por el mismo factor antes del paso del optimizador. Si algún gradiente es Inf o NaN en el momento de desescalar, el scaler omite el paso y reduce a la mitad el factor de escalado; si los N pasos anteriores fueron limpios, el scaler duplica el factor. A lo largo del entrenamiento, el factor encuentra el valor más alto que permite el rango de FP16.

El problema de construcción es conectar ambos correctamente. Si recortas antes de desescalar, el umbral se aplica sobre los gradientes escalados; si recortas después de desescalar, el orden de las operaciones sobre el GradScaler importa. El orden correcto es: `scaler.scale(loss).backward()`, luego `scaler.unscale_(optimizer)`, luego `clip_grad_norm_`, luego `scaler.step(optimizer)`, luego `scaler.update()`. Cualquier otro orden produce un bucle roto en silencio.

## El concepto

```mermaid
flowchart TD
  Forward[Propagación hacia delante con autocast] --> Loss[Pérdida en FP32]
  Loss --> Scale[scaler.scale loss]
  Scale --> Backward[Retropropagación con gradientes FP16]
  Backward --> Unscale[scaler.unscale optimizer]
  Unscale --> NormCheck[Calcular norma L2 global]
  NormCheck --> Detect{¿NaN o Inf?}
  Detect -- sí --> Skip[Saltar paso + registro + scaler.update reduce a la mitad]
  Detect -- no --> Clip[Recortar gradientes a max_norm]
  Clip --> StepOpt[scaler.step optimizer]
  StepOpt --> Update[scaler.update duplica o reduce a la mitad]
  Update --> NextStep[Siguiente paso]
  Skip --> NextStep
```

### Norma L2 global

La norma L2 global es la norma euclídea del vector de gradientes concatenado, no la norma por parámetro. PyTorch lo implementa como `torch.nn.utils.clip_grad_norm_(parameters, max_norm)`. La función devuelve la norma previa al recorte, de modo que la lección puede registrar tanto el valor natural como el recortado, algo necesario para el diagnóstico de «estamos recortando en cada paso».

### autocast y GradScaler

`torch.amp.autocast(device_type)` es el gestor de contexto que ejecuta selectivamente en FP16 las operaciones elegibles (la mayoría de las operaciones de tipo matmul). `torch.amp.GradScaler(device_type)` es el auxiliar que escala la pérdida antes del backward y aplica el escalado inverso a los gradientes antes del paso del optimizador. Ambos están diseñados conjuntamente; usar uno sin el otro es un error de configuración que la prueba debería capturar.

La lección usa autocast en CPU porque es lo que se ejecuta en CI; el mismo patrón se traslada literalmente a CUDA cambiando `device_type="cpu"` por `device_type="cuda"`. El GradScaler en CPU es un stub (el autocast en CPU ya opera en BF16 por defecto y no necesita escalado de pérdida), pero la lección incluye los puntos de llamada para que la conexión sea idéntica a la del bucle de GPU.

### Detección de NaN e Inf

La detección ocurre en dos lugares. Primero, la propia pérdida se comprueba con `torch.isfinite` antes del backward; una pérdida Inf o NaN no produce gradientes útiles y se omite sin llegar al optimizador. Segundo, después de `scaler.unscale_(optimizer)` la lección examina los gradientes desescalados con `has_non_finite_grad(...)` y trata cualquier Inf o NaN como una omisión. Las dos comprobaciones cubren ambos modos de fallo: el del pase hacia adelante y el del pase hacia atrás.

### Diagnóstico del factor de escalado

El factor de escalado es el estado interno del GradScaler. En cada paso la lección lee `scaler.get_scale()` y lo registra junto a la tasa de aprendizaje y la norma del gradiente. Una ejecución sana muestra el factor de escalado ascendiendo en potencias de dos hasta saturar cerca de `2^17` o `2^18`. Una ejecución que se comporta mal muestra el factor oscilando entre valores altos y bajos, señal de que los gradientes del modelo a veces están en rango y a veces no. Sin registro, el diagnóstico es invisible.

```figure
grad-clip-monitor
```

## Constrúyelo

`code/main.py` implementa:

- `clip_global_l2_norm` - un envoltorio alrededor de `torch.nn.utils.clip_grad_norm_` que devuelve tanto la norma previa al recorte como la posterior.
- `has_non_finite_grad` - un auxiliar que examina los gradientes en busca de NaN e Inf.
- `AmpTrainState` - envuelve un modelo, un optimizador `AdamW`, un GradScaler y un dispositivo de autocast. Expone un `step(inputs, targets)` que ejecuta el pipeline completo de recorte, escalado y omisión ante NaN.
- `StepLog` y `SkipLog` - registros estructurados por paso.
- Una demo que entrena un pequeño modelo `nn.Linear` durante 20 pasos, inyecta un Inf en el gradiente en el paso 5 para ejercitar la ruta de omisión e imprime el registro resultante.

Ejecútalo:

```bash
python3 code/main.py
```

El script termina con código de salida cero e imprime un registro por paso donde cada fila se etiqueta `STEP` o `SKIP`; al menos una fila es un `SKIP`.

## Patrones de producción

Cuatro patrones elevan el bucle a un paso de entrenamiento de producción.

**El contador de omisiones como alerta, no como línea de registro.** Un puñado de pasos omitidos por ejecución de entrenamiento es sano. Cientos de omisiones por época son una alerta severa: el modelo está en un régimen que FP16 no puede sostener y el bucle está fallando en silencio. La lección sigue una tasa móvil de omisiones de 1000 pasos y, en producción, avisaría por pager si la tasa superara el 5 por ciento.

**El umbral de recorte vive en la configuración.** `max_norm = 1.0` es el valor por defecto moderno para el entrenamiento de modelos de lenguaje. Haz primero un barrido sobre un modelo pequeño; umbrales mayores permiten al modelo recuperarse de lotes genuinamente difíciles; umbrales menores acotan el peor caso a costa de una curva de pérdida más ruidosa. El umbral va en la misma configuración YAML o JSON que el schedule de la lección 44.

**El registro de normas va a un CSV junto con el schedule.** Las columnas del CSV son `step, lr, grad_l2_pre_clip, grad_l2_post_clip, loss, skipped, skip_reason, scaler_scale`. Un revisor que abre el archivo ve el schedule, la historia de los gradientes, el factor de escalado y el resultado de la omisión (con su motivo) en una sola fila. Repartir las columnas entre varios archivos es una receta para análisis desalineados.

**`scaler.update()` se ejecuta en cada paso, incluso con omisión.** En un paso limpio, el scaler lee su contador de no-inf, lo incrementa y posiblemente duplica el factor. En un paso omitido, el scaler reduce a la mitad el factor y reinicia el contador. Olvidar `update()` en la ruta de omisión es el bug que produce «el factor de escalado nunca cambió».

## Úsalo

Patrones de producción:

- **El dispositivo de autocast coincide con el dispositivo del optimizador.** `torch.amp.autocast(device_type="cuda")` para el entrenamiento en GPU; `torch.amp.autocast(device_type="cpu")` para CPU. Mezclar dispositivos produce un error de tipo silencioso que se manifiesta como una curva de pérdida que parece correcta y un modelo que no aprende.
- **Comprobación de la pérdida antes del backward.** `torch.isfinite(loss).all()` es una sola reducción de tensor; el coste es despreciable y el ahorro ante una pérdida NaN es un paso de entrenamiento completo. Ejecútala siempre.
- **`set_to_none=True` en `zero_grad`.** Establece los gradientes en `None` en lugar de en cero, lo que permite al optimizador omitir el cálculo para los grupos de parámetros no afectados. La opción es una mejora de rendimiento gratuita y una ligera reducción de la superficie de errores.

## Publícalo

`outputs/skill-clip-amp.md` describiría, en un proyecto real, qué umbral de recorte y qué dispositivo de autocast usa el paso de entrenamiento, dónde vive el CSV por paso en el control de versiones y cuál es el umbral de alerta de tasa de omisiones en producción. Esta lección entrega el motor.

## Ejercicios

1. Sustituye la inyección sintética de Inf por un pico real de pérdida (multiplica el objetivo de un lote por 1e8) y verifica que se dispara la ruta de omisión.
2. Añade un modo `--bf16` que cambie el autocast a BF16 en lugar de FP16. BF16 tiene un rango de exponente más ancho que FP16 y rara vez necesita escalado de pérdida; verifica que la tasa de omisiones cae a cero en la misma demo.
3. Añade una prueba unitaria de que el envoltorio de recorte de gradientes devuelve correctamente la norma previa al recorte y la posterior cuando no ocurre ningún recorte.
4. Añade un cálculo de la tasa de omisiones en ventana móvil y un flag de CLI que haga fallar la ejecución si la tasa supera un umbral configurado durante 100 pasos consecutivos.
5. Conecta el bucle para que escriba el CSV canónico (`step, lr, grad_l2_pre_clip, grad_l2_post_clip, loss, skipped, skip_reason, scaler_scale`) y comprueba que el archivo sobrevive a un Ctrl-C haciendo flush después de cada fila.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Norma L2 global | «objetivo de recorte» | Norma euclídea del vector de gradientes concatenado sobre todos los parámetros entrenables |
| autocast | «precisión mixta» | Ejecución selectiva en FP16 (o BF16) de las operaciones elegibles dentro de un bloque `with` |
| GradScaler | «escalador de pérdida» | Auxiliar que multiplica la pérdida antes del backward y aplica el escalado inverso a los gradientes antes del paso del optimizador |
| Omisión | «paso malo» | Un paso del optimizador rechazado porque el gradiente o la pérdida no eran finitos; el scaler reduce a la mitad el factor |
| Factor de escalado | «estado del scaler» | El multiplicador actual del GradScaler; se duplica tras tramos limpios y se reduce a la mitad con cada omisión |

## Lecturas adicionales

- [Micikevicius et al., Mixed Precision Training (arXiv 1710.03740)](https://arxiv.org/abs/1710.03740) - la propuesta original de escalado de pérdida
- [Pascanu, Mikolov, Bengio, On the difficulty of training recurrent neural networks (arXiv 1211.5063)](https://arxiv.org/abs/1211.5063) - el artículo de referencia sobre recorte de gradientes
- [PyTorch torch.amp.GradScaler](https://docs.pytorch.org/docs/stable/amp.html) - la API del scaler que esta lección envuelve
- [PyTorch torch.nn.utils.clip_grad_norm_](https://docs.pytorch.org/docs/stable/generated/torch.nn.utils.clip_grad_norm_.html) - la primitiva de recorte que usa esta lección
- Phase 19 · 42 - el descargador cuyo corpus alimenta el bucle
- Phase 19 · 43 - el dataloader que consume el bucle
- Phase 19 · 44 - el schedule con el que este bucle se combina