# Depuración y perfilado

> Los peores errores de IA no se bloquean. Entrenan en silencio con datos basura y muestran una curva de loss preciosa.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lección 1 (Entorno de desarrollo), familiaridad básica con PyTorch
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Usar `breakpoint()` y `debug_print` condicionales para inspeccionar las formas de los tensores, los tipos de datos y los valores NaN a mitad del entrenamiento
- Perfilar bucles de entrenamiento con `cProfile`, `line_profiler` y `tracemalloc` para encontrar cuellos de botella
- Detectar errores comunes de IA: incompatibilidades de formas, loss NaN, fuga de datos y tensores en el dispositivo equivocado
- Configurar TensorBoard para visualizar curvas de loss, histogramas de pesos y distribuciones de gradientes

## El problema

El código de IA falla de manera distinta al código normal. Una aplicación web se bloquea con un stack trace. Un bucle de entrenamiento mal configurado se ejecuta durante 8 horas, quema 200 $ de tiempo de GPU y produce un modelo que predice la media de cada entrada. El código nunca lanzó un error. El bug era un tensor en el dispositivo equivocado, un `.detach()` olvidado o etiquetas que se filtraban en las características.

Necesitas herramientas de depuración que detecten estos fallos silenciosos antes de que desperdicien tu tiempo y tu cómputo.

## El concepto

La depuración de IA opera en tres niveles:

```mermaid
graph TD
    L3["3. Dinámica de entrenamiento<br/>Curvas de pérdida, normas de gradiente, activaciones"] --> L2
    L2["2. Operaciones de tensores<br/>Formas, tipos de datos, dispositivos, valores NaN/Inf"] --> L1
    L1["1. Python estándar<br/>Breakpoints, logging, perfilado, memoria"]
```

La mayoría salta directamente al nivel 3 (quedarse mirando TensorBoard). Pero el 80% de los errores de IA viven en los niveles 1 y 2.

```figure
s0-flame-hot
```

## Constrúyelo

### Parte 1: Depuración con print (Sí, funciona)

La depuración con print se suele descartar. No debería. Para código con tensores, un print bien dirigido supera a ir paso a paso con un depurador, porque necesitas ver las formas, los tipos de datos y los rangos de valores todo a la vez.

```python
def debug_print(name, tensor):
    print(f"{name}: shape={tensor.shape}, dtype={tensor.dtype}, "
          f"device={tensor.device}, "
          f"min={tensor.min().item():.4f}, max={tensor.max().item():.4f}, "
          f"mean={tensor.mean().item():.4f}, "
          f"has_nan={tensor.isnan().any().item()}")
```

Llama a esto después de cada operación sospechosa. Cuando encuentres el bug, quita los prints. Así de simple.

### Parte 2: Depurador de Python (pdb y breakpoint)

El depurador integrado está infravalorado para el trabajo con IA. Coloca `breakpoint()` en tu bucle de entrenamiento e inspecciona los tensores de forma interactiva.

```python
def training_step(model, batch, criterion, optimizer):
    inputs, labels = batch
    outputs = model(inputs)
    loss = criterion(outputs, labels)

    if loss.item() > 100 or torch.isnan(loss):
        breakpoint()

    loss.backward()
    optimizer.step()
```

Cuando el depurador te deje dentro, estos comandos son útiles:

- `p outputs.shape` para comprobar las formas
- `p loss.item()` para ver el valor del loss
- `p torch.isnan(outputs).sum()` para contar los NaN
- `p model.fc1.weight.grad` para comprobar los gradientes
- `c` para continuar, `q` para salir

Esto es depuración condicional. Solo te detienes cuando algo parece incorrecto. En una ejecución de entrenamiento de 10.000 pasos, eso importa.

### Parte 3: Logging en Python

Sustituye los prints por logging cuando la depuración va más allá de una comprobación rápida.

```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler("training.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

logger.info("Starting training: lr=%.4f, batch_size=%d", lr, batch_size)
logger.warning("Loss spike detected: %.4f at step %d", loss.item(), step)
logger.error("NaN loss at step %d, stopping", step)
```

El logging te da marcas de tiempo, niveles de severidad y salida a archivo. Cuando una ejecución de entrenamiento falla a las 3 de la madrugada, quieres un archivo de log, no una salida de terminal que se desplazó fuera de la pantalla.

### Parte 4: Medición de tiempos de secciones de código

Saber a dónde va el tiempo es el primer paso hacia la optimización.

```python
import time

class Timer:
    def __init__(self, name=""):
        self.name = name

    def __enter__(self):
        self.start = time.perf_counter()
        return self

    def __exit__(self, *args):
        elapsed = time.perf_counter() - self.start
        print(f"[{self.name}] {elapsed:.4f}s")

with Timer("data loading"):
    batch = next(dataloader_iter)

with Timer("forward pass"):
    outputs = model(batch)

with Timer("backward pass"):
    loss.backward()
```

Hallazgo habitual: la carga de datos toma el 60% del tiempo de entrenamiento. La solución es `num_workers > 0` en tu DataLoader, no una GPU más rápida.

### Parte 5: cProfile y line_profiler

