## Por qué B empieza en cero

LoRA fija $A$ en valores aleatorios pequeños y $B$ en cero. El producto $BA$ es entonces cero, así que la primera propagación hacia delante da la salida del modelo base. El entrenamiento aleja la capa del comportamiento base paso a paso.

## Por qué la escala es alpha sobre r

La escala $\alpha / r$ mantiene el tamaño de la actualización más o menos constante cuando cambias el rango. Puedes probar varios rangos sin una nueva tasa de aprendizaje. Una elección común es $\alpha = 2r$.

## Por qué el conteo es pequeño

Una actualización completa de un peso de $4096 \times 4096$ tiene unos 16.8 millones de valores. Un adaptador de rango 8 tiene $8 \times (4096 + 4096) = 65536$ valores. Eso es el 0.4 por ciento del peso completo. El estado del optimizador es pequeño por la misma razón.

## Las formas en el código de la lección

La lección guarda $A$ como `(in_features, r)` y $B$ como `(r, out_features)`, y calcula `x @ A @ B`. Este problema usa las formas del artículo de LoRA: $A$ es `(r, in)` y $B$ es `(out, r)`. Las dos formas dan el mismo resultado. El código de la lección fusiona con `(A @ B).T`, que aquí equivale a `B @ A`.

## Cómo seguir

La lección también cuantiza el peso congelado a 4 bits. Eso es QLoRA. El adaptador se mantiene en precisión completa, y el paso de fusión desquantiza $W$ primero.