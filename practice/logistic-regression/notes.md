## Por qué el gradiente es tan simple

La derivada de $\sigma(z)$ es $\sigma(z)(1 - \sigma(z))$. La derivada de la entropía cruzada respecto a $p$ tiene el mismo factor en el denominador. Los dos factores se cancelan, y el gradiente respecto a $z$ es simplemente $p - y$. Softmax con entropía cruzada tiene la misma propiedad para muchas clases.

## Las trampas numéricas

La lección recorta $p$ a $[10^{-15}, 1 - 10^{-15}]$ antes del log. Eso mantiene la pérdida finita, pero da un valor incorrecto para una respuesta segura pero errónea: la pérdida se detiene cerca de 34.5. La forma $\log(1 + e^z) - y z$ no necesita recorte y es exacta. `np.logaddexp` calcula el primer término sin desbordamiento. Los frameworks dan lo mismo bajo nombres como "BCE with logits".

## Por qué la pérdida baja en cada paso

La pérdida es convexa en $w$ y $b$, y su gradiente es suave. Con una tasa de aprendizaje pequeña en comparación con la curvatura, cada paso reduce la pérdida. Cuando las clases se separan por completo, los pesos crecen sin límite y la pérdida tiende a 0. La regularización detiene ese crecimiento.

## Hacia dónde va esto

Un clasificador de red neuronal con dos clases termina con la misma sigmoid y la misma pérdida. Las lecciones de aprendizaje profundo añaden capas ocultas antes de $z$, y la retropropagación parte del mismo $p - y$.