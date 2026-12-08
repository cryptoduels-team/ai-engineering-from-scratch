## Por qué funciona GAE

El error TD $\delta_t$ es una estimación de advantage con baja varianza y un sesgo del critic. El return descontado completo menos $V_t$ no tiene sesgo del critic pero tiene alta varianza. GAE es la suma $\sum_l (\gamma \lambda)^l \delta_{t+l}$. Los deltas telescopian, así que $\lambda = 1$ da el return descontado menos el valor, y $\lambda = 0$ da el error TD. La lección usa $\lambda = 0.95$, el valor por defecto común.

## Los dos lugares donde actúa done

El flag de done actúa dos veces. Elimina el valor siguiente del error TD, porque un episodio terminado no tiene estado siguiente. También detiene la recursión, porque la advantage del siguiente episodio no pertenece a este. Los mutantes `bootstrap_through_done` y `no_cut_in_recursion` se olvidan cada uno de uno de los dos.

## El valor de bootstrap

El código de la lección usa 0 después del último paso del rollout. Eso es correcto cuando el rollout termina en un final de episodio. Cuando el rollout se detiene a mitad de un episodio, el valor del critic del estado siguiente llena las recompensas futuras faltantes. Este problema pasa ese valor como `values[T]`. La versión de la lección es el mismo código con `values[T] = 0`.

## Hacia dónde va esto

PPO en la siguiente lección llama la misma función en cada rollout. Luego normaliza las advantages por minibatch y usa los returns como targets de la pérdida de valor. El problema de la pérdida de clip de PPO toma estas advantages como entrada.