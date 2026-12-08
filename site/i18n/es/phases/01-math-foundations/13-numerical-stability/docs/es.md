# Estabilidad numérica

> El punto flotante es una abstracción con fugas. Te morderá durante el entrenamiento, y no lo verás venir.

**Type:** Construcción
**Languages:** Python, TypeScript
**Prerequisites:** Fase 1, Lecciones 01-04
**Time:** ~120 minutos

## Objetivos de aprendizaje

- Implementar softmax y log-sum-exp numéricamente estables mediante el truco de la resta del máximo
- Identificar overflow, underflow y cancelación catastrófica en los cálculos de punto flotante
- Verificar gradientes analíticos contra gradientes numéricos usando diferencias finitas centradas
- Explicar por qué se prefiere bfloat16 en lugar de float16 para entrenamiento y cómo el escalado de pérdida (loss scaling) previene el underflow de los gradientes

## El problema

Tu modelo entrena durante tres horas y entonces la pérdida se convierte en NaN. Añades un print. Los logits están bien en el paso 9000. En el paso 9001 son `inf`. Para el paso 9002, cada gradiente es `nan` y el entrenamiento está muerto.

O: tu modelo entrena hasta completarse pero la exactitud (accuracy) es 2% peor de lo que afirma el paper. Lo revisas todo. La arquitectura coincide. Los hiperparámetros coinciden. Los datos coinciden. El problema es que el paper usó float32 y tú usaste float16 sin el escalado correcto. Treinta y dos bits de error de redondeo acumulado se comieron tu exactitud en silencio.

O: implementas la pérdida de cross-entropy desde cero. Funciona con logits pequeños. Cuando los logits superan 100, devuelve `inf`. El softmax hizo overflow porque `exp(100)` es más grande de lo que float32 puede representar. Todos los frameworks de ML manejan esto con un truco de dos líneas. Tú no sabías que ese truco existía.

La estabilidad numérica no es una preocupación teórica. Es la diferencia entre una ejecución de entrenamiento que tiene éxito y una que falla en silencio. Cada bug serio de ML que depures se reducirá, tarde o temprano, a punto flotante.

## El concepto

### IEEE 754: cómo las computadoras almacenan números reales

Las computadoras almacenan los números reales como valores de punto flotante siguiendo el estándar IEEE 754. Un float tiene tres partes: un bit de signo, un exponente y una mantisa (significando).

```
Float32 layout (32 bits total):
[1 sign] [8 exponent] [23 mantissa]

Value = (-1)^sign * 2^(exponent - 127) * 1.mantissa
```

La mantisa determina la precisión (cuántos dígitos significativos hay). El exponente determina el rango (qué tan grande o pequeño puede ser un número).

```
Format     Bits   Exponent  Mantissa  Decimal digits  Range (approx)
float64    64     11        52        ~15-16          +/- 1.8e308
float32    32     8         23        ~7-8            +/- 3.4e38
float16    16     5         10        ~3-4            +/- 65,504
bfloat16   16     8         7         ~2-3            +/- 3.4e38
```

float32 te da unos 7 dígitos decimales de precisión. Eso significa que puede distinguir 1.0000001 de 1.0000002, pero no 1.00000001 de 1.00000002. Después de 7 dígitos, todo es ruido de redondeo.

float16 te da unos 3 dígitos. El número más grande que puede representar es 65504. Es un valor alarmantemente pequeño para ML, donde los logits, los gradientes y las activaciones lo superan habitualmente.

bfloat16 es la respuesta de Google al problema de rango de float16. Tiene el mismo exponente de 8 bits que float32 (mismo rango, hasta 3.4e38) pero solo 7 bits de mantisa (menor precisión que float16). Para entrenar redes neuronales, el rango importa más que la precisión, así que bfloat16 suele ganar.

### Por qué 0.1 + 0.2 != 0.3

El número 0.1 no puede representarse exactamente en punto flotante binario. En base 2, es una fracción periódica:

```
0.1 in binary = 0.0001100110011001100110011... (repeating forever)
```

Float32 lo trunca a 23 bits de mantisa. El valor almacenado es aproximadamente 0.100000001490116. De manera similar, 0.2 se almacena como aproximadamente 0.200000002980232. Su suma es 0.300000004470348, no 0.3.

