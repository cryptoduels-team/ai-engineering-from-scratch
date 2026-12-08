---
id: jax-vs-pytorch
title: JAX against PyTorch
code: JP
subtitle: Eager tape autograd against traced, compiled pure functions. The same MNIST MLP in both, with APIs and gotchas.
hue: 280
sources: phases/03-deep-learning-core/10-mini-framework, phases/03-deep-learning-core/11-intro-to-pytorch, phases/03-deep-learning-core/12-intro-to-jax
source_hash: 74354f7a9889b59d
---

## Lado a lado
type: comparison
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

| Factor | PyTorch | JAX |
|---|---|---|
| Autodiff | Autograd basado en tape | Functional transforms |
| Ejecución | Eager (kernels C++) | Traced + compilado con JIT |
| Modelo | `nn.Module` | Función pura: `f(params, x) -> y` |
| Soporte TPU | Mantenimiento de la comunidad (torch_xla) | First-class |
| Soporte GPU | El mejor (CUDA nativo) | Bueno (CUDA vía XLA) |
| Depuración | Fácil (eager, línea por línea) | Difícil (tracing + compilación) |
| Velocidad (MLP MNIST) | ~0.5s/epoch | ~0.3s/epoch |
| Multi-device | `FSDP` | `jax.pmap(f)` |

## Misma tarea, dos APIs
type: comparison
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

| Tarea | PyTorch | JAX |
|---|---|---|
| Obtén gradientes | `loss.backward()` | `jax.grad(loss_fn)(params, x, y)` |
| Limpia gradientes | `optimizer.zero_grad()` | No hace falta. Los grads son valores de retorno |
| Actualiza params | `optimizer.step()` | `optax.apply_updates(params, updates)` |
| Adam | `torch.optim.Adam(model.parameters(), lr=1e-3)` | `optax.adam(learning_rate=1e-3)` |
| Batch sobre ejemplos | `for x in batch:` | `jax.vmap(f)` |
| Sostén params | `model.parameters()` | Pytree inmutable de arrays |
| Siembra aleatoriedad | `torch.manual_seed` | `jax.random.PRNGKey(42)` |
| Guarda pesos | `torch.save(model.state_dict(), "model.pt")` | `checkpointer.save('/tmp/model', params)` |

## Dos modelos de ejecución
type: architecture
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

```arch
node | call | 1,1 | model(x) | runs now, eager | process
node | tape | 2,1 | Tape | records each op | store
node | bwd | 3,1 | loss.backward() | replays tape in reverse
node | step | 4,1 | optimizer.step() | mutates params
node | fn | 1,2 | Pure function | f(params, x) -> y
node | grad | 2,2 | jax.grad | returns a grad function
node | jit | 3,2 | jax.jit | traces on first call
node | xla | 4,2 | XLA | fused machine code | gpu
edge | call | tape | ops
edge | tape | bwd |
edge | bwd | step | .grad
edge | fn | grad |
edge | grad | jit |
edge | jit | xla | trace
```

## Un paso de entrenamiento JAX
type: flow
from: phases/03-deep-learning-core/12-intro-to-jax/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/code/jax_intro.py

1. **init_params**: `random.split(key, 3)` da tres keys. El scale de He es `jnp.sqrt(2.0 / 784)`.
2. **optimizer.init**: `opt_state = optimizer.init(params)` sostiene el estado de Adam.
3. **jax.value_and_grad**: devuelve el loss y los grads en una pasada.
4. **optimizer.update**: convierte los grads en updates y un nuevo `opt_state`.
5. **optax.apply_updates**: devuelve params nuevos. Nada se muta.
6. **Primera llamada**: JAX tracea `train_step` y lo compila a XLA. El primer epoch es lento.
7. **Llamadas posteriores**: saltan Python. Los epochs 2-10 son rápidos. 10 epochs dan ~97% de test accuracy.

## PyTorch: loop del MLP MNIST
type: annotated-code
lang: python
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/11-intro-to-pytorch/code/pytorch_intro.py

```python
model = MNISTModel().to(device)                  # 784, 256, 128, 10
criterion = nn.CrossEntropyLoss()                # takes raw logits
optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
for epoch in range(10):
    model.train()                                # dropout on
    for images, labels in train_loader:
        images, labels = images.to(device), labels.to(device)
        optimizer.zero_grad()                    # grads accumulate
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()                          # replays the tape
        optimizer.step()
torch.save(model.state_dict(), "mnist_mlp.pt")   # ~97.8% test accuracy
```

## JAX: loop del MLP MNIST
type: annotated-code
lang: python
from: phases/03-deep-learning-core/12-intro-to-jax/code/jax_intro.py, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

