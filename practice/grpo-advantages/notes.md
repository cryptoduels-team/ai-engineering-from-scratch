## Por qué una línea base por grupo

PPO resta una estimación de valor para reducir la varianza del gradiente de la política, y necesita una segunda red para aprender ese valor. GRPO muestrea varias respuestas al mismo prompt y usa su recompensa media como línea base. La división por la desviación estándar del grupo pone los prompts fáciles y difíciles en la misma escala. Un grupo donde todas las respuestas reciben la misma recompensa tiene ventaja cero y no da gradiente.

## Por qué el estimador k3

La KL exacta necesita una suma sobre todo el vocabulario en cada posición. El estimador k3 solo necesita las probabilidades logarítmicas de los tokens muestreados. Nunca es negativo, porque $x - \log x - 1 \ge 0$ para $x > 0$. Su media sobre tokens muestreados de $\pi_\theta$ es la divergencia KL exacta, así que es insesgado. El artículo pone esta penalización en la pérdida y no en la recompensa.

## Qué hace el clip

Cuando $A > 0$, la ganancia se detiene en una razón de $1 + \epsilon$. Cuando $A < 0$, la pérdida se detiene en $1 - \epsilon$. El mínimo conserva el término pesimista, así que un lote no puede mover la política lejos de la política que la muestreó.

## Hacia dónde va esto

La lección ejecuta GRPO sobre un bandito verificador pequeño. La lección de AI constitucional en la fase 10 usa la misma ventaja para modelos de lenguaje. Algunas variantes posteriores promedian sobre todos los tokens del grupo en lugar de cada respuesta, lo que cambia el peso de las respuestas largas.