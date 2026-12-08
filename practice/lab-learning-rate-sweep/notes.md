## Qué muestra el barrido

La pérdida final cae a medida que crece la tasa, de 1.29 en 0.001 a 0.0104 en 0.2. En 0.3 todas las ejecuciones explotan. El límite de la teoría es 0.2277, así que la mejor tasa en la cuadrícula es la tasa más grande por debajo del límite. Este es un resultado común: la mejor tasa constante está cerca del borde de la estabilidad.

## Por qué el límite es exacto aquí

La pérdida es una cuadrática en $w$. El descenso de gradiente mueve el error a lo largo de cada autovector de la hessiana por un factor de $1 - \eta \lambda_i$ por paso. Cuando $\eta > 2 / \lambda_{max}$, ese factor tiene una magnitud superior a 1 para el autovalor más grande, y el error crece en cada paso. La característica con escala 2 da el autovalor más grande, así que fija el límite para todos los pesos.

## La trampa

Un barrido que guarda `nan` para una ejecución divergente y luego llama a `np.argmin` reporta la tasa divergente como la mejor. Marca primero las ejecuciones divergentes. Una pérdida finita que termina por encima de su inicio también es una divergencia.

## Hacia dónde va esto

Una red neuronal no tiene una hessiana fija única, así que el límite se mueve durante el entrenamiento. Esa es una razón para el warmup y el decay en la lección de la programación de la tasa de aprendizaje, y la razón por la que el LR range test barre tasas durante una sola ejecución.