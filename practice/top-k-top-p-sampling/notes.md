## Por qué importa el orden de los pasos

Top-k no cambia cuando divides los logits por una temperatura positiva, porque el orden de los logits se queda igual. Top-p sí cambia. Una temperatura alta vuelve la distribución más plana, así que hacen falta más tokens para alcanzar la masa $p$. Por esto el paso de la temperatura va primero. La lección aplica la temperatura dentro del softmax antes del corte de top-p por la misma razón.

## El token que cruza p

La regla «suma acumulada $\ge p$» conserva el token que hace que la suma alcance $p$. Sin ese token, la masa conservada queda por debajo de $p$, y con un primer token grande el conjunto conservado puede quedar vacío. La lección usa la misma regla en `sample_top_p`.

## Sorteos exactos

`rng.choice` con probabilidades da la misma distribución, pero no los mismos sorteos para una semilla fija. El método de la CDF inversa con un `rng.random()` por sorteo es simple de testear, y los sorteos son los mismos en cada máquina.

## Hacia dónde va esto

La lección de speculative decoding muestrea de un modelo borrador y de un modelo objetivo con el mismo código de distribución. Las lecciones de serving aplican estos filtros en la GPU para un batch completo de filas a la vez.