```
In Python:
>>> 0.1 + 0.2
0.30000000000000004

>>> 0.1 + 0.2 == 0.3
False
```

Esto importa para ML porque:

1. Comparaciones de pérdida como `if loss < threshold` pueden dar respuestas incorrectas
2. Acumular muchos valores pequeños (actualizaciones de gradiente a lo largo de miles de pasos) se desvía de la suma verdadera
3. Las sumas de verificación (checksums) y las pruebas de reproducibilidad fallan si comparas floats con `==`

La solución: nunca compares floats con `==`. Usa `abs(a - b) < epsilon` o `math.isclose()`.

### Cancelación catastrófica

Cuando restas dos números de punto flotante casi iguales, los dígitos significativos se cancelan y te quedas con ruido de redondeo promovido a los dígitos principales.

```
a = 1.0000001    (stored as 1.00000011920929 in float32)
b = 1.0000000    (stored as 1.00000000000000 in float32)

True difference:  0.0000001
Computed:         0.00000011920929

Relative error: 19.2%
```

Eso es un error relativo del 19% proveniente de una sola resta. En ML, esto sucede cada vez que:

- Calculas la varianza de datos con una media grande: $\mathbb{E}[x^2] - \mathbb{E}[x]^2$ cuando $\mathbb{E}[x]$ es grande
- Restas log-probabilidades casi iguales
- Calculas gradientes por diferencias finitas con un epsilon demasiado pequeño

La solución: reordena las fórmulas para evitar restar números grandes y casi iguales. Para la varianza, usa el algoritmo de Welford o centra los datos primero. Para las log-probabilidades, trabaja en el espacio logarítmico en todo momento.

### Overflow y underflow

El overflow ocurre cuando un resultado es demasiado grande para representarse. El underflow ocurre cuando es demasiado pequeño (más cercano a cero que el número positivo representable más pequeño).

```
Float32 boundaries:
  Maximum:  3.4028235e+38
  Minimum positive (normal): 1.175e-38
  Minimum positive (denorm): 1.401e-45
  Overflow:  anything > 3.4e38 becomes inf
  Underflow: anything < 1.4e-45 becomes 0.0
```

La función `exp()` es la fuente principal de overflow en ML:

```
exp(88.7)  = 3.40e+38   (barely fits in float32)
exp(89.0)  = inf         (overflow)
exp(-87.3) = 1.18e-38   (barely above underflow)
exp(-104)  = 0.0         (underflow to zero)
```

La función `log()` opera en la dirección contraria:

```
log(0.0)   = -inf
log(-1.0)  = nan
log(1e-45) = -103.3      (fine)
log(1e-46) = -inf        (input underflowed to 0, then log(0) = -inf)
```

En ML, `exp()` aparece en softmax, sigmoide y cálculos de probabilidad. `log()` aparece en cross-entropy, log-verosimilitudes y divergencia KL. La combinación `log(exp(x))` es un campo minado sin los trucos adecuados.

### El truco de log-sum-exp

Calcular `log(sum(exp(x_i)))` directamente es numéricamente peligroso. Si algún `x_i` es grande, `exp(x_i)` hace overflow. Si todos los `x_i` son muy negativos, cada `exp(x_i)` hace underflow a cero y `log(0)` es `-inf`.

El truco: resta el valor máximo antes de exponenciar.

```math
\log\left(\sum_i \exp(x_i)\right) = \max(x) + \log\left(\sum_i \exp(x_i - \max(x))\right)
```

Por qué funciona: después de restar `max(x)`, el exponente más grande es `exp(0) = 1`. No es posible el overflow. Al menos un término de la suma es 1, de modo que la suma es al menos 1, y `log(1) = 0`. No es posible el underflow a `-inf`.

Demostración:

