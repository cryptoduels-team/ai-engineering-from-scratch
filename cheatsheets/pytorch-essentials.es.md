---
id: pytorch-essentials
title: PyTorch Essentials
code: PT
subtitle: Tensors, autograd, nn.Module, the training loop, DataLoader and devices, from the lessons.
hue: 60
sources: phases/03-deep-learning-core/11-intro-to-pytorch, phases/03-deep-learning-core/13-debugging-neural-networks, phases/00-setup-and-tooling/03-gpu-setup-and-cloud, phases/00-setup-and-tooling/12-debugging-and-profiling
source_hash: 37c75e06555d8bf9
---

## Tareas
type: task-table
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/00-setup-and-tooling/03-gpu-setup-and-cloud/docs/en.md

| Tarea | Código |
|---|---|
| Elegir un dispositivo | `device = torch.device("cuda" if torch.cuda.is_available() else "cpu")` |
| Hacer un tensor ahí | `x = torch.randn(3, 4, device=device)` |
| Mover modelo y batch | `model = model.to(device)` |
| Contar parámetros | `sum(p.numel() for p in model.parameters())` |
| Guardar pesos | `torch.save(model.state_dict(), "model.pt")` |
| Cargar pesos | `model.load_state_dict(torch.load("model.pt", weights_only=True))` |
| Evaluar sin grafo | `model.eval()` y luego `with torch.no_grad():` |
| Comprobar la GPU | `torch.cuda.get_device_name(0)` |

## Paso de entrenamiento
type: flow
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

1. **DataLoader**: da un batch de inputs y targets.
2. **Device**: `inputs.to(device), targets.to(device)` mueve el batch.
3. **Optimizer**: `optimizer.zero_grad()` borra gradientes viejos.
4. **Model**: `outputs = model(inputs)` corre el forward.
5. **Función de loss**: `criterion(outputs, targets)` da un escalar.
6. **Autograd**: `loss.backward()` repite la cinta en orden inverso.
7. **Optimizer**: `optimizer.step()` actualiza los parámetros.

## Pipeline de entrenamiento
type: architecture
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

```arch
node | ds | 1,1 | Dataset | __len__, __getitem__
node | dl | 2,1 | DataLoader | batch, shuffle, workers
node | model | 3,1 | nn.Module | forward(), parameters()
node | loss | 3,2 | Loss fn | logits and targets
node | tape | 2,2 | Autograd | loss.backward()
node | opt | 1,2 | Optimizer | step(), zero_grad()
edge | ds | dl | samples
edge | dl | model | batch
edge | model | loss | outputs
edge | loss | tape | backward
edge | tape | opt | grads
edge | opt | model | update
```

## Entrena y evalúa
type: annotated-code
lang: python
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

```python
criterion = nn.CrossEntropyLoss()                 # takes raw logits
optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
for epoch in range(num_epochs):
    model.train()                                 # dropout and batch norm on
    for inputs, targets in train_loader:
        inputs, targets = inputs.to(device), targets.to(device)
        optimizer.zero_grad()                     # gradients accumulate
        outputs = model(inputs)                   # forward pass
        loss = criterion(outputs, targets)
        loss.backward()                           # compute gradients
        optimizer.step()                          # update weights
model.eval()                                      # eval mode for test
with torch.no_grad():                             # no graph, less memory
    outputs = model(images)
```

## Datos y precisión mixta
type: annotated-code
lang: python
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

```python
class MNISTDataset(Dataset):
    def __len__(self):
        return len(self.labels)                   # number of samples
    def __getitem__(self, idx):
        return self.images[idx], self.labels[idx] # one sample
loader = DataLoader(dataset, batch_size=64, shuffle=True, num_workers=4)
scaler = GradScaler()                             # from torch.amp
for inputs, targets in loader:
    with autocast(device_type="cuda"):            # float16 forward
        outputs = model(inputs)
        loss = criterion(outputs, targets)
    scaler.scale(loss).backward()                 # scaled backward
    scaler.step(optimizer)
    scaler.update()
    optimizer.zero_grad()
```

## Ops de tensor
type: command-table
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md

| Comando | Qué hace |
|---|---|
| `x.view(2, 12)` | Reshape. El tensor debe ser contiguo |
| `x.reshape(6, 4)` | Reshape. Funciona siempre |
| `x.permute(2, 0, 1)` | Reordena dimensiones |
| `x.unsqueeze(0)` | Añade una dimensión, `(1, 2, 3, 4)` |
| `x.squeeze()` | Quita dimensiones de tamaño 1 |
| `x.to("cuda")` / `x.cpu()` | Mueve el tensor entre dispositivos |
| `.detach()` | Corta el tensor del grafo |
| `labels.long()` | Castea labels para la entropía cruzada |

