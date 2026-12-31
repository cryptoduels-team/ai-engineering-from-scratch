---
id: jax-vs-pytorch
title: JAX against PyTorch
code: JP
subtitle: Compara el cálculo inmediato de PyTorch con el trazado y la compilación de JAX mediante un mismo MLP para MNIST.
hue: 280
sources: phases/03-deep-learning-core/10-mini-framework, phases/03-deep-learning-core/11-intro-to-pytorch, phases/03-deep-learning-core/12-intro-to-jax
source_hash: 74354f7a9889b59d
---

## Preguntas
type: qa
from: phases/03-deep-learning-core/10-mini-framework/docs/en.md, phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

- **¿Por qué usar funciones puras en JAX?** La compilación JIT presupone que las mismas entradas producen las mismas salidas.
- **¿Por qué JAX no necesita `zero_grad`?** `jax.grad` devuelve valores sin acumular gradientes en los tensores.
- **¿Por qué guardar `state_dict()`?** Guardar todo el modelo con pickle puede impedir su carga si cambia la definición de la clase.
- **¿Por qué `torch.no_grad()` en evaluación?** Deshabilita autograd. El uso de memoria baja.
- **¿Qué operaciones reconoce quien ya creó el framework básico?** `Sequential`, `Adam`, `zero_grad`, `backward`, `step`, `train`, `eval`.

## Comparación de PyTorch y JAX
type: comparison
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

| Factor | PyTorch | JAX |
|---|---|---|
| Diferenciación automática | Autograd registra operaciones | Transformaciones funcionales |
| Ejecución | Inmediata (kernels de C++) | Trazado y compilación JIT |
| Modelo | `nn.Module` | Función pura: `f(params, x) -> y` |
| TPU | Mantenimiento comunitario (torch_xla) | Soporte nativo |
| GPU | CUDA nativo | CUDA mediante XLA |
| Depuración | Directa, línea por línea | Más difícil por el trazado y la compilación |
| Tiempo por época (MLP en MNIST) | ~0.5 s | ~0.3 s |
| Varios dispositivos | `FSDP` | `jax.pmap(f)` |

## Misma tarea, dos API
type: comparison
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

| Tarea | PyTorch | JAX |
|---|---|---|
| Obtén gradientes | `loss.backward()` | `jax.grad(loss_fn)(params, x, y)` |
| Limpia gradientes | `optimizer.zero_grad()` | No hace falta: devuelve los gradientes |
| Actualiza parámetros | `optimizer.step()` | `optax.apply_updates(params, updates)` |
| Adam | `torch.optim.Adam(model.parameters(), lr=1e-3)` | `optax.adam(learning_rate=1e-3)` |
| Procesa un lote de ejemplos | `for x in batch:` | `jax.vmap(f)` |
| Almacena parámetros | `model.parameters()` | Árbol inmutable de arreglos (pytree) |
| Fija una semilla | `torch.manual_seed` | `jax.random.PRNGKey(42)` |
| Guarda pesos | `torch.save(model.state_dict(), "model.pt")` | `checkpointer.save('/tmp/model', params)` |

## Dos modelos de ejecución
type: architecture
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

```arch
node | call | 1,1 | model(x) | ejecución inmediata | process
node | tape | 2,1 | Registro | guarda las operaciones | store
node | bwd | 3,1 | loss.backward() | recorre el registro al revés
node | step | 4,1 | optimizer.step() | actualiza los parámetros
node | fn | 1,2 | Función pura | f(params, x) -> y
node | grad | 2,2 | jax.grad | crea la función gradiente
node | jit | 3,2 | jax.jit | traza la primera llamada
node | xla | 4,2 | XLA | código máquina fusionado | gpu
edge | call | tape | operaciones
edge | tape | bwd |
edge | bwd | step | .grad
edge | fn | grad |
edge | grad | jit |
edge | jit | xla | traza
```

## Un paso de entrenamiento JAX
type: flow
from: phases/03-deep-learning-core/12-intro-to-jax/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/code/jax_intro.py

1. **init_params**: `random.split(key, 3)` genera tres claves. La escala de He es `jnp.sqrt(2.0 / 784)`.
2. **optimizer.init**: `opt_state = optimizer.init(params)` guarda el estado de Adam.
3. **jax.value_and_grad**: devuelve la pérdida y los gradientes en una pasada.
4. **optimizer.update**: calcula los cambios a partir de los gradientes y devuelve un nuevo `opt_state`.
5. **optax.apply_updates**: devuelve nuevos parámetros sin modificar los originales.
6. **Primera llamada**: JAX traza `train_step` y lo compila con XLA. La primera época tarda más.
7. **Después**: el código compilado acelera las épocas 2-10. Tras 10 épocas se alcanza ~97% de exactitud en la prueba.

## PyTorch: bucle del MLP para MNIST
type: annotated-code
lang: python
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/11-intro-to-pytorch/code/pytorch_intro.py

