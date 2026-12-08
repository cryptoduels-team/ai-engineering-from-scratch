## Por qué GQA ahorra memoria

En inferencia, el modelo conserva las claves y los valores de cada token anterior en una caché. El tamaño de la caché es proporcional al número de cabezales de clave y valor. GQA mantiene $G$ cabezales en lugar de $H$, así que la caché es $H / G$ veces más pequeña. Llama 3 70B usa 64 cabezales de consulta y 8 grupos, así que su caché es 8 veces más pequeña que la del mismo modelo con atención multi-cabeza completa.

## Por qué no siempre un grupo

La atención multi-query ($G = 1$) da la caché más pequeña. El artículo muestra que también pierde calidad y puede hacer el entrenamiento menos estable. Un número pequeño de grupos da la mayor parte de la velocidad de la atención multi-query y una calidad cercana a la de la atención multi-cabeza.

## Uptraining

El artículo no entrena modelos GQA desde el inicio. Toma un checkpoint multi-cabeza, hace mean-pooling de los cabezales de clave y valor de cada grupo, y entrena durante aproximadamente el 5 por ciento de los pasos originales. El artículo compara mean pooling con otros métodos, como el primer cabezal de cada grupo, y mean pooling funciona mejor.

## Hacia dónde va esto

La lección de la caché KV almacena solo los $G$ grupos y los repite en tiempo de atención. La lección sobre arquitecturas de modelos abiertos lista los valores de $H$ y $G$ que usan los modelos actuales.