## Módulos
type: command-table
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

| Comando | Qué hace |
|---|---|
| `nn.Linear(in, out)` | $Wx + b$, in*out + out parámetros |
| `nn.Conv2d(in_ch, out_ch, k)` | Convolución 2D |
| `nn.BatchNorm1d(features)` | Normaliza activaciones, 2 * features |
| `nn.LayerNorm(dim)` | Normalización por muestra, 2 * dim |
| `nn.Dropout(p)` | Cero aleatorio, 0 parámetros |
| `nn.ReLU()` | $\max(0, x)$ |
| `nn.Embedding(vocab, dim)` | Tabla de lookup, vocab * dim |
| `nn.Sequential(...)` | Corre módulos en orden |

## Valores por defecto y números
type: defaults
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/00-setup-and-tooling/03-gpu-setup-and-cloud/docs/en.md

| Ajuste | Defecto | Nota |
|---|---|---|
| dtype del tensor | float32 | precisión por defecto para entrenamiento |
| dtype de entrenamiento LLM | bfloat16 | rango float32, menos precisión |
| Learning rate de Adam | 1e-3 | punto de arranque por defecto |
| Learning rate de arranque de SGD | 1e-2 | o 1e-1, según la lección de debugging |
| batch_size de DataLoader | 64 | train loader de la lección |
| num_workers | 4 | procesos de carga paralelos |
| Dropout en el MLP de MNIST | 0.2 | tras cada ReLU oculto |
| Bytes fp16 por parámetro | 2 | divide la memoria GPU por 2, deja margen |

## Conceptos clave
type: concepts
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

- **Tensor**: array con un shape, un dtype y un device.
- **Regla del mismo device**: cada operación necesita todos los tensors en un dispositivo.
- **Autograd**: registra operaciones en una cinta y luego la repite en reversa.
- **Tensor leaf**: solo los leaves con `requires_grad=True` acumulan gradientes.
- **Acumulación**: los gradientes se suman por defecto. Llama a `zero_grad` cada step.
- **Registro**: los módulos y `nn.Parameter` puestos en `__init__` los encuentra `parameters()`.
- **state_dict**: nombres mapeados a tensors. Portable entre cambios de código.
- **Precisión mixta**: forward y backward float16, pesos maestros float32.

## Solución de problemas
type: troubleshooting
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `RuntimeError: expected CUDA tensor` | modelo y datos en dispositivos distintos | `.to(device)` en modelo y datos |
| `RuntimeError: modified by in-place operation` | una op in-place rompe autograd | cambia `x += 1` por `x = x + 1` |
| La loss oscila | falta `optimizer.zero_grad()` | llámalo antes de `loss.backward()` |
| La exactitud de test varía entre runs | falta `model.eval()` en el test | añade `model.eval()` y `torch.no_grad()` |
| Out of memory | el grafo no se libera | `.detach()` o `torch.no_grad()` |
| Error de dtype en la entropía cruzada | labels Float | castea con `labels.long()` |
| Gradientes mal, sin error | salida del softmax pasada a `CrossEntropyLoss` | pasa los logits crudos |
| La loss salta a NaN | Gradientes que explotan | `torch.nn.utils.clip_grad_norm_` o menor LR |

## Sondas de debug
type: task-table
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/00-setup-and-tooling/12-debugging-and-profiling/docs/en.md

| Tarea | Código |
|---|---|
| Hallar la op que hizo el NaN | `with torch.autograd.detect_anomaly():` |
| Comprobar la loss por NaN | `torch.isnan(loss)` |
| Leer la norma del gradiente | `torch.nn.utils.clip_grad_norm_(model.parameters(), float("inf"))` |
| Leer la memoria de la GPU | `torch.cuda.memory_allocated() / 1e9` |

## Consejos
type: tips
from: phases/03-deep-learning-core/13-debugging-neural-networks/docs/en.md, phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

- Corre primero el test de overfit one-batch. Si falla, el setup está roto.
- Prueba 3 learning rates, 10x apartados, antes de buscar otros bugs.
- Imprime shapes tras cada operación. El broadcasting oculta bugs de shape.
- Normaliza los inputs a media 0 y std 1.
- Una loss atascada en -log(1/num_classes) significa predicciones uniformes.
- Usa `num_workers` con datos ligados a disco. Puede duplicar la velocidad.
