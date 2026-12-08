## Off policy y on policy

Q-learning usa el max sobre las acciones siguientes. Así aprende los valores de la política codiciosa (greedy), mientras el agente explora con otra política. Este es un método off policy. SARSA usa la acción siguiente de la política que se ejecuta. Así aprende los valores de la propia política epsilon-greedy. En cliff walking, SARSA aprende un camino más seguro porque sus valores incluyen el costo de los pasos aleatorios.

## Por qué importa la regla terminal

Un estado terminal no tiene futuro. Si el objetivo suma $\gamma \max Q[s']$ en un paso terminal, los valores cerca de la meta toman los valores de un estado del que el agente nunca sale. Los valores entonces crecen o derivan y la política puede entrar en un bucle.

## Por qué importa el orden de los sorteos aleatorios

Una ejecución con semilla da el mismo resultado solo cuando cada llamada usa el generador en el mismo orden. Un segundo sorteo en cada llamada cambia todas las acciones posteriores. Las comprobaciones comparan tus acciones con las acciones del orden indicado.

## Hacia dónde va esto

DQN reemplaza la tabla con una red y usa el mismo objetivo de Q-learning. Añade una red objetivo y un buffer de repetición (replay) para mantener el objetivo estable.