```math
\begin{aligned}
& \log\left(\sum_i \exp(x_i)\right) \\
&= \log\left(\sum_i \exp(x_i - c + c)\right) && \text{(add and subtract } c\text{)} \\
&= \log\left(\sum_i \exp(x_i - c) \cdot \exp(c)\right) && (\exp(a+b) = \exp(a) \cdot \exp(b)) \\
&= \log\left(\exp(c) \cdot \sum_i \exp(x_i - c)\right) && \text{(factor out } \exp(c)\text{)} \\
&= c + \log\left(\sum_i \exp(x_i - c)\right) && (\log(a \cdot b) = \log(a) + \log(b))
\end{aligned}
```

Fija `c = max(x)` y el overflow queda eliminado.

Este truco aparece por todas partes en ML:
- Normalización softmax
- Cálculo de la pérdida de cross-entropy
- Suma de log-probabilidades en modelos de secuencia
- Mezclas de gaussianas
- Inferencia variacional

### Por qué softmax necesita el truco de la resta del máximo

Softmax convierte logits en probabilidades:

```math
\mathop{\mathrm{softmax}}(x_i) = \frac{\exp(x_i)}{\sum_j \exp(x_j)}
```

Sin el truco, logits de [100, 101, 102] causan overflow:

```
exp(100) = 2.69e43
exp(101) = 7.31e43
exp(102) = 1.99e44
sum      = 2.99e44

2.69e43 > 3.4e38, the float32 maximum, so every term overflows.
exp(88.7) is already at the float32 limit.
exp(100) = inf in float32.
```

Con el truco, se resta max(x) = 102:

```
exp(100 - 102) = exp(-2) = 0.135
exp(101 - 102) = exp(-1) = 0.368
exp(102 - 102) = exp(0)  = 1.000
sum = 1.503

softmax = [0.090, 0.245, 0.665]
```

Las probabilidades son idénticas. El cálculo es seguro. Esto no es una optimización. Es un requisito de corrección.

### NaN e Inf: detección y prevención

`nan` (Not a Number, no es un número) y `inf` (infinito) se propagan de forma viral por los cálculos. Un `nan` en una actualización de gradiente hace que el peso sea `nan`, lo que hace que cada salida posterior sea `nan`. El entrenamiento muere en un solo paso.

Cómo aparece `inf`:
- `exp()` de un número positivo grande
- División por cero: `1.0 / 0.0`
- Overflow de `float32` en las acumulaciones

Cómo aparece `nan`:
- `0.0 / 0.0`
- `inf - inf`
- `inf * 0`
- `sqrt()` de un número negativo
- `log()` de un número negativo
- Cualquier operación aritmética que involucre un `nan` ya existente

Detección:

```python
import math

math.isnan(x)       # True if x is nan
math.isinf(x)       # True if x is +inf or -inf
math.isfinite(x)    # True if x is neither nan nor inf
```

Estrategias de prevención:

1. Acota las entradas a `exp()`: `exp(clamp(x, -80, 80))`
2. Añade un epsilon a los denominadores: `x / (y + 1e-8)`
3. Añade un epsilon dentro de `log()`: `log(x + 1e-8)`
4. Usa implementaciones estables (log-sum-exp, softmax estable)
5. Recorte de gradientes para evitar la explosión de los pesos
6. Comprueba si hay `nan`/`inf` después de cada pase hacia adelante durante la depuración

### Verificación numérica de gradientes

Los gradientes analíticos (los de la retropropagación) pueden tener errores. La verificación numérica de gradientes los comprueba calculando gradientes con diferencias finitas.

La fórmula de la diferencia centrada:

```math
\frac{df}{dx} \approx \frac{f(x + h) - f(x - h)}{2h}
```

Esto es preciso hasta $O(h^2)$, mucho mejor que la diferencia hacia adelante $(f(x+h) - f(x)) / h$, que solo es precisa hasta $O(h)$.

La elección de $h$: demasiado grande, y la aproximación es incorrecta. Demasiado pequeño, y la cancelación catastrófica destruye el resultado. Entre `h = 1e-5` y `1e-7` es lo típico.

La comprobación: calcula la diferencia relativa entre los gradientes analítico y numérico.

```math
\text{relative\_error} = \frac{\lvert \text{grad}_{\text{analytical}} - \text{grad}_{\text{numerical}} \rvert}{\max(\lvert \text{grad}_{\text{analytical}} \rvert, \lvert \text{grad}_{\text{numerical}} \rvert, 10^{-8})}
```

