# Inventa la máquina

Cada parte de la máquina hace un paso del proceso. Después de una ejecución, el lector puede explicar el proceso sin los pies de figura.

## El test de una frase

Escribe esta frase antes que nada:

> X se mueve por Y, y ese movimiento significa Z.

Ejemplos que pasan el test:

- Una tarjeta de petición viaja sobre un carro por un bucle más allá de las estaciones, y cada vuelta significa un turno del modelo.
- Una tarjeta de petición se detiene bajo una sonda, y una sonda que encuentra una copia almacenada significa un acierto de caché.
- Una papeleta pasa por un medidor de esquema y más allá de un cerrojo de permisos, y una papeleta que se detiene significa una llamada a herramienta rechazada.

Si la frase necesita la palabra «representa» dos veces, la máquina es demasiado abstracta. Elige objetos que hagan el trabajo de forma física. Un cajón guarda documentos, una prensa hace algo nuevo, un medidor mide y un cerrojo bloquea.

## Elige objetos que hagan el trabajo

| Forma del concepto | Objeto físico | Movimiento que lleva el significado |
|---|---|---|
| Pasos ordenados | Vía y carro | El carro se detiene en cada estación en orden |
| Elementos almacenados | Cajón, contenedor, estante | Las tarjetas aparecen en él o salen de él |
| Trabajo costoso | Prensa, manivela, calculadora | Un cabezal baja, una manivela gira |
| Una comprobación | Medidor con aguja, émbolo | La aguja se queda en cero si coincide y oscila si no |
| Un bloqueo | Cerrojo, pestillo | El cerrojo se desliza o se queda cerrado |
| Un límite o presupuesto | Contador, cuadrante, dial | El puntero avanza y se detiene en el límite |
| Un registro | Impresora y cinta de papel | Se imprime una línea por evento |
| Conocimiento fijo | Carcasa sellada con un tambor dentro | El tambor solo se ve en la vista explotada |

## Asigna conceptos a estaciones

Haz una tabla antes de la geometría. Una fila por estación:

| Campo | Ejemplo del banco de agentes |
|---|---|
| Parte | Medidor verificador |
| Palabra de la placa | `VERIFIER` |
| Es | Una comprobación externa de la respuesta, fuera del modelo |
| Hace | El émbolo baja sobre la papeleta de respuesta y recalcula los números |
| Por qué | El modelo que escribió la respuesta es mal juez de ella |
| Sin él | Una respuesta sin verificar va directa a la salida |

La misma tabla alimenta el panel del inspector, las etiquetas y el recorrido. Mantenla en un solo módulo de contenido.

## Rómpela a propósito

Enumera los fallos que el lector puede causar. Cada uno es un interruptor de configuración o un valor de avería en el modelo. La página de referencia tiene tres interruptores (recuperación, acceso a herramientas, verificación) y cuatro valores de avería (ninguno, expira una vez, expira siempre, llamada malformada). Eso da 2 x 2 x 2 x 4 = 32 ejecuciones, y un test ejecuta las 32.

Escribe un botón de escenario por cada fallo interesante. La página de referencia tiene ocho, por ejemplo «Malformed tool call: the schema gauge rejects it.»

## Dimensiona el trabajo

Cuenta las partes a partir de la lista de partes. No las cuentes a partir de la imagen. Una parte es un sólido, un grupo móvil o un conjunto de líneas que un revisor puede señalar.

| Nivel | Partes | Tiempo | Uso típico |
|---|---|---|---|
| Figure | 40 a 80 | cerca de 1 hora | Un mecanismo dentro de una lección |
| Hero | 80 a 150 | 2 a 4 horas | Una página independiente con cinco a diez estaciones |
| Larger | más de 150 | pregunta antes | Pide la aprobación del usuario antes de empezar |

Dile al usuario el nivel y el recuento de partes antes de escribir geometría. Si el recuento crece por encima del nivel durante la construcción, detente y pregunta.

## Etiquetas honestas

La página declara qué está simulado. La página de referencia dice:

> This is a simulation. The model step is a fixed script that reads the cards on the carriage and picks the next move. No model runs in your browser. The invoices, the arithmetic and every check are real. Times are fixed costs set by the simulation, not measurements.

Copia esta forma. Nombra la parte guionizada, di qué es real y di que los tiempos son costes fijos.