Cuando necesitas más que temporizadores manuales:

```bash
python -m cProfile -s cumtime train.py
```

Esto muestra cada llamada a función ordenada por tiempo acumulado. Para el perfilado línea a línea:

```bash
pip install line_profiler
```

```python
@profile
def train_step(model, data, target):
    output = model(data)
    loss = F.cross_entropy(output, target)
    loss.backward()
    return loss

# Ejecuta con: kernprof -l -v train.py
```

### Parte 6: Perfilado de memoria

#### Memoria de CPU con tracemalloc

```python
import tracemalloc

tracemalloc.start()

# escribe aquí tu código
model = build_model()
data = load_dataset()

snapshot = tracemalloc.take_snapshot()
top_stats = snapshot.statistics("lineno")
for stat in top_stats[:10]:
    print(stat)
```

#### Memoria de CPU con memory_profiler

```bash
pip install memory_profiler
```

```python
from memory_profiler import profile

@profile
def load_data():
    raw = read_csv("data.csv")       # observa aquí el aumento del uso de memoria
    processed = preprocess(raw)       # y aquí
    return processed
```

Ejecuta con `python -m memory_profiler your_script.py` para ver el uso de memoria línea a línea.

#### Memoria de GPU con PyTorch

```python
import torch

if torch.cuda.is_available():
    print(torch.cuda.memory_summary())

    print(f"Allocated: {torch.cuda.memory_allocated() / 1e9:.2f} GB")
    print(f"Cached: {torch.cuda.memory_reserved() / 1e9:.2f} GB")
```

Cuando te encuentres con un OOM (Out of Memory):

1. Reduce el tamaño de batch (lo primero que se debe probar, siempre)
2. Usa `torch.cuda.empty_cache()` para liberar la memoria en caché
3. Usa `del tensor` seguido de `torch.cuda.empty_cache()` para los tensores intermedios grandes
4. Usa precisión mixta (`torch.cuda.amp`) para reducir a la mitad el uso de memoria
5. Usa gradient checkpointing para modelos muy profundos

### Parte 7: Errores comunes de IA y cómo detectarlos

#### Incompatibilidad de formas

El error más frecuente. Un tensor tiene la forma `[batch, features]` cuando el modelo espera `[batch, channels, height, width]`.

```python
def check_shapes(model, sample_input):
    print(f"Input: {sample_input.shape}")
    hooks = []

    def make_hook(name):
        def hook(module, inp, out):
            in_shape = inp[0].shape if isinstance(inp, tuple) else inp.shape
            out_shape = out.shape if hasattr(out, "shape") else type(out)
            print(f"  {name}: {in_shape} -> {out_shape}")
        return hook

    for name, module in model.named_modules():
        hooks.append(module.register_forward_hook(make_hook(name)))

    with torch.no_grad():
        model(sample_input)

    for h in hooks:
        h.remove()
```

Ejecuta esto una vez con un batch de ejemplo. Mapea cada transformación de forma en tu modelo.

#### Loss NaN

Un loss NaN significa que algo explotó. Causas comunes:

- Learning rate demasiado alto
- División por cero en un loss personalizado
- Logaritmo de cero o de un número negativo
- Gradientes explosivos en RNNs

```python
def detect_nan(model, loss, step):
    if torch.isnan(loss):
        print(f"NaN loss at step {step}")
        for name, param in model.named_parameters():
            if param.grad is not None:
                if torch.isnan(param.grad).any():
                    print(f"  NaN gradient in {name}")
                if torch.isinf(param.grad).any():
                    print(f"  Inf gradient in {name}")
        return True
    return False
```

#### Fuga de datos

Tu modelo obtiene un 99% de accuracy en el conjunto de prueba. Suena genial. Es un error.

```python
def check_data_leakage(train_set, test_set, id_column="id"):
    train_ids = set(train_set[id_column].tolist())
    test_ids = set(test_set[id_column].tolist())
    overlap = train_ids & test_ids
    if overlap:
        print(f"DATA LEAKAGE: {len(overlap)} samples in both train and test")
        return True
    return False
```

Comprueba también la fuga temporal: usar datos del futuro para predecir el pasado. Ordena por marca de tiempo antes de dividir.

#### Dispositivo equivocado

Los tensores en dispositivos distintos (CPU vs GPU) provocan errores en tiempo de ejecución. Pero a veces un tensor se queda silenciosamente en la CPU mientras todo lo demás está en la GPU, y el entrenamiento simplemente se ejecuta lentamente.

```python
def check_devices(model, *tensors):
    model_device = next(model.parameters()).device
    print(f"Model device: {model_device}")
    for i, t in enumerate(tensors):
        if t.device != model_device:
            print(f"  WARNING: tensor {i} on {t.device}, model on {model_device}")
```

### Parte 8: Fundamentos de TensorBoard

TensorBoard te muestra qué está pasando dentro del entrenamiento a lo largo del tiempo.

```bash
pip install tensorboard
```