Reglas empíricas:
- relative_error < 1e-7: perfecto, el gradiente es correcto
- relative_error < 1e-5: aceptable, probablemente correcto
- relative_error > 1e-3: algo está mal
- relative_error > 1: el gradiente está completamente mal

Siempre verifica los gradientes al implementar una nueva capa o una nueva función de pérdida. PyTorch proporciona `torch.autograd.gradcheck()` para esto.

### Entrenamiento con precisión mixta

Las GPU modernas tienen hardware especializado (Tensor Cores) que calcula multiplicaciones de matrices en float16 entre 2 y 8 veces más rápido que float32. El entrenamiento con precisión mixta aprovecha esto:

```
1. Maintain float32 master copy of weights
2. Forward pass in float16 (fast)
3. Compute loss in float32 (prevents overflow)
4. Backward pass in float16 (fast)
5. Scale gradients to float32
6. Update float32 master weights
```

El problema de entrenar completamente en float16: los gradientes suelen ser muy pequeños (1e-8 o menores). float16 hace underflow a cero de cualquier cosa por debajo de ~6e-8. Tu modelo deja de aprender porque todas las actualizaciones de gradiente son cero.

La solución es el escalado de pérdida:

```
1. Multiply loss by a large scale factor (e.g., 1024)
2. Backward pass computes gradients of (loss * 1024)
3. All gradients are 1024x larger (pushed above float16 underflow)
4. Divide gradients by 1024 before updating weights
5. Net effect: same update, but no underflow
```

El escalado de pérdida dinámico ajusta el factor de escala automáticamente. Empieza con un valor grande (65536). Si los gradientes hacen overflow a `inf`, lo reduce a la mitad. Si transcurren $N$ pasos sin overflow, lo duplica.

### bfloat16 vs float16: por qué bfloat16 gana para el entrenamiento

```
float16:   [1 sign] [5 exponent]  [10 mantissa]
bfloat16:  [1 sign] [8 exponent]  [7 mantissa]
```

float16 tiene más precisión (10 bits de mantisa frente a 7) pero un rango limitado (máximo ~65504). bfloat16 tiene menos precisión pero el mismo rango que float32 (máximo ~3.4e38).

Para entrenar redes neuronales:

- Las activaciones y los logits superan 65504 con regularidad durante los picos de entrenamiento. float16 hace overflow; bfloat16 lo maneja.
- El escalado de pérdida es necesario con float16 pero generalmente innecesario con bfloat16, porque su rango cubre todo el espectro de magnitudes de gradiente.
- bfloat16 es una simple truncación de float32: se descartan los 16 bits inferiores de la mantisa. La conversión es trivial y sin pérdida en el exponente.

float16 se prefiere para inferencia, donde los valores están acotados y la precisión importa más. bfloat16 se prefiere para entrenamiento, donde el rango importa más. Por eso las TPU y las GPU modernas de NVIDIA (A100, H100) tienen soporte nativo de bfloat16.

### Recorte de gradientes

Los gradientes explosivos ocurren cuando los gradientes crecen exponencialmente a través de muchas capas (común en RNNs, redes profundas y transformers). Un solo gradiente grande puede corromper todos los pesos en un paso.

Dos tipos de recorte:

**Recorte por valor:** acota cada elemento del gradiente de forma independiente.

```
grad = clamp(grad, -max_val, max_val)
```

Simple, pero puede cambiar la dirección del vector de gradiente.

**Recorte por norma:** escala el vector de gradiente completo para que su norma no exceda un umbral.

```
if ||grad|| > max_norm:
    grad = grad * (max_norm / ||grad||)
```

Preserva la dirección del gradiente. Esto es lo que hace `torch.nn.utils.clip_grad_norm_()`. Es la opción estándar.

Valores típicos: `max_norm=1.0` para transformers, `max_norm=0.5` para RL, `max_norm=5.0` para redes más simples.

El recorte de gradientes no es un hack. Es un mecanismo de seguridad. Sin él, un solo lote atípico puede producir un gradiente lo suficientemente grande como para arruinar semanas de entrenamiento.

### Las capas de normalización como estabilizadores numéricos

