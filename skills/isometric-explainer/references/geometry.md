# Geometría

Toda la geometría se construye una vez en Node con el script de construcción. El navegador solo mueve grupos, alterna su visibilidad y reconstruye unos pocos trazados.

## Unidades de mundo y ejes

- x va de izquierda a derecha a lo largo del banco, y va del fondo al espectador, z va hacia arriba.
- Una unidad de mundo es una unidad del diseño, no un píxel. La placa del banco de referencia mide 398 por 292 unidades. El banco del arranque mide 144 por 68.
- Mantén la superficie del banco en z = 0. Las estaciones se apoyan en ella. La placa y sus patas van por debajo de cero.

## Cámara

```js
const P = k.fitProjection(points, W, H, { pad: 26, azimuth: 60 });
```

- La elevación es de 30 grados, el valor por defecto del kit. No la cambies por parte.
- El acimut fija qué caras se ven. A 60 grados, las caras hacia +y llevan 0.87 de la vista y las caras hacia +x llevan 0.5. Pon las caras de trabajo en las caras +y.
- `points` debe incluir las esquinas de la placa y los puntos más altos de la pose explotada. Si dejas fuera la pose explotada, las partes explotadas salen del escenario.
- La página de referencia usa un viewBox de 960 por 640. El arranque usa 720 por 440.

## Lista de partes

Escribe la lista antes de cualquier código. Una fila por parte:

| id | ensamblaje | planta (x, y, w, d) | z0 a z1 | tono | movimientos |
|---|---|---|---|---|---|
| `cache` | cache | -26, -30, 20, 18 | 0 a 10 | mid | no |
| `probe` | cache | -19, -3, 6, 6 | 18 a 25 | hi | z, -2.5 en la búsqueda |
| `bin0` | cache | -21, -27, 10, 0.8 | 10 a 17 | hi | se muestra cuando hay algo almacenado |

El ensamblaje decide el vector de explosión y la etiqueta en forma de píldora que se ilumina con la parte.

## Funciones del kit que usarás

De `kit/iso-kit.mjs`:

| Función | Hace |
|---|---|
| `fitProjection(points, W, H, opts)` | La proyección `P` |
| `iso(p, P)`, `depthOf(p, P)` | Punto de pantalla y profundidad de un punto de mundo |
| `slabOf(plan, z, h, P, steps, bevel)` | Una caja redondeada. `plan` es `{ x, y, w, d, r }` |
| `cylinder(cx, cy, r, z, h, P, steps)` | Un cilindro vertical |
| `extrude(ring, z, h, P, opts)` | Cualquier polígono de planta extruido hacia arriba |
| `solidSvg(paths, { tone, crease, lit, inner })` | Relleno, cuatro bandas de sombra, tapa, pliegue y contorno |
| `lineSvg(d, { tone, free, dotted, dashed })` | Una línea con un tono |
| `lineOnTop(a, b, z, P)`, `segment(a, b, P)`, `ring(cx, cy, r, z, P)` | Trazados de línea sobre una cara superior o en el espacio |
| `radialTicks`, `topTicks`, `knurl`, `sideSeam`, `dotGrid` | Marcas de dial, marcas de regla, textura de agarre, costuras, perforación |
| `topMatrix(at, z, P)`, `sideMatrix(at, z, P, face)`, `faceTextSvg(m, text, opts)` | Texto grabado en una cara |
| `haloOf(plan, z, h, P)` | Una sombra suave bajo una estación |
| `translateAlong(P, [dx, dy, dz])` | El `translate` de SVG para un desplazamiento de mundo |
| `figureSvg`, `plateHtml`, `ISO_CSS` | La raíz del SVG, el marco de placa de la esquina y los estilos base |

De `kit/lathe.mjs`: `frameAlong`, `disc`, `ribsOf`, `dotsOf`, `circleOf`, `spokesOf` y `viewOf` construyen tambores, rodillos, barras y puertos en cualquier eje. De `kit/tube.mjs`: `tubePieces` y `tubeSvg` construyen tubos doblados que se dividen en piezas ordenadas por profundidad.

