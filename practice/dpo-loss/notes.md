## Por qué la política es un modelo de reward

El objetivo de RLHF tiene un óptimo de forma cerrada: $\pi^*(y \mid x) \propto \pi_{ref}(y \mid x) \exp(r(x, y) / \beta)$. Resuélvelo para $r$ y obtienes $r = \beta \log(\pi^* / \pi_{ref})$ más un término que depende solo del prompt. El modelo de preferencias de Bradley y Terry usa solo la diferencia de dos rewards para el mismo prompt, así que ese término se cancela. El resultado es una pérdida solo sobre la política.

## Qué hace el gradiente

El gradiente empuja hacia arriba la log-probabilidad del preferido y hacia abajo la del rechazado. El peso es $\sigma(-z) = \sigma(r_l - r_w)$. Un par que el modelo ya clasifica bien recibe un peso pequeño. Un par que el modelo clasifica mal recibe un peso cercano a 1. El paper muestra que este peso es lo que mantiene DPO estable. Sin él, el modelo pierde calidad.

## La trampa numérica

La lección suma `1e-8` dentro del log. Eso limita la pérdida de un par muy malo en aproximadamente 18.4 y hace que la pérdida de un par muy bueno sea de aproximadamente `1e-8`, no 0. `np.logaddexp` da el valor exacto en ambas direcciones.

## El papel de beta

Una $\beta$ pequeña permite que la política se aleje mucho de la referencia antes de que la pérdida sature. Una $\beta$ grande hace que la pérdida sea sensible a cambios pequeños en el log-ratio. La lección mide esto en su análisis de sensibilidad de beta.

## Hacia dónde va esto

La fase sobre alignment cubre las variantes de DPO, como IPO, KTO y SimPO. Cada una cambia la función del margen o elimina el modelo de referencia.