La normalización por lotes (batch normalization), la normalización por capas (layer normalization) y la normalización RMS suelen presentarse como regularizadores que ayudan a que el entrenamiento converja. También son estabilizadores numéricos.

Sin normalización, las activaciones pueden crecer o reducirse exponencialmente a través de las capas:

```
Layer 1: values in [0, 1]
Layer 5: values in [0, 100]
Layer 10: values in [0, 10,000]
Layer 50: values in [0, inf]
```

La normalización recentra y reescala las activaciones en cada capa:

```math
\mathop{\mathrm{LayerNorm}}(x) = \frac{x - \mathop{\mathrm{mean}}(x)}{\mathop{\mathrm{std}}(x) + \epsilon} \cdot \gamma + \beta
```

El `epsilon` (típicamente 1e-5) previene la división por cero cuando todas las activaciones son idénticas. Los parámetros aprendidos `gamma` y `beta` permiten a la red restaurar cualquier escala que necesite.

Esto mantiene los valores en un rango numéricamente seguro en toda la red, previniendo tanto el overflow en el pase hacia adelante como la explosión de gradientes en el pase hacia atrás.

### Bugs numéricos comunes en ML

**Bug: la pérdida es NaN después de unas pocas épocas.**
Causa: los logits se hicieron demasiado grandes, el softmax hizo overflow. O la tasa de aprendizaje es demasiado alta y los pesos divergieron.
Solución: usa softmax estable (resta del máximo), reduce la tasa de aprendizaje, añade recorte de gradientes.

**Bug: la pérdida queda atascada en log(num_classes).**
Causa: las salidas del modelo son probabilidades casi uniformes. Con frecuencia significa que los gradientes se desvanecen o que el modelo no está aprendiendo en absoluto.
Solución: verifica que las etiquetas de los datos sean correctas, comprueba la función de pérdida, revisa si hay ReLUs muertas.

**Bug: la exactitud de validación es 1-3% menor de lo esperado.**
Causa: precisión mixta sin un escalado de pérdida adecuado. El underflow del gradiente anula silenciosamente las actualizaciones pequeñas.
Solución: habilita el escalado de pérdida dinámico, o cambia a bfloat16.

**Bug: las normas de gradiente son 0.0 en algunas capas.**
Causa: neuronas ReLU muertas (todas las entradas negativas), o underflow de float16.
Solución: usa LeakyReLU o GELU, usa escalado de gradientes, revisa la inicialización de pesos.

**Bug: el modelo funciona en una GPU pero da resultados distintos en otra.**
Causa: orden de acumulación de punto flotante no determinista. Las reducciones paralelas de la GPU suman en órdenes distintos según el hardware, y la suma en punto flotante no es asociativa.
Solución: acepta diferencias pequeñas (1e-6), o fija `torch.use_deterministic_algorithms(True)` y acepta la penalización de velocidad.

**Bug: `exp()` devuelve `inf` en el cálculo de la pérdida.**
Causa: logits crudos pasados a `exp()` sin el truco de la resta del máximo.
Solución: usa `torch.nn.functional.log_softmax()`, que implementa log-sum-exp internamente.

**Bug: el entrenamiento diverge tras pasar de float32 a float16.**
Causa: float16 no puede representar magnitudes de gradiente por debajo de 6e-8 ni activaciones por encima de 65504.
Solución: usa precisión mixta con escalado de pérdida (AMP), o usa bfloat16 en su lugar.

```figure
logsumexp-stability
```

## Constrúyelo

### Paso 1: demuestra los límites de precisión del punto flotante

```python
print("=== Floating Point Precision ===")
print(f"0.1 + 0.2 = {0.1 + 0.2}")
print(f"0.1 + 0.2 == 0.3? {0.1 + 0.2 == 0.3}")
print(f"Difference: {(0.1 + 0.2) - 0.3:.2e}")
```

### Paso 2: implementa softmax naive frente a softmax estable

