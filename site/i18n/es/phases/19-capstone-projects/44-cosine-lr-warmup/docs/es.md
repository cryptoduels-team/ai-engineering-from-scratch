# LR con coseno y calentamiento lineal

> El plan de tasa de aprendizaje es la segunda decisión más importante después de la función de pérdida. AdamW con decaimiento coseno y calentamiento lineal es el valor predeterminado moderno para el entrenamiento de modelos de lenguaje, porque deja que el modelo vea un tamaño de paso efectivo pequeño durante las frágiles primeras mil actualizaciones, sube hasta un pico configurado y decae suavemente de vuelta hacia cero. Esta lección construye ese plan, grafica la curva a lo largo de los pasos de entrenamiento, registra normas de gradiente junto al plan y demuestra que este respeta los límites del calentamiento, el pico y el decaimiento.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 30-37
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar un optimizador AdamW conectado a un plan de tasa de aprendizaje coseno con calentamiento lineal.
- Calcular el valor exacto del plan en cualquier paso sin deriva de punto flotante entre ejecuciones.
- Registrar la norma L2 del gradiente en paralelo con la tasa de aprendizaje para que la salud del entrenamiento sea observable.
- Renderizar el plan como un gráfico de texto que el ojo pueda leer y un CSV que cualquier herramienta pueda consumir.

## El problema

Las primeras mil actualizaciones de entrenamiento son las más ruidosas. Los pesos del modelo siguen cerca de la inicialización. La estimación móvil del segundo momento del optimizador aún no se ha estabilizado. La norma del gradiente es grande y ruidosa. Si la tasa de aprendizaje está en su pico durante estas actualizaciones, el modelo o diverge directamente o cae en una meseta de pérdida de la que nunca escapa. Las dos correcciones bien conocidas son el recorte de gradientes, tema de la lección 45 de la Fase 19, y un plan de tasa de aprendizaje que empieza pequeño y va subiendo.

El plan coseno con calentamiento tiene tres regiones. Desde el paso cero hasta el paso `warmup_steps` la tasa de aprendizaje escala linealmente desde cero hasta el pico configurado `lr_max`. Desde el paso `warmup_steps` hasta el paso `total_steps` la tasa de aprendizaje sigue la mitad superior de una curva coseno, decayendo de `lr_max` a `lr_min`. Después de `total_steps` la tasa de aprendizaje queda fijada en `lr_min`, de modo que un entrenador mal configurado que se exceda no salga silenciosamente del plan.

El problema de construcción es que es fácil errar por uno en los planes. El error de uno aparece seis horas dentro de una ejecución de entrenamiento como una tasa de aprendizaje un 1 por ciento demasiado alta o demasiado baja justo cuando el modelo empieza a sobreajustar, algo invisible a menos que el plan se pruebe de forma exhaustiva en los límites.

## El concepto

```mermaid
flowchart TD
  Step[Paso de entrenamiento] --> Branch{estado del paso}
  Branch -- step <= warmup --> Linear[Rampa lineal de 0 a lr_max]
  Branch -- warmup < step <= total --> Cosine[Decaimiento coseno de lr_max a lr_min]
  Branch -- step > total --> Floor[Fijar en lr_min]
  Linear --> Apply[AdamW.step]
  Cosine --> Apply
  Floor --> Apply
  Apply --> GradNorm[Calcular norma L2 del gradiente]
  GradNorm --> Log[Fila de registro del paso]
  Log --> Plot[Gráfico de texto + CSV]
```

### Fórmula del calentamiento

Para `step` en `[0, warmup_steps]` con `warmup_steps > 0`, la tasa de aprendizaje es `lr_max * step / warmup_steps`. El caso degenerado `warmup_steps = 0` se trata como "sin calentamiento": el plan empieza directamente en `lr_max` en el paso cero y entra de inmediato al decaimiento coseno. Algunos arneses de pruebas pasan `warmup_steps = 0` para comprobar que el plan aún produce una curva utilizable.

### Fórmula del coseno

