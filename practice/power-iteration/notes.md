## Por qué funciona

Escribe $v_0$ en la base de vectores propios: $v_0 = \sum_i c_i u_i$. Entonces $M^k v_0 = \sum_i c_i \lambda_i^k u_i$. El término con el $|\lambda_i|$ más grande crece más rápido. Tras la normalización, los demás términos se encogen por el factor $|\lambda_2 / \lambda_1|$ en cada paso. Una separación pequeña entre $|\lambda_1|$ y $|\lambda_2|$ da una convergencia lenta.

## El cociente de Rayleigh

El valor $v^T M v$ es la mejor estimación del valor propio para un vector unitario $v$. Su error es el cuadrado del error en $v$. Por esa razón, el valor propio suele ser correcto a 10 dígitos cuando el vector solo es correcto a 5 dígitos.

## Por qué una regla de signo

Cuando $u$ es un vector propio, $-u$ también lo es. Distintos vectores iniciales dan cualquier signo. Una regla fija hace que el resultado sea reproducible, así que las pruebas y los pasos posteriores pueden comparar vectores directamente. Librerías como scikit-learn usan una regla similar para las componentes de PCA.

## Hacia dónde va esto

La lección del SVD ejecuta la iteración de potencia sobre $A^T A$, luego elimina la componente encontrada y repite. PageRank es la iteración de potencia sobre una matriz de enlaces. El trabajo con modelos de lenguaje usa la misma idea para estimar la norma espectral de una matriz de pesos.