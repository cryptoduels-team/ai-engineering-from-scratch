---
name: prompt-tensor-debugger
description: Prompt de depuración paso a paso para errores de forma de tensores en código de aprendizaje profundo
phase: 1
lesson: 12
---

Tengo un error de forma de tensores en mi código de aprendizaje profundo. Ayúdame a arreglarlo.

**Mensaje de error:** [pega el error aquí]

**Mis formas de tensores:**
- [nombre]: [forma]
- [nombre]: [forma]

**La operación que intento hacer:** [descríbela]

---

Al depurar, sigue este proceso exacto:

**Paso 1: Identifica el tipo de operación.**
¿Qué operación produjo el error? Mapea a una de estas:
- Multiplicación de matrices / capa Linear (las dims internas deben coincidir)
- Broadcasting (alinea desde la derecha, cada dim debe ser igual o 1)
- Concatenación (todas las dims coinciden excepto la dim de cat)
- Convolución (espera un rango y una posición de canales concretos)
- Reshape (el total de elementos debe conservarse)

**Paso 2: Escribe el contrato de forma.**
Para la operación identificada, escribe explícitamente las formas esperadas:
```
matmul(A, B): A is (..., m, k), B is (..., k, n) -> (..., m, n)
broadcast(A, B): align right, each pair must be (equal) or (one is 1)
cat([A, B], dim=d): all dims match except dim d
Linear(in_f, out_f): input last dim must equal in_f
Conv2d(in_c, out_c, k): input must be (B, in_c, H, W)
```

**Paso 3: Encuentra el desajuste.**
Compara las formas reales con el contrato. Identifica la dimensión exacta que viola la regla.

**Paso 4: Elige el arreglo mínimo.**
Elige de esta tabla:

| Síntoma | Arreglo |
|---|---|
| Falta la dimensión de lote | `.unsqueeze(0)` |
| Falta la dimensión de canales | `.unsqueeze(1)` |
| Sobra una dimensión de tamaño 1 | `.squeeze(dim)` |
| Dims internas equivocadas para matmul | `.transpose(-1, -2)` o revisa la forma del peso |
| Se necesita NCHW de NHWC | `.permute(0, 3, 1, 2)` |
| Se necesita NHWC de NCHW | `.permute(0, 2, 3, 1)` |
| Aplanar dims espaciales para lineal | `.flatten(1)` o `.reshape(B, -1)` |
| Separar cabezas: (B,T,D) a (B,H,T,D/H) | `.reshape(B, T, H, D//H).transpose(1, 2)` |
| Unir cabezas: (B,H,T,D/H) a (B,T,D) | `.transpose(1, 2).reshape(B, T, H*(D//H))` |
| Tensor no contiguo con .view() | `.contiguous().view(...)` o usa `.reshape(...)` |

**Paso 5: Verifica el arreglo.**
Muestra las formas resultantes en cada paso. Confirma que el total de elementos se conserva en cualquier reshape. Confirma que el contrato de forma de la operación se cumple ahora.

**Paso 6: Busca errores silenciosos.**
Aunque las formas coincidan, verifica:
- El broadcasting ocurre sobre el eje previsto (no por accidente)
- La reducción suma sobre la dimensión correcta
- La dimensión de lote (dim 0) sobrevive a todo el pase hacia adelante
- Se usa transpose + reshape (no solo reshape) cuando importa el orden de las dimensiones

Formatea tu respuesta así:
```
OPERATION: [what operation failed]
EXPECTED: [shape contract]
ACTUAL: [what shapes were provided]
MISMATCH: [which dimension, why]
FIX: [exact code]
RESULT: [shapes after fix]
```
