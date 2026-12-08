## Lo que elimina cada normalización

LayerNorm elimina la media y la escala de cada vector. RMSNorm elimina solo la escala. En la práctica, el flujo residual de un transformer tiene una media cercana a 0, así que el centrado aporta poco. RMSNorm ahorra una reducción sobre el vector y una sustracción por cada elemento.

## Por qué eps va dentro de la raíz cuadrada

$\sqrt{\sigma^2 + \epsilon}$ es como mínimo $\sqrt{\epsilon}$, así que un vector constante no provoca una división por 0. La LayerNorm de un vector constante da $\beta$, y la RMSNorm de un vector de ceros da 0.

## La diferencia con BatchNorm

BatchNorm normaliza cada característica sobre el eje del batch. LayerNorm y RMSNorm normalizan cada ejemplo sobre el eje de características. No necesitan estadísticas en movimiento, y actúan igual en entrenamiento y en inferencia. También funcionan con un batch de un solo token, que es el caso durante la generación.

## Hacia dónde va esto

La lección completa del transformer usa bloques pre-norm: `x + attention(norm(x))` y `x + ffn(norm(x))`. Llama, Mistral y Qwen usan RMSNorm con eps entre 1e-6 y 1e-5. La lección capstone construye la misma RMSNorm como un módulo con un `weight` aprendido.