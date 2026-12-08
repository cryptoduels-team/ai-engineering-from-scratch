## Hint 1

Usa `axis=-1` y `keepdims=True` para la media y la desviación estándar de cada grupo. `np.std` divide por $G$ de forma predeterminada, que es lo que pide la tarea.

## Hint 2

En el dominio logarítmico, la razón $\pi_{ref} / \pi_\theta$ es `exp(ref_logp - logp)`. El logaritmo de esa razón es `ref_logp - logp`.

## Hint 3

Dale a las ventajas un eje de tokens con `advantages[:, None]`, para que se difundan sobre `L`. Calcula el surrogate sin clip y el con clip, y toma `np.minimum`.

## Hint 4

Convierte la máscara a float. Multiplica los valores por token por ella, suma sobre el eje 1, y divide entre el número de tokens válidos de cada respuesta. Luego toma la media sobre las respuestas.