```python
optimizer = optax.adam(learning_rate=1e-3)
@jax.jit                                           # compile to XLA
def train_step(params, opt_state, x, y):
    loss, grads = jax.value_and_grad(loss_fn)(params, x, y)
    updates, opt_state = optimizer.update(grads, opt_state, params)
    params = optax.apply_updates(params, updates)
    return params, opt_state, loss                 # new state out
key = random.PRNGKey(0)
params = init_params(key)                          # nested dict pytree
opt_state = optimizer.init(params)
for epoch in range(n_epochs):
    key, subkey = random.split(key)                # new key each epoch
    perm = random.permutation(subkey, len(X_train))
    params, opt_state, loss = train_step(params, opt_state, xb, yb)  # batch_size 128
```

## Transforms de JAX
type: task-table
span: 2
from: phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

| Tarea | Código |
|---|---|
| Diferencia una función | `jax.grad(f)` |
| Segunda derivada | `jax.grad(jax.grad(f))` |
| Batea una función de un ejemplo | `jax.vmap(predict, in_axes=(None, 0))` |
| Gradientes por ejemplo | `jax.vmap(jax.grad(loss_fn), in_axes=(None, 0, 0))` |
| Parte el batch entre devices | `jax.pmap(train_step, axis_name='devices')` |
| Actualiza cada hoja | `jax.tree.map(lambda p, g: p - lr * g, params, grads)` |
| Fija un elemento | `a = a.at[0].set(5)` |
| Clip, luego Adam | `optax.chain(optax.clip_by_global_norm(1.0), optax.adam(1e-3))` |

## Instala y corre
type: command-table
from: phases/03-deep-learning-core/12-intro-to-jax/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/code/jax_intro.py, phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

| Comando | Qué hace |
|---|---|
| `pip install jax jaxlib optax flax` | Instala JAX, Optax y Flax |
| `pip install jax[cuda12]` | Instala JAX con soporte GPU |
| `pip install jax[tpu] -f <url>` | Instala JAX para TPU en Google Cloud |
| `XLA_PYTHON_CLIENT_PREALLOCATE=false` | Detiene la preasignación del 75% de memoria GPU |
| `jax.debug.print()` | Imprime dentro de una función jit-eada |
| `fast_fn(x).block_until_ready()` | Espera el resultado antes de parar un timer |
| `torch.load("model.pt", weights_only=True)` | Carga un state dict guardado |

## Gotchas
type: troubleshooting
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `Expected all tensors to be on the same device` | Modelo y batch en devices distintos | Mueve ambos con `.to(device)` |
| Gradientes incorrectos y sin error | Output de softmax hacia `CrossEntropyLoss` | Pasa logits crudos |
| El primer paso es lento | El JIT compila en la primera llamada | Calienta antes de hacer benchmark |
| `if x > 0` falla dentro de JIT | El control flow depende de un valor traced | Usa `jax.lax.cond` |
| Un loop de Python dentro de JIT es lento | Loop sobre arrays JAX | Usa `jax.lax.scan` o `jax.lax.fori_loop` |
| `a[0] = 5` falla | Los arrays JAX son inmutables | Escribe `a = a.at[0].set(5)` |

## Usa X cuando
type: tips
from: phases/03-deep-learning-core/12-intro-to-jax/docs/en.md, phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

- Usa PyTorch a menos que tengas una razón específica para usar JAX.
- Usa PyTorch para depurar línea por línea. `print()`, `pdb` y `breakpoint()` funcionan.
- Usa PyTorch para prototipar rápido y por el ecosistema HuggingFace.
- Usa JAX cuando tengas acceso a TPU.
- Usa JAX para gradientes por ejemplo.
- Usa JAX para entrenamiento multi-device a escala masiva.

## Preguntas
type: qa
from: phases/03-deep-learning-core/10-mini-framework/docs/en.md, phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

- **¿Por qué JAX necesita funciones puras?** La compilación JIT las requiere. Mismos inputs dan mismos outputs.
- **¿Por qué no hay `zero_grad` en JAX?** `jax.grad` devuelve grads como valores. Los tensors no almacenan grafo.
- **¿Por qué guardar `state_dict()` y no el modelo?** El objeto modelo usa pickle. El pickle se rompe al refactorizar.
- **¿Por qué `torch.no_grad()` en eval?** Deshabilita autograd. El uso de memoria baja.
- **¿Qué mapea desde el mini framework?** `Sequential`, `Adam`, `zero_grad`, `backward`, `step`, `train`, `eval`.