```python
import math

def softmax_naive(logits):
    exps = [math.exp(z) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

def softmax_stable(logits):
    max_logit = max(logits)
    exps = [math.exp(z - max_logit) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

safe_logits = [2.0, 1.0, 0.1]
print(f"Naive:  {softmax_naive(safe_logits)}")
print(f"Stable: {softmax_stable(safe_logits)}")

dangerous_logits = [100.0, 101.0, 102.0]
print(f"Stable: {softmax_stable(dangerous_logits)}")
# softmax_naive(dangerous_logits) would return [nan, nan, nan]
```

### Paso 3: implementa log-sum-exp estable

```python
def logsumexp_naive(values):
    return math.log(sum(math.exp(v) for v in values))

def logsumexp_stable(values):
    c = max(values)
    return c + math.log(sum(math.exp(v - c) for v in values))

safe = [1.0, 2.0, 3.0]
print(f"Naive:  {logsumexp_naive(safe):.6f}")
print(f"Stable: {logsumexp_stable(safe):.6f}")

large = [500.0, 501.0, 502.0]
print(f"Stable: {logsumexp_stable(large):.6f}")
# logsumexp_naive(large) returns inf
```

### Paso 4: implementa cross-entropy estable

```python
def cross_entropy_naive(true_class, logits):
    probs = softmax_naive(logits)
    return -math.log(probs[true_class])

def cross_entropy_stable(true_class, logits):
    max_logit = max(logits)
    shifted = [z - max_logit for z in logits]
    log_sum_exp = math.log(sum(math.exp(s) for s in shifted))
    log_prob = shifted[true_class] - log_sum_exp
    return -log_prob

logits = [2.0, 5.0, 1.0]
true_class = 1
print(f"Naive:  {cross_entropy_naive(true_class, logits):.6f}")
print(f"Stable: {cross_entropy_stable(true_class, logits):.6f}")
```

### Paso 5: verificación de gradientes

```python
def numerical_gradient(f, x, h=1e-5):
    grad = []
    for i in range(len(x)):
        x_plus = x[:]
        x_minus = x[:]
        x_plus[i] += h
        x_minus[i] -= h
        grad.append((f(x_plus) - f(x_minus)) / (2 * h))
    return grad

def check_gradient(analytical, numerical, tolerance=1e-5):
    for i, (a, n) in enumerate(zip(analytical, numerical)):
        denom = max(abs(a), abs(n), 1e-8)
        rel_error = abs(a - n) / denom
        status = "OK" if rel_error < tolerance else "FAIL"
        print(f"  param {i}: analytical={a:.8f} numerical={n:.8f} "
              f"rel_error={rel_error:.2e} [{status}]")

def f(params):
    x, y = params
    return x**2 + 3*x*y + y**3

def f_grad(params):
    x, y = params
    return [2*x + 3*y, 3*x + 3*y**2]

point = [2.0, 1.0]
analytical = f_grad(point)
numerical = numerical_gradient(f, point)
check_gradient(analytical, numerical)
```

## Utilízalo

### Simulación de precisión mixta

```python
import struct

def float32_to_float16_round(x):
    packed = struct.pack('f', x)
    f32 = struct.unpack('f', packed)[0]
    packed16 = struct.pack('e', f32)
    return struct.unpack('e', packed16)[0]

def simulate_bfloat16(x):
    packed = struct.pack('f', x)
    as_int = int.from_bytes(packed, 'little')
    truncated = as_int & 0xFFFF0000
    repacked = truncated.to_bytes(4, 'little')
    return struct.unpack('f', repacked)[0]
```

### Recorte de gradientes

```python
def clip_by_norm(gradients, max_norm):
    total_norm = math.sqrt(sum(g**2 for g in gradients))
    if total_norm > max_norm:
        scale = max_norm / total_norm
        return [g * scale for g in gradients]
    return gradients

grads = [10.0, 20.0, 30.0]
clipped = clip_by_norm(grads, max_norm=5.0)
print(f"Original norm: {math.sqrt(sum(g**2 for g in grads)):.2f}")
print(f"Clipped norm:  {math.sqrt(sum(g**2 for g in clipped)):.2f}")
print(f"Direction preserved: {[c/clipped[0] for c in clipped]} == {[g/grads[0] for g in grads]}")
```

### Detección de NaN/Inf

