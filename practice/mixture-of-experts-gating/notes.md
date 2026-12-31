## Por qué la pérdida tiene dos factores

$f_i$ cuenta los tokens que el router realmente envía al expert $i$. Un conteo no tiene gradiente. $P_i$ es la probabilidad media del router, y sí tiene gradiente. El producto $f_i P_i$ deja que el conteo elija la dirección y que la probabilidad porte el gradiente. Un expert con muchos tokens recibe un $f_i$ grande, así que el gradiente empuja su probabilidad hacia abajo.

## Por qué el mínimo es 1

Cuando el reparto es uniforme, cada $f_i$ vale $1 / E$, y la pérdida es la suma de los $P_i$, que es 1. El factor $E$ mantiene este valor en 1 para cualquier número de expertos. El artículo escala la pérdida con un coeficiente pequeño, por ejemplo 0.01, y la suma a la pérdida principal.

## Las compuertas y los empates

Las compuertas usan solo los logits elegidos. Esto equivale al softmax completo dividido entre la masa de probabilidad de los experts elegidos. Una regla fija de desempate hace que el ruteo sea determinista. Sin ella, dos ejecuciones pueden enviar el mismo token a experts distintos.

## Cómo seguir

La lección reemplaza la pérdida auxiliar con un sesgo por expert que cambia solo la selección, como en DeepSeek-V3. El sesgo mueve la elección del top k, pero las compuertas siguen saliendo de los logits originales. La lección de DeepSeek-V3 en la fase 10 muestra este diseño a escala completa.