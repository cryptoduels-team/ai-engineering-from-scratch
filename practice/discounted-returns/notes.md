## Por qué funciona la retropropagación

El retorno obedece $G_t = r_t + \gamma G_{t+1}$. Un pase del final al inicio calcula todos los returns en tiempo $O(T)$. Una suma desde cero para cada paso toma tiempo $O(T^2)$.

## Por qué el reset va antes de la suma

En un paso de done, el episodio termina después de la recompensa. La recompensa del paso de done es parte de su propio return. Las recompensas después de él pertenecen al siguiente episodio. Así que el valor acumulado va a 0 primero, y luego entra la recompensa del paso de done. El mutante que resetea después de guardar corta el episodio equivocado.

## Truncamiento

Este problema trata el final del lote como el final de un episodio. Un rollout real a menudo se detiene a mitad de un episodio. Entonces la suma se pierde las recompensas futuras. Las lecciones de actor critic y PPO arreglan esto con un valor de bootstrap del critic. El problema de generalized advantage estimation lo usa.

## Por qué normalizar

Los returns pueden ser grandes y cambiar de escala durante el entrenamiento. La lección de REINFORCE los escala a media 0 y desviación estándar 1 a lo largo del lote antes del paso de gradiente. Esto mantiene estable el tamaño del paso. Los mismos returns `normalize` aparecen en las lecciones de actor critic y PPO, donde actúan sobre las advantages.