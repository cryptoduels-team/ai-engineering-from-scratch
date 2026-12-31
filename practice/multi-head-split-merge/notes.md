## Por qué la transposición es necesaria

numpy almacena un array en orden row-major. Un reshape conserva ese orden y solo cambia cómo se agrupan los números. El reshape de `(B, T, D)` a `(B, T, H, d_head)` es seguro, porque solo corta el último eje en bloques. Un reshape directo a `(B, H, T, d_head)` agrupa los números de varios tokens en una misma cabeza. La forma es correcta, pero cada cabeza mezcla entonces tokens con características. La transposición mueve el eje de cabezas sin cambiar ningún valor.

## Por qué las cabezas usan columnas contiguas

Cualquier asignación fija de columnas a cabezas da un modelo equivalente, porque las matrices de proyección pueden aprender cualquier orden. El diseño por bloques es la convención de la lección y de la mayoría de las librerías. Importa cuando cargas pesos entrenados: una disposición en memoria con saltos lee los pesos entrenados en el orden equivocado.

## El costo de más cabezas

El número de parámetros no cambia con `H`. Cada cabeza tiene un `d_head` menor, y la escala $\sqrt{d_{head}}$ cambia con él. El tensor de pesos tiene forma `(B, H, T, T)`, así que la memoria para los pesos crece con el número de cabezas.

## Cómo seguir

La atención con consultas agrupadas, en la misma lección, divide `K` y `V` en menos cabezas que `Q` y las repite. La lección de la caché KV guarda las claves y valores divididos, un bloque por cabeza.