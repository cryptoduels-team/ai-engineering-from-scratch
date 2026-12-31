---
id: rope-relative-from-absolute
title: Absolute angles, relative distances
card: transformers
kind: concept
level: 2
roles: [inference-engineer, applied-ai-engineer]
rounds: [ml-depth, coding]
tags: [rope, positional-encoding, relative-position, rotation]
minutes: 8
lessons: [phases/07-transformers-deep-dive/04-positional-encoding]
manuals: []
practice: [rope]
cheatsheet: [positional-encoding]
related: [transformers/permutation-blind-attention]
updated: 2026-11-03
---

El esquema rotary rota cada consulta y cada clave por un ángulo proporcional a la posición absoluta del token. Sin embargo todos dicen que codifica posición relativa. Resuelve la contradicción aparente, y dime la única prueba unitaria que escribirías para probar la propiedad.

## Respuesta corta

La rotación actúa sobre pares de coordenadas con el ángulo `pos * theta_i`. Cuando una consulta de la posición m se encuentra con una clave de la posición n, el producto punto en cada par recoge `cos((m - n) * theta_i)`, de modo que solo sobrevive la brecha y las dos posiciones absolutas se cancelan. La prueba: rota dos vectores aleatorios en las posiciones (a, b) y de nuevo en (a + k, b + k), luego asegura que los dos productos punto concuerdan dentro del error de punto flotante.

## Respuesta completa

### La rotación

Para cada par de dimensiones (2i, 2i + 1) en una cabeza de ancho `d_head`:

```python
def apply_rope(x, pos, base=10000):
    d = len(x)
    out = list(x)
    for i in range(d // 2):
        theta = pos / (base ** (2 * i / d))
        c, s = math.cos(theta), math.sin(theta)
        a, b = x[2 * i], x[2 * i + 1]
        out[2 * i]     = a * c - b * s
        out[2 * i + 1] = a * s + b * c
    return out
```

Cada par es un punto en un plano, y la rotación lo gira por `pos * theta_i`. Los valores bajos de i giran rápido y los valores altos giran lento, porque `theta_i = base ** (-2i / d_head)`.

### Por qué el producto punto solo ve la brecha

Una rotación por el ángulo alpha seguida del producto punto con un vector rotado por el ángulo beta es igual al producto punto de los originales rotados por `alpha - beta`. Aplica la misma función a Q en la posición m y a K en la posición n, y cada par contribuye un factor que depende de `(m - n) * theta_i`. La puntuación depende de la distancia aunque la rotación estuviera llaveada por la posición absoluta. La atención obtiene posición relativa gratis, sin tabla y sin parámetros.

### Dónde aplica

La rotación aplica a Q y K después de su proyección y antes del matmul de puntuación. Nunca toca V, porque los valores portan contenido que no debe rotarse por posición, y nunca toca el embedding de entrada.

### Por qué ganó

Encaja en la atención sin un cambio a la arquitectura. Su `base` es una perilla limpia: escala y el modelo alcanza contextos más largos, que es así como una familia de modelos alcanzó un contexto de 128K desde 8K con esquemas de escala como la interpolación NTK-aware y YaRN.

### La prueba unitaria

```text
a, b = random vectors of width d_head   -> vectores aleatorios de ancho d_head
s1 = dot(apply_rope(a, pos_a), apply_rope(b, pos_b))
s2 = dot(apply_rope(a, pos_a + k), apply_rope(b, pos_b + k))
assert abs(s1 - s2) < tolerance
```

La propiedad es todo el punto del método. Si la prueba falla, la rotación se aplicó a solo un lado, o los dos lados usan pares o ángulos distintos. Un pase no prueba que el emparejamiento o los ángulos coincidan con la referencia: un emparejamiento equivocado consistente también pasa, así que compara también un vector rotado con un valor computado a mano.

## Seguimientos

- **Nivel 2:** ¿Por qué rotar Q y K pero no V? Esperado: la posición debería moldear la coincidencia entre tokens, no el contenido que se devuelve una vez que un token es escogido.
- **Nivel 3:** ¿Qué pasa en una posición que el modelo nunca vio en entrenamiento? Esperado: los pares de giro rápido alcanzan ángulos que el modelo nunca aprendió a leer; escalar la base o interpolar posiciones los trae de vuelta al rango entrenado.
- **Nivel 3:** ¿Cómo obtiene la atención con sesgo lineal la posición relativa sin ninguna rotación? Esperado: suma una penalización proporcional a `|i - j|` a las puntuaciones, una pendiente por cabeza.
- **Nivel 4:** ¿Por qué ayuda aumentar la base a un contexto más largo? Esperado: una base más grande baja cada frecuencia salvo el primer par, que siempre gira a un radián por posición, de modo que los pares de alta frecuencia no se aprietan en ángulos no vistos cuando el contexto crece; la regla NTK-aware re-escala la base por el factor de extensión elevado a `d / (d - 2)`.

## Respuestas equivocadas

- "RoPE suma un vector de posición al embedding." Rota las consultas y las claves dentro de la atención; el embedding queda intacto.
- "RoPE necesita una tabla del tamaño de la longitud máxima por ancho." Los ángulos vienen de una fórmula; no hay tabla y no hay parámetro.
- "Rota solo las claves y ahorra la mitad del trabajo." Entonces la puntuación depende de la posición absoluta de la clave, y la propiedad relativa se fue.

## Enseñado en

La [lección de codificación posicional](../../../phases/07-transformers-deep-dive/04-positional-encoding/) deriva la rotación y da la comprobación de distancia relativa como paso de construcción.