# Figuras de mecanismo

Una figura de mecanismo es un panel interactivo pequeño que muestra cómo funciona un sistema. El lector lo maneja con un solo control, mira cambiar el contenido con nombre y lee un veredicto que la figura calcula. Usa este nivel para una página independiente, una demostración de README, una página de producto o un ensayo. Dentro de una lección, usa primero el nivel de figura de lección.

## Nombres reales

Muestra las partes con nombre del sistema real. No dibujes cajas abstractas.

| Tema | Figura débil | Figura sólida |
|---|---|---|
| Ventana de contexto | Barras grises que crecen | Un panel titulado `CONTEXT WINDOW` con filas con nombre como `tool: test output 21k` y `goal: fix auth 2k`, una clave de colores y recuentos de tokens alineados a la derecha |
| Balanceador de carga | Tres cajas y dos flechas | Clientes con nombre, un balanceador, un grupo de réplicas, paquetes que se mueven y una réplica que el lector puede detener |
| Archivo de reglas | Una lista de viñetas | El archivo real, con reglas que aparecen de una en una y un comentario en cada regla que nombra el incidente del que salió |
| Flota de agentes | Un número | Una rejilla de cuadrados de agente, con N en ejecución y el resto en cola |

Si el borrador muestra cajas genéricas, bórralo. Dibuja las partes reales con sus nombres reales.

## Figuras rechazadas

No hagas estas. Cada una se hizo, se revisó y se retiró.

1. Barras de bytes abstractas o rectángulos grises apilados sin nombres.
2. Un gráfico de puntos estático sin control.
3. Una línea recta en escala logarítmica. El decaimiento exponencial es siempre una línea recta en esa escala, así que la figura no dice nada nuevo.
4. Una pirámide de cajas simples sin control.
5. Burbujas de chat, cuando una vista del contenido es más clara.

## Un mecanismo nuevo por página

Cada página lleva un mecanismo que ninguna otra del sitio usa. Lleva una tabla de mecanismos con la página que usa cada uno. Antes de construir, lee la tabla y elige una forma nueva. Después de construir, añade una fila.

Formas por las que empezar:

| Forma | Qué hace el lector |
|---|---|
| Panel de filas con nombre | Elige una entrada y mira cómo las filas se cargan, se pliegan o se caen |
| Topología con paquetes | Envía tráfico y detiene una parte para ver a dónde van los paquetes |
| Paso de ciclo de vida | Avanza un objeto por sus estados, con solo los pasos válidos habilitados |
| Archivo que crece | Mira crecer un archivo una regla a la vez, cada regla con su razón |
| Rejilla de abanico | Fija un recuento y mira cómo las celdas pasan de en cola a en ejecución a hechas |
| Carriles de carrera | Ejecuta dos estrategias en paralelo y compara el tiempo de llegada |
| Simulador de caída en cualquier punto | Elige el paso en que muere un proceso y lee qué sobrevive |
| Cinta con checkpoints | Mueve las marcas de checkpoint en una ejecución larga y lee el trabajo rehecho |
| Mapa de tejas de memoria | Cambia un tamaño y mira cómo regiones con nombre llenan tejas fijas |

## Anatomía

Toda figura de mecanismo tiene cinco partes, en este orden.

1. Cabecera: una etiqueta en mono mayúscula a la izquierda, de dos a cuatro palabras. Un botón Replay a la derecha.
2. Nota: una o dos frases que dicen al lector qué hacer y qué mirar.
3. Controles: botones, un deslizador o interruptores. Un control basta.
4. Cuerpo: el contenido con nombre.
5. Veredicto: una línea de texto que la figura calcula a partir del estado actual.

El esqueleto de `templates/mechanism.html` tiene las cinco partes.

## El veredicto

- Escribe el veredicto en texto. El color solo no es un veredicto.
- Calcúlalo a partir de los mismos números que muestra el cuerpo. Nunca escribas un resultado fijo.
- Haz que cada número sea algo que el lector pueda derivar de la figura, o cita de dónde viene.
- Ponlo a 12.5 px o más en la fuente mono.
- Un color de borde puede repetir el resultado: verde para un buen resultado, rojo para uno malo. El texto sigue diciéndolo.

## Presupuesto de movimiento

| Movimiento | Duración | Suavizado |
|---|---|---|
| Pulsación de un botón | 120 a 160 ms | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Revelado de una fila o un panel | 200 a 300 ms | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Pliegue o cajón | 380 a 500 ms | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Cambio de color | 150 a 200 ms | `ease` |

- Anima solo `transform` y `opacity`. Anima `max-height` solo para plegar un panel al abrirlo o cerrarlo.
- Nunca uses `ease-in` para una entrada.
- Dale a cada botón `:active { transform: scale(0.96) }`.
- Pon los efectos de hover dentro de `@media (hover: hover) and (pointer: fine)`.
- Escalona una lista de 30 a 70 ms por elemento. Escalona solo los 8 primeros elementos y muestra el resto de golpe.
- Mantén cada movimiento por debajo de 500 ms.

## Cuándo se reproduce

1. Dibuja el primer estado de inmediato, para que la figura se lea antes de cualquier movimiento.
2. Inicia la ejecución una vez, cuando el 35 por ciento de la figura es visible. Usa `IntersectionObserver` con `threshold: 0.35` y desconéctalo tras la primera ejecución.
3. Añade un botón Replay que la ejecute otra vez desde el primer estado.
4. Nunca hagas bucle en una figura de mecanismo.
5. Nunca inicies movimiento por una acción que el lector repita rápido, como una tecla mientras escribe.
6. Con `prefers-reduced-motion: reduce`, dibuja el estado final de inmediato y sáltate toda transición.

## Legible en cada fotograma

Comprueba esto en el primer fotograma, durante la ejecución y en el estado final.

- Ninguna etiqueta se corta ni termina en puntos suspensivos. Si una etiqueta no cabe en su segmento, muévela fuera con una línea guía o una clave numerada.
- Ningún texto se apoya sobre un relleno rayado, a rayas o con dither.
- Dos cajas de texto no se solapan, ni a mitad de la ejecución ni al final.
- El texto de la figura mide 11 px o más. Los valores y el veredicto miden 12.5 px o más.
- La figura se lee en tema claro y oscuro. Toma cada color de una variable CSS.

## Pantallas pequeñas

- A 320 px, los paneles se apilan en una columna. Usa `grid-template-columns: 1fr` por debajo de 600 px.
- La página no tiene scroll lateral a 320 px ni a 390 px.
- Cada botón e interruptor tiene un área táctil de 40 px o más.

## Comprueba antes de terminar

- [ ] El cuerpo muestra nombres reales y números reales. Ninguna etiqueta dice `item 1` ni `block A`.
- [ ] El lector maneja al menos un control.
- [ ] El veredicto es texto, y un cambio en el control lo cambia.
- [ ] Cada número del veredicto coincide con la aritmética sobre los números del cuerpo.
- [ ] La ejecución empieza una vez al estar a la vista, Replay la ejecuta otra vez y nada hace bucle.
- [ ] Con movimiento reducido, el estado final aparece de inmediato.
- [ ] Ningún movimiento dura más de 500 ms, y solo se mueven `transform` y `opacity`.
- [ ] Las capturas a 1280 px y a 390 px, en claro y oscuro, no muestran etiquetas cortadas ni solape.
- [ ] Cero errores de consola al pulsar cada control.
- [ ] La tabla de mecanismos tiene una fila nueva para esta figura.
