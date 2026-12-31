# El script en vivo

El script de construcción incrusta el kit, el modelo, un objeto de datos `D` y el script en vivo en un solo `<script>`. El script en vivo convierte los eventos del modelo en movimiento y mantiene la página en paso con el modelo.

## De eventos a compases

`beatsFor(sim)` convierte cada evento en una lista corta de compases. Un compás es una interpolación de campos de pose:

```js
{ d: 0.4, to: { head: -5 }, hot: ["head", "carriage"], start: (pose) => {}, event: 7 }
```

- La pose es un objeto plano de números: posición del carro, desplazamientos de brazos, contadores. Empieza cada ejecución desde `freshPose(config)`.
- `to` lista los campos de pose que mueve el compás. `start` fija los cambios discretos, como mostrar una tarjeta.
- `hot` lista los ids de elemento que el acento marca durante el compás.
- El primer compás de cada evento lleva `event`. Cuando empieza, las lecturas y la traza se actualizan a partir de ese evento.
- Los compases de viaje calculan su propio tiempo. La referencia usa `0.35 + distance / 150` segundos. El arranque usa `0.3 + distance / 90`.
- Suaviza con una curva cúbica de entrada y salida. Mantén cada compás entre 0.1 y 1.3 segundos.

## El bucle de fotogramas

```js
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
  if (state.playing) advance(dt * speed * (still.matches ? 40 : 1));
  const moving = stepExplode(dt);
  draw();
  frame = visible && (state.playing || moving) ? requestAnimationFrame(tick) : 0;
}
```

- `advance(dt)` recorre los compases y puede terminar varios compases cortos en un fotograma.
- El modo paso pone `stopAt` en el índice del siguiente evento. `advance` se detiene antes del primer compás de un evento posterior.
- El bucle se detiene cuando no se reproduce nada y nada rebota. Cualquier control llama a una función de activación que pide un fotograma.
- Un `IntersectionObserver` con `rootMargin: "120px 0px"` fija `visible`. Fuera de pantalla no corre ningún fotograma.

## draw()

1. Calcula un desplazamiento de mundo `T[id]` por elemento: el desplazamiento de explosión de su ensamblaje más cualquier desplazamiento de pose.
2. Fija `transform` en `K.translateAlong(P, T[id])`. Sáltate la escritura cuando la cadena no cambió.
3. Calcula `key + dot(T[id], V)` para cada elemento, donde `V` es la profundidad de un paso unitario por x, y y z.
4. Ordena por ese valor. Une los ids en una sola cadena. Reordena el DOM solo cuando la cadena cambió.
5. Reconstruye los trazados que cambian de forma: barras, agujas, manivelas. Guarda en caché las formas reconstruidas por un valor redondeado. La referencia redondea la apertura del cajón a 0.25 unidades.
6. Alterna `display` para las partes que aparecen y desaparecen, como las tarjetas.
7. Pon `data-hot` en los elementos `hot` del compás. Quítalo de todos los demás.
8. Redibuja las etiquetas en forma de píldora y las luces de estado a partir de la pose. Ver `colour-and-ink.md`.

## Un solo acento

El CSS enciende el acento para cualquier grupo con `data-hot`:

```css
[data-hot] .iso-edge { stroke: var(--anatomy-lit); }
[data-hot] .iso-top { fill: var(--anatomy-lit-top); }
[data-hot] .iso-shade { fill: var(--anatomy-lit-shade); }
[data-hot] .iso-face-text { fill: var(--anatomy-lit); }
```

Solo están calientes las partes que hacen el paso actual. Una parte apagada por la configuración se atenúa con menor opacidad, no se colorea.

## Controles

Cada control cambia la configuración o la vista, y después recarga la ejecución del modelo.

| Control | Acción |
|---|---|
| Run | Reproduce desde el compás actual. Sobre una ejecución terminada, recarga y reproduce |
| Step | Reproduce hasta el inicio del siguiente evento |
| Break | Carga la siguiente configuración de fallo en un orden fijo y reproduce |
| Repair | Carga `DEFAULTS` y reproduce |
| Explode | Lleva cada ensamblaje a su desplazamiento con un resorte. Pausa la ejecución |
| Reset | Ensambla, limpia la selección y carga `DEFAULTS` |
| Interruptores | `load(configFromForm())`. Sigue reproduciendo si ya había empezado una ejecución |

`load` llama a `simulate`, reconstruye los compases, reinicia la pose, sincroniza los interruptores, escribe la URL y redibuja.

La página de referencia también tiene botones de escenario y un selector de velocidad (0.5x, 1x, 2x, 4x). Añade un inspector de partes, un recorrido guiado de seis pasos y un botón de copiar enlace.

## Teclado y lectores de pantalla

- El escenario tiene `tabindex="0"` y un `aria-label` que lista las teclas.
- Espacio y Enter ejecutan o pausan. La flecha derecha avanza un paso. E explota. B rompe. R repara.
- Ignora las teclas cuando el objetivo del evento no es el escenario, para que los controles de formulario conserven sus teclas.
- Las pestañas usan las teclas de flecha y `aria-selected`.
- Un elemento `aria-live="polite"` anuncia el resultado al final de una ejecución.

## Movimiento reducido

- Cuando coincide `prefers-reduced-motion: reduce`, las ejecuciones avanzan 40 veces más rápido y el resorte de explosión salta a su destino.
- No reproduzcas automáticamente con movimiento reducido ni con `?still` en la URL.
- En otro caso, reproduce automáticamente una vez, 900 ms después de que el escenario sea visible al 35 %.

## Disposición

- Una pantalla a ancho de escritorio: una línea de cabecera, una barra de herramientas, el escenario y las lecturas. La rejilla de referencia es `250px minmax(0, 1fr) 350px` dentro de `height: 100svh` con `min-height: 700px`.
- El escenario toma el espacio libre. El SVG lo llena con `width: 100%` y `height: 100%`.
- Por debajo de 1100 px la rejilla pasa a una columna y la altura pasa a `auto`.
- Por debajo de 640 px las lecturas usan dos columnas. La página de referencia ensancha el SVG al 150 % dentro de una placa recortada, para que el banco llene la pantalla de un teléfono.
- Los botones miden al menos 44 px de alto.

## Mango de depuración

Expón el estado y unas pocas funciones en `window`, por ejemplo `window.__machine = { state, load, play, pause, step, seek, finish }`. El script de verificación usa `seek(n)` para detenerse en cualquier evento.
