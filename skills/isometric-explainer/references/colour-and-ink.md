# Color y tinta

Este es el aire de toda página de máquina. El color muestra de qué está hecha cada parte. La tinta muestra su forma. El movimiento y el modelo se quedan igual. Solo cambia la pintura. `kit/ink.mjs` guarda el código. Este archivo dice cómo usarlo.

## El aire en una lista

- Papel cálido detrás del escenario: `#f2efe7` en claro, `#1f1c18` en oscuro.
- Color plano con tres tonos por material: claro, medio y oscuro. El tono de una cara sale de la dirección a la que mira. No hay degradados.
- Un color de cuerpo para las estaciones, elegido con las muestras. El carro u otro elemento móvil principal usa un segundo color para que destaque.
- Tinta azul marino oscura. Un contorno grueso alrededor de cada cuerpo principal, de unos 2.6 px. Las aristas internas son de 1.2 px, y las costuras y ranuras de unos 0.7 px en tinta suave.
- Una sombra proyectada plana, de borde duro y gris cálida sobre el banco, corta y unida a la parte que la proyecta. Nunca azul ni púrpura, y nunca desenfocada.
- Vidrio donde una estación muestra algo dentro: un tinte claro y una o dos vetas blancas.
- Luces de estado: verde cuando una estación terminó y rojo cuando falló o informó de un hueco.
- Etiquetas en forma de píldora con líneas guía, y un deslizador «Hand-drawn wobble».

## Materiales

`inkSolid(paths, style)` sustituye a `solidSvg`. Añade la clase `m-<material>` al sólido, y el CSS da a cada material sus tres tonos.

| Material | Úsalo para | Fíjalo con |
|---|---|---|
| `mid` | cuerpos de estación, el color de cuerpo | `tone: "mid"`, el valor por defecto de las cajas |
| `hi` | partes pequeñas y claras: cabezales, tejas, tarjetas, papel | `tone: "hi"` |
| `lo` | metal: bases, raíles, barras, carcasas de lámpara | `tone: "lo"` |
| `board` | la placa del banco y todo lo apagado | `material: "board"` |
| `ride` | el elemento móvil principal, en un segundo color | `material: "ride"` |
| `glass` | tapas y ventanas | `glassSvg(...)` |
| `lamp` | luces de estado | `material: "lamp"`, después `data-state="ok"` o `"bad"` en un padre |

El kit asigna las cuatro bandas de sombra de un sólido a tres tonos. La cara superior y la banda 3 reciben el tono claro, las bandas 2 y 1 reciben el tono medio, y la banda 0 recibe una mezcla de medio y oscuro. El tono oscuro a solas se lee como una línea de tinta, así que nunca se usa en una cara entera.

Una parte que un ajuste apaga conserva su forma y toma los colores del tablero: pon `data-off` en su grupo. No uses opacidad para esto. Las partes atenuadas dejan ver las que hay detrás y parecen de vidrio.

## Tinta

- Dibuja una silueta para cada cuerpo principal con `silhouetteSvg(points3, P)`. Pasa las ocho esquinas de una caja convexa. Un casco sobre una parte con un escalón o un hueco dibuja una línea recta falsa a través del hueco, así que dibuja un casco para la base y otro para el cuerpo.
- Pinta la silueta como el último hijo del elemento del cuerpo, para que las caras del propio cuerpo no la tapen.
- Las partes finas como barras y postes conservan la arista de 1.1 px. Deben verse finas.

## Sombras proyectadas

- `castShadowSvg(points3, P, z0)` empuja los puntos a lo largo de la luz hasta el plano `z0` y rellena su casco. La luz es fija: las sombras caen hacia el espectador y un poco a la izquierda.
- Dibuja todas las sombras en un solo elemento con un sesgo negativo grande, para que se pinten después del banco y antes que todo lo que se apoya en él.
- Una sombra por cuerpo. No proyectes sombras de partes altas y finas como los brazos: su sombra cae lejos de la base y se lee como un segundo objeto.
- El banco mismo puede proyectar una sombra sobre el papel de debajo.

## Vidrio

- `glassSvg(x0, y0, z0, x1, y1, z1, P)` dibuja una caja con tinte y dos vetas en su cara frontal.
- Dale al vidrio un sesgo de profundidad entre el contenido y cualquier cosa que se mueva por encima. El contenido se pinta primero, después el vidrio, después el elemento móvil.

## Luces de estado

- Pon una lámpara en cada estación, en la cara superior donde ningún brazo ni cabezal pase por delante. Comprueba el acercamiento 4x: una lámpara bajo un cabezal desaparece.
- El modelo decide el estado. Un compás pone `pose.lamps[station]` en `ok` o `bad`, y `draw()` lo copia a `data-state`. Un hueco cuenta como malo: un nombre desconocido, una elevación rechazada, un salto al medio de una instrucción.

## Etiquetas

- `pillSvg([x, y], dx, dy, text, on)` dibuja una píldora color crema con una línea guía hasta un punto de pantalla. Proyecta el ancla 3D con `K.iso` y suma el desplazamiento de explosión del ensamblaje, para que la línea guía se quede en la parte cuando la máquina explota.
- El ancla es la parte de trabajo, no el centro del cuerpo.
- Apunta las píldoras hacia fuera, al espacio libre por encima de la máquina. No deben tapar una parte móvil ni texto impreso. Las filas largas de estaciones necesitan dos o tres filas de píldoras: calcula la altura de cada píldora desde un punto fijo en el techo de la estación y escalona las filas por turnos.
- Apunta a 3 o 6 etiquetas. Un pipeline con más estaciones que eso puede tener una píldora por estación cuando las píldoras quedan en espacio despejado. Comprueba cada evento de una ejecución en los fotogramas del barrido.
- La píldora toma el color de acento mientras su estación está caliente.
- Dibuja las píldoras en un grupo `<g data-pills>` después de la capa ordenada por profundidad, y redibújalas cuando cambien su texto, su ancla proyectada o su estado caliente. El ancla se mueve cuando la máquina explota.
- Dale a la página un interruptor Labels y lee `?labels=0`. La clase `iso-nolabels` en la raíz las oculta.

## Controles de oscilación y color

- `wobbleFilter(id, scale)` devuelve un filtro de desplazamiento. Ponlo solo en la capa ordenada por profundidad, no en las píldoras, para que las etiquetas se vean nítidas.
- Un campo de rango fija la `scale` del elemento `[data-wobble]`. En 0, quita el filtro de la capa: el bucle de fotogramas sale más barato.
- Las muestras fijan `--body-l`, `--body-m` y `--body-d` en la figura. En modo oscuro, mezcla la muestra hacia el papel oscuro unos 0.38 con `blend()`, para que el color no deslumbre.

## Tema oscuro

- El mismo aire, con papel más oscuro y tinta clara. El bloque oscuro de `INK_CSS` cambia los tokens de papel, tinta, metal, cerámica, tablero, vidrio y sombra.
- Comprueba el contraste de la tinta contra el tono de cuerpo más oscuro, y del texto de la píldora contra la píldora.

## La idea principal

Pon una línea corta debajo de la figura que empiece por «The big idea» y diga el punto de la máquina en palabras llanas. Es copia, no un pie de figura sobre el escenario.