Para `step` en `(warmup_steps, total_steps]` la tasa de aprendizaje es `lr_min + 0.5 * (lr_max - lr_min) * (1 + cos(pi * progress))`, donde `progress = (step - warmup_steps) / max(1, total_steps - warmup_steps)`. En `step = warmup_steps` el coseno evalúa a `cos(0) = 1`, lo que da `lr_max`, coincidiendo exactamente con el punto final del calentamiento. En `step = total_steps` el coseno evalúa a `cos(pi) = -1`, lo que da `lr_min`, coincidiendo exactamente con el punto final del decaimiento.

La continuidad en ambos extremos no es un accidente. Es la razón por la que el plan se implementa como una sola función sobre `step`, y no como tres funciones distintas pegadas entre sí. Un plan pegado pierde un límite la primera vez que se cambia `lr_max`.

### Suelo tras los pasos totales

Para `step > total_steps` la tasa de aprendizaje permanece en `lr_min`. El contrato es explícito: el plan no falla con un error y no extrapola; se fija en el suelo y deja que el entrenador registre una advertencia. Los entrenadores que necesiten extender el entrenamiento cambian el `total_steps` del plan, no el bucle.

### Registro de la norma del gradiente junto a la tasa

El plan es la mitad de la salud del entrenamiento. La norma del gradiente es la otra mitad. El bucle de entrenamiento registra ambas por paso. Una ejecución de entrenamiento divergente muestra el pico de la norma del gradiente antes de que lo muestre la pérdida; un calentamiento bien afinado mantiene la norma subiendo linealmente con la tasa; un pico demasiado agresivo se manifiesta como una norma que permanece alta después del calentamiento. El conjunto de datos en disco es `step, lr, grad_l2_norm, loss`. El CSV es el único registro duradero.

```figure
cap-cosine-warmup
```

## Constrúyelo

`code/main.py` implementa:

- `CosineWithWarmup` - una función sin estado `lr(step) -> float` sobre el plan configurado.
- `TrainState` - envuelve un modelo, un optimizador `AdamW` y el plan en una única función de paso.
- `TrainState.step` - ejecuta un pase hacia adelante, un pase hacia atrás, registra la norma L2 del gradiente y aplica `lr(step)` al optimizador.
- `plot_schedule_ascii` - renderiza el plan como un gráfico de texto que el ojo pueda leer.
- `write_schedule_csv` - emite una fila por paso con la tasa de aprendizaje.

Una demo al final del archivo construye un pequeño modelo `nn.Linear`, entrena durante 20 pasos sobre un lote de entrada fijo e imprime la tasa de aprendizaje, la norma del gradiente y la pérdida de cada paso. El plan también se renderiza como gráfico de texto para la comprobación visual.

Ejecútalo:

```bash
python3 code/main.py
```

El script termina con código cero e imprime un registro de entrenamiento por paso más el gráfico del plan.

## Patrones de producción

Cuatro patrones elevan el plan a un artefacto de producción.

**El plan vive en una configuración, no en el código.** El entrenador lee `warmup_steps`, `total_steps`, `lr_max`, `lr_min` de una configuración YAML o JSON confirmada en git. El plan es reproducible porque la configuración está direccionada por contenido; el plan es auditable porque la configuración forma parte del diff del PR.

**El contador de pasos es monótono y está desacoplado de las épocas.** Algunos frameworks confunden paso y época cuando el conjunto de datos está fragmentado o el dataloader se reinicia. El plan lee `global_step` del checkpoint del entrenador, no de un contador local. Una ejecución reanudada continúa en la posición correcta del plan porque el contador de pasos es el eje duradero.

**Gráfico del plan en el directorio de ejecución.** Cada ejecución de entrenamiento escribe `outputs/lr_schedule.png` (o, en esta lección, un gráfico de texto) en su directorio de ejecución. Un revisor que hojea el directorio puede hacer una comprobación visual del plan sin volver a ejecutar nada. Esto captura la clase de errores de plan mal configurado en el momento del PR.

**El esquema de las filas del registro es fijo.** `step, lr, grad_l2_norm, loss` en ese orden. Un notebook o dashboard aguas abajo lee el esquema; renombrar una columna sin incrementar una versión invalida todos los dashboards existentes.

## Úsalo

Patrones de producción:

- **Haz un barrido del pico antes de barrer nada más.** `lr_max` es el ajuste más sensible. Haz primero el barrido en un modelo pequeño; el `lr_max` óptimo escala débilmente con el tamaño del modelo, de modo que el barrido en el modelo pequeño es un prior fuerte.
- **El calentamiento es una fracción de los pasos totales, no un recuento absoluto.** Una ejecución de 200 millones de pasos con 2.000 pasos de calentamiento arranca en el pico casi de inmediato; una ejecución de 20.000 pasos con el mismo número se calienta durante el 10 por ciento. Configura el calentamiento como una fracción (típico: 1-3 por ciento) para que el plan escale con la duración del entrenamiento.
- **`lr_min` es distinto de cero a propósito.** Un suelo que es el 10 por ciento de `lr_max` mantiene al optimizador aprendiendo durante la cola larga. Un plan `lr_min = 0` produce una curva de entrenamiento que luce muy bien en un gráfico y un modelo que en realidad no ha terminado de entrenar.

## Publícalo

`outputs/skill-cosine-warmup.md` describiría, en un proyecto real, qué configuración contiene el plan, a partir de qué paso del entrenador se lee el contador global y qué barrido de `lr_max` produjo el valor desplegado. Esta lección entrega el motor.

## Ejercicios

1. Añade una variante de raíz cuadrada inversa del plan y compárala en una ejecución de entrenamiento de juguete de 200 pasos. ¿Qué curva produce la pérdida final más baja?
2. Añade una bandera `--restart` que añada un segundo calentamiento en `total_steps / 2`. Defiende si los reinicios cálidos mejoran o perjudican en la ejecución de juguete.
3. Añade una prueba unitaria de que el plan es continuo: con `warmup_steps > 0`, para cada paso en `[0, total_steps]`, la diferencia `|lr(step+1) - lr(step)|` está acotada por el mayor entre la pendiente del calentamiento `lr_max / warmup_steps` y la pendiente del coseno más pronunciada `pi * (lr_max - lr_min) / (2 * (total_steps - warmup_steps))`. Un segmento corto de coseno puede ser más pronunciado que la rampa del calentamiento, de modo que la pendiente del calentamiento por sí sola no es una cota segura.
4. Conecta el plan a un `torch.optim.lr_scheduler.LambdaLR` para que se componga con el código del framework. La lección usa una función de paso simple; ¿qué cambia con el envoltorio?
5. Añade una bandera `--plot-png` que escriba un gráfico real vía `matplotlib`. Defiende si el gráfico de texto de la lección o el PNG es el mejor predeterminado para las ejecuciones de CI.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| Calentamiento | "Arranque lento" | Rampa lineal desde cero hasta `lr_max` durante las primeras `warmup_steps` actualizaciones |
| Decaimiento coseno | "Caída suave" | Curva coseno de mitad superior desde `lr_max` hasta `lr_min` durante los pasos restantes |
| Suelo | "Después del entrenamiento" | El valor fijo `lr_min` en el que el plan se queda fijado tras `total_steps` |
| Norma del gradiente | "L2 de los gradientes" | La norma euclidiana del vector de gradientes concatenado, registrada en cada paso |
| Paso global | "Eje del plan" | Un contador de pasos monótono que sobrevive a los reinicios y dirige el plan |

## Lecturas adicionales

- [Loshchilov y Hutter, SGDR: Stochastic Gradient Descent with Warm Restarts (arXiv 1608.03983)](https://arxiv.org/abs/1608.03983) - el artículo de referencia del plan coseno
- [Loshchilov y Hutter, Decoupled Weight Decay Regularization (arXiv 1711.05101)](https://arxiv.org/abs/1711.05101) - el artículo de referencia de AdamW
- [PyTorch torch.optim.lr_scheduler](https://docs.pytorch.org/docs/stable/optim.html#how-to-adjust-learning-rate) - cómo las funciones de paso se componen con los planificadores del framework
- Fase 19 · 42 - el descargador cuyo corpus consume este plan
- Fase 19 · 43 - el dataloader con el que este plan coevoluciona
- Fase 19 · 45 - recorte de gradientes y AMP, la siguiente capa en el bucle