```python
def check_tensor(name, values):
    has_nan = any(math.isnan(v) for v in values)
    has_inf = any(math.isinf(v) for v in values)
    if has_nan or has_inf:
        print(f"WARNING {name}: nan={has_nan} inf={has_inf}")
        return False
    return True

check_tensor("good", [1.0, 2.0, 3.0])
check_tensor("bad",  [1.0, float('nan'), 3.0])
check_tensor("ugly", [1.0, float('inf'), 3.0])
```

Consulta `code/numerical.py` para ver implementaciones completas con todos los casos límite demostrados. El archivo `code/numerical.ts` es un port a TypeScript con las mismas funciones y demos.

## Publícalo

Esta lección produce:
- `code/numerical.py` con softmax estable, log-sum-exp, cross-entropy, verificación de gradientes y simulación de precisión mixta
- `outputs/prompt-numerical-debugger.md` para diagnosticar NaN/Inf y problemas numéricos en el entrenamiento

Estas implementaciones estables reaparecen en la Fase 3, al construir el bucle de entrenamiento, y en la Fase 4, al implementar los mecanismos de atención.

## Ejercicios

1. **Cancelación catastrófica.** Calcula la varianza de [1000000.0, 1000001.0, 1000002.0] usando la fórmula naive $\mathbb{E}[x^2] - \mathbb{E}[x]^2$ en float32. Luego calcúlala usando el algoritmo en línea de Welford. Compara los errores contra la varianza verdadera (0.6667).

2. **Caza de precisión.** Encuentra el valor float32 positivo más pequeño `x` tal que `1.0 + x == 1.0` en Python. Este es el épsilon de máquina. Verifica que coincide con `numpy.finfo(numpy.float32).eps`.

3. **Casos límite de log-sum-exp.** Prueba tu función `logsumexp_stable` con: (a) todos los valores iguales, (b) un valor mucho mayor que el resto, (c) todos los valores muy negativos (-1000). Verifica que da resultados correctos donde la versión naive falla.

4. **Verificación de gradientes en una capa de red neuronal.** Implementa una única capa lineal `y = Wx + b` y su pase hacia atrás analítico. Usa `numerical_gradient` para verificar la corrección con una matriz de pesos de 3x2.

5. **Experimento de escalado de pérdida.** Simula entrenamiento con float16: crea gradientes aleatorios en el rango [1e-9, 1e-3], conviértelos a float16 y mide qué fracción se vuelve cero. Luego aplica escalado de pérdida (multiplicar por 1024), convierte a float16, deshaz el escalado y vuelve a medir la fracción de ceros.

### Pistas

**Ejercicio 1.** Convierte los tres valores con `np.float32` antes de elevarlos al cuadrado, y luego llama a `variance_naive` y `welford_variance`. Un valor cercano a $10^{12}$ en float32 tiene un espaciado mucho mayor que 1, así que espera que el resultado naive esté lejos de 0.6667 y que el resultado de Welford esté cerca.

**Ejercicio 2.** Empieza con `x = np.float32(1.0)` y divídelo a la mitad mientras `np.float32(1.0) + x != np.float32(1.0)`. Mantén cada valor en float32, y luego compara el último valor que todavía cambió la suma con `numpy.finfo(numpy.float32).eps`, que es $2^{-23}$.

**Ejercicio 3.** Predice cada respuesta primero. Para $n$ valores iguales $c$, el resultado es $c + \ln n$. Para un valor grande, el resultado está cerca de ese valor. Para valores cercanos a -1000, el resultado está cerca de $-1000 + \ln n$, mientras que `logsumexp_naive` devuelve `-inf` porque cada exponencial hace underflow a 0.

**Ejercicio 4.** Para $y = Wx + b$ con una pérdida $L$, el gradiente de $W$ es el producto externo del gradiente upstream y $x$. Envuelve la pérdida como función del $W$ aplanado, llama a `numerical_gradient` y pasa ambos resultados a `check_gradient`.

