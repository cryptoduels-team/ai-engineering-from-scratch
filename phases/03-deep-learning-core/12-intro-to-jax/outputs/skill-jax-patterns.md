---
name: skill-jax-patterns
description: Patrones de programación funcional en JAX: cuándo y cómo usar grad, jit, vmap y pmap
version: 1.0.0
phase: 3
lesson: 12
tags: [jax, functional-programming, autodiff, compilation, vectorization]
---

# Patrones funcionales de JAX

JAX transforma funciones puras. Cada patrón de abajo sigue una regla: escribe una función que reciba entradas y devuelva salidas, sin efectos secundarios. Después transfórmala.

## Las cuatro transformaciones

### grad -- Deriva una función

```python
grads = jax.grad(loss_fn)(params, x, y)
loss, grads = jax.value_and_grad(loss_fn)(params, x, y)
```

Úsalo cuando: necesites gradientes para optimizar.
Restricción: la función debe devolver un escalar. Para salidas no escalares, usa `jax.jacobian`.

### jit -- Compila una función

```python
fast_fn = jax.jit(f)
```

Úsalo cuando: la función se vaya a llamar más de una vez con entradas de la misma forma.
Restricción: sin flujo de control de Python que dependa de valores trazados. Usa `jax.lax.cond` para condicionales y `jax.lax.scan` para bucles.

### vmap -- Vectoriza una función

```python
batch_fn = jax.vmap(f, in_axes=(None, 0))
```

Úsalo cuando: escribas una función para un ejemplo y necesites que funcione con lotes.
`in_axes` especifica sobre qué eje del argumento se hace el lote. `None` significa no hacer lote (difundir).

### pmap -- Paraleliza entre dispositivos

```python
parallel_fn = jax.pmap(f, axis_name='devices')
```

Úsalo cuando: tengas varias GPU/TPU y quieras paralelismo de datos.
Dentro de la función, `jax.lax.pmean(x, 'devices')` promedia entre dispositivos.

## Reglas de composición

Las transformaciones se componen. El orden importa:

```python
per_example_grads = jax.jit(jax.vmap(jax.grad(loss_fn), in_axes=(None, 0, 0)))
```

Leyendo de derecha a izquierda: toma el gradiente de loss_fn, vectoriza sobre los ejemplos, compila el resultado.

Composiciones válidas:
- `jit(grad(f))` -- cálculo de gradiente compilado
- `jit(vmap(f))` -- cálculo por lotes compilado
- `vmap(grad(f))` -- gradientes por ejemplo
- `pmap(jit(f))` -- cálculo compilado y paralelo
- `grad(jit(f))` -- gradiente de la función compilada (igual que jit(grad(f)))

## Patrón de gestión de parámetros

Los parámetros de JAX son pytrees (diccionarios anidados de arreglos):

```python
params = {
    'layer1': {'w': jnp.zeros((784, 256)), 'b': jnp.zeros(256)},
    'layer2': {'w': jnp.zeros((256, 10)),  'b': jnp.zeros(10)},
}
```

Actualiza todos los parámetros a la vez:
```python
params = jax.tree.map(lambda p, g: p - lr * g, params, grads)
```

Cuenta los parámetros:
```python
n_params = sum(p.size for p in jax.tree.leaves(params))
```

## Gestión de claves PRNG

JAX exige claves aleatorias explícitas:

```python
key = jax.random.PRNGKey(0)
key, subkey = jax.random.split(key)
noise = jax.random.normal(subkey, shape)
```

Para varias operaciones aleatorias, divide una vez:
```python
keys = jax.random.split(key, n)
```

Nunca reutilices una clave. Divide siempre antes de usar.

## Errores comunes

1. **Mutar arreglos dentro de jit**: los arreglos de JAX son inmutables. Usa `x.at[i].set(v)` en lugar de `x[i] = v`.

2. **Usar print de Python dentro de jit**: `print` se ejecuta durante el trazado, no durante la ejecución. Usa `jax.debug.print("{}", x)`.

3. **if/for de Python dentro de jit sobre valores trazados**: usa `jax.lax.cond`, `jax.lax.switch`, `jax.lax.scan`, `jax.lax.fori_loop`.

4. **Olvidar `.block_until_ready()`**: JAX usa despacho asíncrono. Para medir, llama a `.block_until_ready()` para esperar a la finalización real.

5. **Reutilizar claves PRNG**: dos operaciones con la misma clave producen los mismos valores «aleatorios». Divide siempre.

6. **Estado global en funciones jit**: las variables globales se capturan en el momento del trazado. Los cambios posteriores al trazado son invisibles. Pasa todo como argumentos.

## Lista de comprobación para decidir

1. ¿La función se llama más de una vez? Añade `@jax.jit`.
2. ¿Necesita gradientes? Envuélvela con `jax.grad` o `jax.value_and_grad`.
3. ¿Procesa un ejemplo pero tienes un lote? Envuélvela con `jax.vmap`.
4. ¿Tienes varios dispositivos? Envuélvela con `jax.pmap`.
5. ¿Usa aleatoriedad? Pasa las claves PRNG de forma explícita.
6. ¿Tiene flujo de control de Python sobre valores de arreglo? Sustitúyelo por primitivas `jax.lax`.

## Cuándo usar JAX

Usa JAX cuando:
- Necesites gradientes por ejemplo (privacidad diferencial, información de Fisher)
- Entrenes en TPU (JAX es el framework nativo)
- Necesites derivadas de orden superior (Hessianos, Jacobianos)
- Quieras compilar todo el paso de entrenamiento en un solo kernel
- Tu equipo esté en Google DeepMind o Anthropic

Usa PyTorch cuando:
- Quieras el ecosistema más grande (HuggingFace, torchvision, Lightning)
- Priorices la facilidad de depuración sobre la velocidad bruta
- Despliegues en GPU NVIDIA con TorchServe/Triton
- Contrates personal (existen más desarrolladores de PyTorch)
- Quieras iterar rápido en arquitecturas nuevas
