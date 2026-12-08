## Por qué senos y cosenos

El par $i$ es un punto en el círculo unitario en el ángulo $p \, \omega_i$, con $\omega_i = \text{base}^{-2i/d}$. Un desplazamiento de $k$ posiciones gira cada punto en $k \, \omega_i$. Este giro es el mismo para todo $p$. Así, una aplicación lineal puede mover del código de la posición $p$ al código de la posición $p + k$. El modelo puede aprender desplazamientos relativos a partir de códigos absolutos.

## Por qué muchas frecuencias

El primer par gira una vez en unas 6 posiciones. Los últimos pares giran muy despacio. Los pares rápidos separan a los vecinos. Los pares lentos separan posiciones que están lejos. Entre todas, las columnas le dan a cada posición un código diferente.

## El límite

La tabla es fija y el modelo solo ve las posiciones de sus datos de entrenamiento. Con una longitud más larga, el modelo ve códigos que no aprendió. RoPE pone los mismos senos y cosenos en una rotación de las queries y los keys, y la puntuación entonces depende solo de la diferencia. Los modelos actuales usan RoPE por esta razón.

## Hacia dónde va esto

El problema de RoPE usa las mismas frecuencias $\text{base}^{-2i/d}$. La lección completa del transformer suma esta tabla a los embeddings antes del primer bloque.