**Ejercicio 5.** Muestrea las magnitudes en escala logarítmica con `10 ** np.random.uniform(-9, -3, n)` y convierte con `np.float16`. float16 no puede conservar valores por debajo de aproximadamente $6 \times 10^{-8}$, así que espera que aproximadamente un cuarto de los valores se convierta en cero antes del escalado y que casi ninguno se convierta después de multiplicar por 1024.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|----------------|----------------------|
| IEEE 754 | "El estándar de punto flotante" | Estándar internacional que define los formatos de punto flotante binario, las reglas de redondeo y los valores especiales (inf, nan). Lo implementan todas las CPU y GPU modernas. |
| Épsilon de máquina | "El límite de precisión" | El valor más pequeño $e$ tal que $1.0 + e \ne 1.0$ en un formato de float dado. Para float32, es aproximadamente 1.19e-7. |
| Cancelación catastrófica | "Pérdida de precisión por una resta" | Al restar números de punto flotante casi iguales, los dígitos significativos se cancelan y el ruido de redondeo domina el resultado. |
| Overflow | "Número demasiado grande" | Un resultado excede el valor máximo representable y se convierte en inf. exp(89) hace overflow en float32. |
| Underflow | "Número demasiado pequeño" | Un resultado está más cerca de cero que el número positivo representable más pequeño y se convierte en 0.0. exp(-104) hace underflow en float32. |
| Truco de log-sum-exp | "Resta el máximo primero" | Calcular $\log(\sum \exp(x))$ factorizando $\exp(\max(x))$ para prevenir overflow y underflow. Se usa en softmax, cross-entropy y cálculos con log-probabilidades. |
| Softmax estable | "El softmax que no explota" | Restar $\max(\text{logits})$ antes de exponenciar. Resultado numéricamente idéntico, sin posibilidad de overflow. |
| Verificación de gradientes | "Verifica tu backprop" | Comparar los gradientes analíticos de la retropropagación contra los gradientes numéricos de las diferencias finitas para detectar errores de implementación. |
| Precisión mixta | "Float16 en el forward, float32 en el backward" | Usar floats de menor precisión en las operaciones críticas para la velocidad y floats de mayor precisión en las operaciones numéricamente sensibles. La aceleración típica es de 2-3x. |
| Escalado de pérdida | "Prevenir el underflow del gradiente" | Multiplicar la pérdida por una constante grande antes de la retropropagación para que los gradientes permanezcan dentro del rango representable de float16, y luego dividir entre la misma constante antes de las actualizaciones de pesos. |
| bfloat16 | "Brain floating point" | El formato de 16 bits de Google con 8 bits de exponente (mismo rango que float32) y 7 bits de mantisa (menor precisión que float16). Preferido para entrenamiento. |
| Recorte de gradientes | "Limitar la norma del gradiente" | Escalar el vector de gradiente para que su norma no exceda un umbral. Evita que los gradientes explosivos arruinen los pesos. |
| NaN | "Not a Number" | Valor especial de float que proviene de operaciones indefinidas (0/0, inf-inf, sqrt(-1)). Se propaga a través de toda la aritmética posterior. |
| Inf | "Infinito" | Valor especial de float que proviene de overflow o de una división por cero. Puede combinarse para producir NaN (inf - inf, inf * 0). |
| Gradiente numérico | "Derivada a fuerza bruta" | Aproximar una derivada evaluando $f(x+h)$ y $f(x-h)$ y dividiendo por $2h$. Lento pero fiable para verificación. |

## Lecturas adicionales

- [What Every Computer Scientist Should Know About Floating-Point Arithmetic (Goldberg 1991)](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html) -- la referencia definitiva, densa pero completa
- [Mixed Precision Training (Micikevicius et al., 2018)](https://arxiv.org/abs/1710.03740) -- el paper de NVIDIA que introdujo el escalado de pérdida para el entrenamiento en float16
- [AMP: Automatic Mixed Precision (docs de PyTorch)](https://pytorch.org/docs/stable/amp.html) -- guía práctica de la precisión mixta en PyTorch
- [bfloat16 format (docs de Google Cloud TPU)](https://cloud.google.com/tpu/docs/bfloat16) -- por qué Google eligió este formato para las TPU
- [Kahan Summation (Wikipedia)](https://en.wikipedia.org/wiki/Kahan_summation_algorithm) -- algoritmo para reducir el error de redondeo en sumas de punto flotante