```python
model = MNISTModel().to(device)                  # 784, 256, 128, 10
criterion = nn.CrossEntropyLoss()                # recibe logits sin normalizar
optimizer = torch.optim.Adam(model.parameters(), lr=1e-3)
for epoch in range(10):
    model.train()                                # dropout activo
    for images, labels in train_loader:
        images, labels = images.to(device), labels.to(device)
        optimizer.zero_grad()                    # los gradientes se acumulan
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()                          # recorre el registro
        optimizer.step()
torch.save(model.state_dict(), "mnist_mlp.pt")   # ~97.8% de exactitud en la prueba
```

## JAX: bucle del MLP para MNIST
type: annotated-code
lang: python
from: phases/03-deep-learning-core/12-intro-to-jax/code/jax_intro.py, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

```python
optimizer = optax.adam(learning_rate=1e-3)
@jax.jit                                           # compila con XLA
def train_step(params, opt_state, x, y):
    loss, grads = jax.value_and_grad(loss_fn)(params, x, y)
    updates, opt_state = optimizer.update(grads, opt_state, params)
    params = optax.apply_updates(params, updates)
    return params, opt_state, loss                 # devuelve el nuevo estado
key = random.PRNGKey(0)
params = init_params(key)                          # árbol de diccionarios anidados
opt_state = optimizer.init(params)
for epoch in range(n_epochs):
    key, subkey = random.split(key)                # nueva clave por época
    perm = random.permutation(subkey, len(X_train))
    params, opt_state, loss = train_step(params, opt_state, xb, yb)  # batch_size 128
```

## Transformaciones de JAX
type: task-table
span: 2
from: phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

| Tarea | Código |
|---|---|
| Diferencia una función | `jax.grad(f)` |
| Segunda derivada | `jax.grad(jax.grad(f))` |
| Vectoriza una función por ejemplo | `jax.vmap(predict, in_axes=(None, 0))` |
| Gradientes por ejemplo | `jax.vmap(jax.grad(loss_fn), in_axes=(None, 0, 0))` |
| Reparte el lote entre dispositivos | `jax.pmap(train_step, axis_name='devices')` |
| Actualiza cada hoja | `jax.tree.map(lambda p, g: p - lr * g, params, grads)` |
| Fija un elemento | `a = a.at[0].set(5)` |
| Recorta y aplica Adam | `optax.chain(optax.clip_by_global_norm(1.0), optax.adam(1e-3))` |

## Instala y ejecuta
type: command-table
from: phases/03-deep-learning-core/12-intro-to-jax/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/code/jax_intro.py, phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

| Comando | Qué hace |
|---|---|
| `pip install jax jaxlib optax flax` | Instala JAX, Optax y Flax |
| `pip install jax[cuda12]` | Instala JAX con soporte GPU |
| `pip install jax[tpu] -f <url>` | Instala JAX para TPU en Google Cloud |
| `XLA_PYTHON_CLIENT_PREALLOCATE=false` | Detiene la preasignación del 75% de memoria GPU |
| `jax.debug.print()` | Imprime dentro de una función con JIT |
| `fast_fn(x).block_until_ready()` | Espera el resultado antes de parar un temporizador |
| `torch.load("model.pt", weights_only=True)` | Carga un state dict guardado |

## Errores frecuentes
type: troubleshooting
from: phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md, phases/03-deep-learning-core/12-intro-to-jax/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `Expected all tensors to be on the same device` | Modelo y lote en dispositivos distintos | Mueve ambos con `.to(device)` |
| Gradientes incorrectos y sin error | Salida de softmax hacia `CrossEntropyLoss` | Pasa los logits sin normalizar |
| El primer paso es lento | El JIT compila en la primera llamada | Haz una pasada antes de medir |
| `if x > 0` falla dentro de JIT | El flujo de control depende de un valor trazado | Usa `jax.lax.cond` |
| Un bucle de Python dentro de JIT es lento | Bucle sobre arreglos de JAX | Usa `jax.lax.scan` o `jax.lax.fori_loop` |
| `a[0] = 5` falla | Los arreglos de JAX son inmutables | Escribe `a = a.at[0].set(5)` |

## Qué biblioteca elegir
type: tips
from: phases/03-deep-learning-core/12-intro-to-jax/docs/en.md, phases/03-deep-learning-core/11-intro-to-pytorch/docs/en.md

- Usa PyTorch a menos que tengas una razón específica para usar JAX.
- Usa PyTorch para depurar línea por línea. `print()`, `pdb` y `breakpoint()` funcionan.
- Usa PyTorch para crear prototipos y aprovechar el ecosistema de Hugging Face.
- Usa JAX cuando tengas acceso a TPU.
- Usa JAX para gradientes por ejemplo.
- Usa JAX para entrenar a gran escala en varios dispositivos.