## Hint 1

Recorre los pasos desde el último paso hasta el primer paso. El return de un paso necesita el return del paso siguiente.

## Hint 2

Mantén un valor acumulado `G`. En cada paso, asigna a `G` la recompensa más `gamma` veces `G`, y guárdalo.

## Hint 3

En la versión por batch, un flag de done en el paso `t` significa que ninguna recompensa después de `t` pertenece a este episodio. Pon el valor acumulado en 0 antes de sumar la recompensa del paso `t`.

## Hint 4

Para la normalización, `np.std` da por defecto la desviación estándar poblacional. Súmale `1e-8` para que returns iguales no dividan por 0.