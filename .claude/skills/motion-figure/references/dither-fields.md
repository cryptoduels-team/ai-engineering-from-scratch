# Campos de dither

Un campo de dither es una banda de píxeles en movimiento dibujada con dither ordenado. Usa solo tres colores de la página: el papel, el acento y la tinta. Úsalo como cabecera de página o encima de una sección. Añade movimiento lento a una página a bajo coste y usa solo los colores del curso. `templates/dither.js` es un script completo.

## Cómo dibuja

1. Un shader de fragmentos WebGL calcula un valor de 0 a 1 para cada píxel. El valor sale de uno de cuatro movimientos.
2. El shader compara el valor con un umbral de una matriz Bayer de 8 por 8 en ese píxel.
3. Por debajo de 0.7, el píxel es el acento donde el valor supera el umbral, y el papel en el resto. Por encima de 0.7, el píxel es la tinta donde el valor escalado supera el umbral, y el acento en el resto.
4. El canvas dibuja a la mitad o a un tercio del tamaño del elemento, con `image-rendering: pixelated`. Cada punto se ve entonces como un cuadrado nítido de 2 px o 3 px.

## Los cuatro movimientos

| Modo | Nombre | Qué se mueve |
|---|---|---|
| 0 | campo de ruido | Ruido fractal que se desplaza despacio hacia la derecha |
| 1 | ondulación | Anillos que se extienden desde un punto cerca de la derecha de la banda |
| 2 | ola | Una onda seno diagonal mezclada con ruido a la deriva |
| 3 | barrido | Un borde brillante que se mueve de derecha a izquierda sobre el ruido |

El script hace un hash del atributo `data-seed` con FNV-1a. El hash elige el modo (hash módulo 4) y desplaza el ruido, así una semilla dibuja siempre la misma banda. Fija `data-mode` para forzar un modo.

## Marcado

```html
<div class="dither" data-seed="skills" data-label="skills · 15 files" aria-hidden="true"></div>
<script src="dither.js" defer></script>
```

- `data-seed`: cualquier cadena. Usa la ruta o el slug de la página.
- `data-label`: opcional. Una pastilla mono pequeña en la esquina inferior izquierda.
- `data-mode`: opcional. 0, 1, 2 o 3.
- `data-px`: opcional. El tamaño de un punto en píxeles CSS. El valor por defecto es 2, y 3 por debajo de 600 px.
- Añade la clase `slim` para una banda de 60 px en lugar de 108 px.

## Reglas

1. Lee los tres colores de variables CSS: `--bg` para el papel, `--blueprint` para el acento y `--ink` para la tinta. Dale a cada uno un valor por defecto: `#fafaf5`, `#3553ff` y `#1a1a1a`.
2. Redibuja con colores nuevos cuando cambie el atributo `data-theme` en el elemento raíz. Usa un `MutationObserver`.
3. Dibuja a 30 fotogramas por segundo como máximo. Sáltate un fotograma si han pasado menos de 33 ms.
4. Dibuja solo mientras la banda es visible y la pestaña no está oculta. Usa `IntersectionObserver` y el evento `visibilitychange`.
5. Mueve un punto brillante suave al puntero en dispositivos que tienen hover. Empieza una ondulación al hacer clic que se desvanece un 4 por ciento por fotograma.
6. Con `prefers-reduced-motion: reduce`, dibuja un solo fotograma estático. Dibuja otra vez solo al mover el puntero, hacer clic, cambiar el tema o cambiar el tamaño.
7. Si WebGL no está disponible, muestra un rayado diagonal estático en los colores de acento y papel.
8. Si el shader no compila, oculta la banda. La página no debe mostrar un error.
9. Marca la banda con `aria-hidden="true"`. Es decoración y no guarda información.
10. Nunca pongas texto sobre el área con dither, salvo la pequeña pastilla de etiqueta, que tiene un fondo sólido.

## Barras con dither

La misma idea funciona en barras dentro de una figura. Un relleno de barra en el color de acento recibe un borde delantero con dither y una entrada escalonada.

- El borde son 16 a 24 px de puntos color papel sobre el final del relleno, en tres densidades: 22, 50 y 80 por ciento. El relleno se descompone entonces en puntos en su extremo.
- La entrada es un velo de puntos sobre el relleno que va de opaco a transparente en 4 pasos durante unos 520 ms, con `steps(4, end)`.
- Una pista gris detrás de un relleno puede mostrar un campo de puntos de tinta disperso al 28 por ciento.
- Para saltarte una consulta de color, pon un pseudoelemento al final del relleno y dale el color de la pista. Córtalo con una `mask` CSS de una teja Bayer de 8 por 8.
- Nunca pongas una etiqueta ni un valor sobre una parte de la barra con dither.
- Con movimiento reducido, muestra el estado final sin velo.

## Comprueba antes de terminar

- [ ] La banda dibuja la misma imagen para la misma semilla después de recargar.
- [ ] Los colores cambian al momento cuando cambias el tema.
- [ ] La banda deja de dibujar cuando la desplazas fuera de la vista. Comprueba el contador de fotogramas en `data-frames`.
- [ ] Con movimiento reducido, la banda es estática y completa.
- [ ] La página no tiene errores de consola con WebGL apagado.
- [ ] Ningún texto salvo la pastilla de etiqueta se apoya sobre los puntos.