## Sombreado y tonos

- `inkSolid` (de `kit/ink.mjs`) pinta cada sólido en tres tonos planos de su material, una tapa iluminada y un contorno de tinta. Ver `colour-and-ink.md` para los materiales y las reglas de tono.
- Una cara lateral extruida recibe la banda `floor(4 * (n . l + 1) / 2)`. Aquí `n` es la normal de la cara en planta y `l` es `(-sin A, cos A)`. El CSS de tinta asigna las cuatro bandas a tres tonos.
- Los cuerpos de torno usan una luz elevada y límites de banda de 0, 0.2, 0.42 y 0.62.
- Pesos de contorno: unos 2.6 px para la silueta de un cuerpo, 1.1 px para las aristas, 0.7 px para las costuras. Usa `silhouetteSvg` para la línea gruesa.
- Los tokens salen de variables CSS, así funcionan los dos temas. `INK_CSS` guarda los tokens de papel, tinta, material y sombra para claro y oscuro.
- El acento es `--anatomy-lit`. La parte activa recibe el acento en su cara superior y en sus aristas, y su píldora toma el color de acento. Nada más en el escenario usa el acento.
- Las sombras proyectadas sustituyen al halo desenfocado: `castShadowSvg` para cada cuerpo, dibujado en un solo elemento bajo.

## Elementos y claves de profundidad

Cada parte se convierte en un elemento: `{ id, asm, key, svg }`. La clave es la profundidad de un punto de referencia más un sesgo.

```js
const depth = (p) => k.depthOf(p, P);   // (x cosA + y sinA) cosE + z sinE
put("probe", "cache", [-16, 0, 20], svg, 6);
```

- Elige el punto de referencia en el centro visible de la parte.
- Las claves mayores se pintan después, así que aparecen delante.
- Dale a la placa base un sesgo de unos -1000 y a la vía unos -500, para que siempre se pinten primero.
- Una parte que se apoya encima de otra necesita un sesgo positivo. En el arranque, una tarjeta sobre la tapa de la caché tenía una clave menor que el cuerpo de la caché. Quedaba oculta hasta que recibió un sesgo de 3.
- Un cabezal que sobresale por encima de un carro recibe un sesgo de 6 a 20, para que se pinte sobre las tarjetas de debajo.

## Etiquetas

Cada estación recibe una etiqueta en forma de píldora con una línea guía hasta su parte de trabajo. Las píldoras sustituyen a las placas grabadas.

```js
const roof = at([XS[asm], backY, roofZ])[1] - [62, 38, 14][i % 3];
LABELS.push({ asm, at: anchor, dx: 0, dy: Math.round(roof - at(anchor)[1]) });
```

- Ancla la línea guía en la parte que hace el trabajo: la cama de decodificación, la pila de IR, los pines de tipo.
- Pon las píldoras en espacio libre sobre la máquina, en dos o tres filas alternas, para que las vecinas no se toquen. El bucle de verificación comprueba el solape en cada fotograma.
- Las píldoras se mueven con su ensamblaje en la vista explotada, porque el script en vivo añade el desplazamiento de explosión al ancla.
- `colour-and-ink.md` tiene las reglas de etiquetas, el interruptor Labels y `?labels=0`.

## Líneas

- Cada línea termina en un sólido, en otra línea o en un eje.
- Un puntero que empieza en un eje y acaba en espacio libre lleva `data-free="end"`. Un puntero dibujado desde su punta usa `data-free="start"`.
- Las barras entre un brazo fijo y un cabezal móvil son líneas que el script en vivo reconstruye cada fotograma. Ambos extremos se apoyan en sólidos en cada pose.

## Explosión

Dale a cada ensamblaje un vector de desplazamiento en unidades de mundo. Los vectores de referencia van de `[0, 6, 44]` para el controlador a `[-50, -14, 16]` para el tambor de memoria. Base, vía y núcleo se quedan en cero. Las partes ocultas dentro de una carcasa, como un tambor, aparecen con un fundido a medida que la carcasa se levanta.