```python
from torch.utils.tensorboard import SummaryWriter

writer = SummaryWriter("runs/experiment_1")

for step in range(num_steps):
    loss = train_step(model, batch)

    writer.add_scalar("loss/train", loss.item(), step)
    writer.add_scalar("lr", optimizer.param_groups[0]["lr"], step)

    if step % 100 == 0:
        for name, param in model.named_parameters():
            writer.add_histogram(f"weights/{name}", param, step)
            if param.grad is not None:
                writer.add_histogram(f"grads/{name}", param.grad, step)

writer.close()
```

Lánzalo:

```bash
tensorboard --logdir=runs
```

Qué buscar:

- **El loss no disminuye**: learning rate demasiado bajo, o un problema de la arquitectura del modelo
- **El loss oscila de forma errática**: learning rate demasiado alto
- **El loss se convierte en NaN**: inestabilidad numérica (ver la sección de NaN más arriba)
- **El loss de entrenamiento disminuye y el de validación aumenta**: sobreajuste
- **Los histogramas de pesos colapsan hacia cero**: desvanecimiento de gradientes
- **Los histogramas de gradientes explotan**: necesitas recorte de gradientes

### Parte 9: Depurador de VS Code

Para la depuración interactiva, configura VS Code con un `launch.json`:

```json
{
    "version": "0.2.0",
    "configurations": [
        {
            "name": "Debug Training",
            "type": "debugpy",
            "request": "launch",
            "program": "${file}",
            "console": "integratedTerminal",
            "justMyCode": false
        }
    ]
}
```

Coloca breakpoints haciendo clic en el margen. Usa el panel de Variables para inspeccionar las propiedades de los tensores. La Debug Console te permite ejecutar expresiones arbitrarias de Python en mitad de la ejecución.

Útil para recorrer paso a paso los pipelines de preprocesamiento de datos, donde quieres ver cada transformación.

## Úsalo

Aquí está el flujo de trabajo de depuración que detecta la mayoría de los errores de IA:

1. **Antes de entrenar**: Ejecuta `check_shapes` con un batch de ejemplo. Verifica que las dimensiones de entrada y salida coincidan con lo esperado.
2. **Primeros 10 pasos**: Usa `debug_print` sobre el loss, las salidas y los gradientes. Confirma que nada es NaN y que los valores están en rangos razonables.
3. **Durante el entrenamiento**: Registra el loss, el learning rate y las normas de los gradientes. Usa TensorBoard para visualizar.
4. **Cuando algo se rompa**: Coloca `breakpoint()` en el punto del fallo. Inspecciona los tensores de forma interactiva.
5. **Para el rendimiento**: Cronometra la carga de datos vs el pase forward vs el pase backward. Perfila la memoria si estás cerca de un OOM.

## Ponlo en producción

Ejecuta el script del kit de herramientas de depuración:

```bash
python phases/00-setup-and-tooling/12-debugging-and-profiling/code/debug_tools.py
```

Consulta `outputs/prompt-debug-ai-code.md` para ver un prompt que ayuda a diagnosticar errores específicos de IA.

## Ejercicios

1. Ejecuta `debug_tools.py` y lee la salida de cada sección. Modifica el modelo dummy para introducir un NaN (pista: divide por cero en el pase forward) y observa cómo el detector lo captura.
2. Perfila un bucle de entrenamiento con `cProfile` e identifica la función más lenta.
3. Usa `tracemalloc` para encontrar qué línea de tu pipeline de carga de datos asigna más memoria.
4. Configura TensorBoard para una ejecución de entrenamiento sencilla e identifica si el modelo está sobreajustando.
5. Usa `breakpoint()` dentro de un bucle de entrenamiento. Practica inspeccionando las formas de los tensores, los dispositivos y los valores de los gradientes desde el prompt del depurador.

### Pistas

**Ejercicio 1.** Ejecuta `python3 phases/00-setup-and-tooling/12-debugging-and-profiling/code/debug_tools.py` y lee la salida de cada función de demostración. Luego cambia el modelo de `demo_nan_detection` para que su salida divida por cero, y ejecuta de nuevo; `detect_nan` debe imprimir una advertencia de NaN con el número de paso.

**Ejercicio 2.** Ejecuta el bucle bajo `python -m cProfile -s cumtime your_script.py`, o envuélvelo en `cProfile.Profile()`. Lee las primeras filas de la columna `cumtime`; la función con el mayor tiempo que sea código propio es la más lenta.

**Ejercicio 3.** Llama a `tracemalloc.start()` antes del código de carga de datos y a `tracemalloc.take_snapshot()` después, como en `demo_memory_tracking`. Imprime `snapshot.statistics("lineno")[:5]`; la primera línea muestra el archivo y el número de línea con la mayor asignación.

**Ejercicio 4.** Registra el loss de entrenamiento y el de validación en un `SummaryWriter` en cada época, y luego ejecuta `tensorboard --logdir=runs`. Si el loss de entrenamiento sigue bajando mientras el de validación sube, el modelo está sobreajustando.

**Ejercicio 5.** Pon `breakpoint()` dentro del bucle después de `loss.backward()` y ejecuta el script. En el prompt de `(Pdb)`, imprime `x.shape`, `x.device` y `next(model.parameters()).grad`, y luego escribe `c` para continuar con el paso siguiente.