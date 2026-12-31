# Los nueve tipos de figura

Cada figura tiene un tipo. Elige el tipo a partir de la afirmación y después usa la disposición de abajo. Todas las coordenadas van en unidades del viewBox con ancho 640. Mantén el contenido entre x 20 y x 620.

| Tipo | Úsalo para |
|---|---|
| `sequence` | partes sobre líneas de vida, el tiempo corre hacia abajo, intercambios numerados |
| `structure` | la anatomía de un registro, objeto o esquema |
| `flow` | etapas por las que pasan los datos, con quién escribe y quién lee |
| `comparison` | dos respuestas a una misma pregunta, en paralelo |
| `timeline` | pistas sobre un eje numerado, como la secuencia de commits o el tiempo |
| `tree` | propiedad, contención o delegación |
| `state` | una máquina de estados con sus transiciones |
| `decision` | dónde falla algo y qué significa cada resultado |
| `layers` | una pila de capas con las partes que posee cada una |

## sequence

- Cajas de parte arriba: y 8 a 10, alto 30 a 40, centradas en la x de la línea de vida.
- Cuatro carriles: centros cerca de x 118, 262, 406, 556, ancho de caja 112. Siete carriles: centros en `52 + i × 89`, ancho de caja 86, título 11, relleno 3.
- Líneas de vida desde el fondo de la caja hasta `H − 8`.
- Filas cada 44 o 46 unidades, la primera fila en y 76 a 84.
- Un círculo de paso en x 16 a 24 en cada fila. Numera las filas en el orden de la captura.
- Cada flecha es horizontal. La etiqueta va 6 unidades encima de la línea y la nota 15 unidades debajo.
- Altura: aproximadamente `first row + rows × 44 + 30`. Ocho filas caben en 430. Diez filas caben en 540.

## structure

- Una caja de encabezado en el tono del registro, alto 28, con el nombre del registro alineado a la izquierda.
- Una fila por campo, alto 28, relleno paper, trazo panel-edge.
- Nombre de campo en x 32, tamaño 12, ink-soft. Valor en x 150, tamaño 12, ink.
- Notas a la derecha en x 380, tamaño 11 serif.
- Una regla corta de x 350 a x 372 en el tono del registro une cada nota con su fila.
- Dos rótulos: el registro a la izquierda en x 20, «para qué sirve cada campo» en x 380.
- Seis campos caben en una altura de 226.

## flow

- Rótulos a lo ancho de la parte superior: quién escribe, las etapas, quién lee.
- Escritores en una columna a la izquierda (x 20, ancho 130, alto 38, separados 46 unidades).
- Las etapas dentro de un rect contenedor en el tono duradero, cada caja de etapa de 72 de ancho con 10 unidades entre cajas.
- Lectores en una columna a la derecha (x 530, ancho 90).
- Los escritores se unen a la cola con trazados `call`. Los lectores toman tramas con trazados `event`. Los efectos debajo de la cola vuelven con una flecha `effect`.

## comparison

- Dos columnas: izquierda en x 20, derecha en x 336, cada una de 284 de ancho.
- Una regla vertical discontinua en x 320 entre ellas.
- Los rótulos nombran las dos respuestas: `A · <first answer>` y `B · <second answer>`.
- El mismo número de filas en cada columna, separadas 70 unidades, cajas de alto 44.
- Compara dos comportamientos del tema. Nunca compares con una versión anterior.

## timeline

- Un rótulo por pista en x 20.
- Barras de 12 unidades de alto. Barras sólidas en la tinta del tono para el trabajo, barras rayadas para la espera, barras de contorno discontinuo para el trabajo reanudado o planificado.
- Una regla de eje de x 60 a x 620, con una marca de 8 unidades de alto cada 40 unidades.
- Un número en tamaño 11 debajo de cada marca.
- Un rótulo debajo del eje nombra la unidad, como `Commit seq`.
- Un evento que cruza todas las pistas es una regla vertical discontinua con una etiqueta en negrita encima, ancho 1.4.

## tree

- La caja raíz centrada arriba (x 230, ancho 180).
- Hijos en una fila 94 unidades más abajo, cajas de 180 de ancho y 44 de alto, en x 20, 230 y 440.
- Las aristas son trazados ortogonales en ink-mute sin punta de flecha: hacia abajo desde el padre, en horizontal y hacia abajo hasta el hijo.
- Una etiqueta serif corta, como `owns`, nombra la relación una sola vez.

## state

- Estados vivos a la izquierda, estados terminales en una columna a la derecha (x 470, ancho 150).
- Un rótulo `Terminal` sobre la columna terminal.
- Todas las transiciones usan el estilo `state` (ámbar discontinuo).
- Las ramas salen por una única x de unión, como x 380 o x 430, y después giran hacia cada destino.
- Los estados terminales tienen borde doble. Los estados interrumpidos tienen borde discontinuo.
- Las etiquetas de transición son 11 serif en ink-soft, junto a la línea, nunca encima.
- Una línea serif al pie explica los bordes: `double border: terminal · dashed border: interrupted`.

## decision

- Fases en una fila a lo largo de la parte superior, 110 de ancho, separadas 120 unidades, empezando en x 20.
- Resultados en una fila debajo, alrededor de y 118.
- Resultados seguros en teal. Resultados desconocidos o inseguros en rose.
- Flechas `call` de cada fase a su resultado, flechas `fail` donde falla la fase.
- Una última fila dice qué hacer a continuación para cada resultado, unida con flechas `reply`.

## layers

- Un rótulo por capa en x 20, después la caja o el contenedor de la capa debajo.
- Pila principal de 440 de ancho (x 20 a x 460). Opciones o complementos en una columna a la derecha en x 480, ancho 140, unidos con reglas discontinuas.
- Componentes dentro de una capa: cajas de 98 de ancho, separadas 106 unidades.
- Las flechas `call` bajan desde el anfitrión. Las flechas `write` bajan hacia el almacenamiento. Una etiqueta nombra la regla, como `every change is a commit`.

## Figura 0.1

La primera figura de un conjunto enseña la gramática. Dibújala como un `sequence` con las partes reales del tema. Dale a cada fila un estilo de flecha y una nota que nombre el estilo, como `a failure · dashed rose`. Incluye cada estilo de flecha que use el conjunto.
