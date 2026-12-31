---
name: isometric-explainer
version: 1.0.0
description: >
  Construye una página interactiva con una máquina isométrica. Cada estación de una
  máquina inventada representa un paso de un proceso. Un modelo de estados puro y
  testeado gobierna el movimiento, las lecturas y la copia. La página tiene controles
  y un bucle de verificación.
  Frases de activación: "isometric explainer", "machine explainer", "explain this as a
  machine", "interactive isometric figure", "explorable explainer", "show how it works
  inside".
tags: [isometric, svg, interactive, explainer, simulation]
---

# Isometric Explainer

Esta habilidad hace una figura interactiva de una sola página. La figura es una máquina isométrica maciza sobre un banco. Cada estación de la máquina representa un paso de un proceso. Por ejemplo, una tarjeta de petición avanza sobre un carro, una sonda baja y una prensa estampa la tarjeta. Un modelo de estados puro decide cada movimiento, así la imagen, los números y las palabras coinciden. La carpeta `templates/` guarda un arranque funcional, y `kit/` guarda la biblioteca de geometría que usa.

## Cuándo usarla

- El concepto es un proceso con estaciones, orden y modos de fallo: un bucle, un pipeline, una caché, una cola, una política de reintentos.
- El lector puede romper una parte y ver qué falla.
- La figura es el contenido principal de una página.

## Cuándo no usarla

- Un diagrama estático explica la idea. Haz una figura SVG plana en su lugar.
- El concepto no tiene orden ni cambio de estado. Haz una figura estática en su lugar.
- La figura es un diagrama pequeño dentro de una lección o un README. Usa la habilidad hermana `blueprint-figure`.
- No puedes escribir un modelo determinista del comportamiento. No animes una suposición.
- El trabajo necesita más de 150 partes y el usuario no ha aprobado el tamaño.

## Método

1. Inventa la máquina. Escribe una frase: «X se mueve por Y, y ese movimiento significa Z». Si no puedes escribirla, elige otra máquina. Ver `references/concept.md`.
2. Cuenta las partes en papel antes de dibujar y elige un nivel.

   | Nivel | Partes | Aprobación |
   |---|---|---|
   | Figure | 40 a 80 | no hace falta |
   | Hero | 80 a 150 | no hace falta |
   | Larger | más de 150 | pide primero la aprobación del usuario |

3. Escribe primero el modelo de estados. Haz `model.mjs` puro y determinista, sin DOM y sin reloj. `simulate(config)` devuelve una lista de eventos y totales. Pruébalo antes de cualquier geometría. Ver `references/state-model.md`.
4. Asigna cada concepto a una estación. Escribe una tabla: estación, palabra del concepto para su etiqueta, qué hace, qué falla sin ella.
5. Escribe la lista de partes. Enumera cada parte con su ensamblaje, su tamaño en unidades de mundo, su tono y si se mueve. La geometría va después de la lista.
6. Fija la cámara. Usa unidades de mundo y una sola cámara isométrica. Fija la elevación en 30 grados. Elige el acimut para que las caras de trabajo miren al espectador. Encaja la proyección sobre la pose ensamblada y la explotada.
7. Construye la geometría estática una vez. Cada parte se convierte en un grupo SVG con una clave de profundidad. Los elementos móviles reciben un gancho `data-live`. Ver `references/geometry.md`.
8. Anima por traslación. Mueve una parte cambiando solo su `transform`. Reconstruye un trazado solo cuando cambia su forma, como una barra que se alarga.
9. Pinta de atrás hacia delante. Ordena los grupos por su clave de profundidad más la profundidad de su desplazamiento actual. Reordena el DOM solo cuando cambia el orden.
10. Pinta con color y tinta. Cada material tiene tres tonos planos, los cuerpos principales tienen una silueta de tinta gruesa y cada cuerpo proyecta una sombra corta, plana y gris cálida sobre el banco. Exactamente un color de acento marca la parte activa y su etiqueta en forma de píldora. Ver `references/colour-and-ink.md`.
11. Añade controles que cambien el modelo. Ejecutar, paso, romper, reparar, reiniciar y los interruptores de configuración actúan todos sobre una ejecución real de `simulate`. Escribe la configuración en la URL. Ver `references/live.md`.
12. Verifica la página en un navegador sin interfaz. Toma capturas a ancho de escritorio y de teléfono en ambos temas. Añade acercamientos 4x, una comprobación de finales de línea, un barrido de escenarios con cero errores de consola y una hoja de contactos. Ver `references/verify.md`.

## Reglas

Verdad:
- El modelo de estados es la única fuente de verdad. El movimiento, las lecturas, las líneas de traza y el texto del resultado salen todos de sus eventos.
- `simulate` con la misma configuración devuelve los mismos eventos. Un test lo prueba para cada combinación de configuración.
- Nunca falsees un modelo real, un servicio real ni métricas reales. Una parte guionizada dice «fixed script» en la copia de la página.
- Cada página con tiempos simulados muestra una frase que empieza por «This is a simulation.» y dice que los tiempos son costes fijos, no mediciones.
- Usa aritmética real en el modelo. Los tests afirman los números exactos que imprime la página.

Geometría:
- Todas las coordenadas son unidades de mundo. Los píxeles aparecen solo en la proyección.
- La elevación es de 30 grados. El acimut es un valor fijo para toda la página. La página de referencia usa 60.
- Los sólidos usan `inkSolid` de `kit/ink.mjs`: tres tonos planos por material, un contorno de tinta y una silueta más gruesa alrededor de cada cuerpo principal.
- Cada línea termina en un sólido o en otra línea. Una línea con un final suelto deliberado lleva `data-free="start"`, `"end"` o `""`.
- Cada estación lleva una etiqueta en forma de píldora con una línea guía hasta su parte de trabajo, con su palabra del concepto en mayúsculas, como `CACHE` o `VERIFIER`. La página tiene un interruptor Labels y lee `?labels=0`.
- Las luces de estado muestran el estado que el modelo da a cada estación: verde cuando terminó, rojo cuando falló o dejó un hueco.
- Las tapas de vidrio muestran lo que hay dentro de una estación: un tinte claro y una o dos vetas.
- Una parte que se apoya sobre otra recibe un sesgo de profundidad para que se pinte después de su soporte.

Movimiento:
- Los elementos móviles cambian solo `transform`. Un trazado que cambia de forma se reconstruye a partir de resultados en caché cuando se puede.
- Un compás dura de 0.1 a 1.3 segundos. El tiempo de viaje crece con la distancia.
- La explosión usa un resorte con rigidez 64, amortiguación 14.2 y un desfase de 0.04 s por ensamblaje.
- Limita el paso de fotograma a 1/20 s para que un fotograma lento nunca se salte un compás.
- Con movimiento reducido, las ejecuciones avanzan 40 veces más rápido y la explosión salta a su pose final.
- El bucle de animación se detiene cuando el escenario está fuera de pantalla y cuando nada se mueve.

Página:
- El banco de trabajo cabe en una pantalla a ancho de escritorio: barra de herramientas, escenario y lecturas en `100svh`.
- A ancho de teléfono la página se apila y nunca hace scroll lateral.
- Los botones miden al menos 44 px de alto. El escenario recibe el foco y tiene teclas para ejecutar, paso, explotar, romper y reparar.
- El SVG tiene `role="img"` y un `aria-label` que nombra cada estación.
- Una región `aria-live="polite"` anuncia el resultado cuando termina una ejecución.

## Comprueba antes de terminar

- [ ] La frase única de la máquina está escrita en la copia de la página o en las notas de construcción.
- [ ] El recuento de partes coincide con el nivel aprobado.
- [ ] Los tests del modelo pasan, incluido un barrido sobre cada combinación de configuración.
- [ ] La página es la salida del script de construcción. Reconstruir no produce ningún diff.
- [ ] Cada control de configuración llama a `simulate` y actualiza la URL.
- [ ] Abrir la URL con parámetros `?` restaura la misma configuración.
- [ ] Se muestra exactamente un color de acento en cada momento, y sigue a la parte activa.
- [ ] Cada estación muestra una etiqueta legible en forma de píldora en ambos temas y a ancho de teléfono, y ninguna píldora tapa un elemento móvil ni otra píldora.
- [ ] El deslizador de oscilación, las muestras de color y el interruptor Labels funcionan, y `?labels=0` arranca con las etiquetas apagadas.
- [ ] Una línea «The big idea» debajo de la figura dice la idea en palabras llanas.
- [ ] La comprobación de finales de línea informa de cero finales sueltos.
- [ ] El barrido de escenarios lleva cada configuración hasta el final con cero errores de consola.
- [ ] Las capturas de escritorio y de teléfono en claro y oscuro no muestran recortes ni scroll horizontal.
- [ ] La pose explotada queda dentro del escenario.
- [ ] La frase de simulación está en la página.

## Archivos

- `references/concept.md`: inventa la máquina, el test de una frase, el mapeo de conceptos, el dimensionado.
- `references/state-model.md`: el contrato del modelo, la forma del evento, los tests, el estado en la URL.
- `references/geometry.md`: unidades, cámara, lista de partes, funciones del kit, sombreado, claves de profundidad, etiquetas.
- `references/colour-and-ink.md`: materiales, tonos, pesos de tinta, sombras proyectadas, vidrio, luces de estado, etiquetas en forma de píldora, oscilación y el tema oscuro.
- `references/live.md`: la línea de tiempo de compases, el bucle de dibujo, la ordenación, el acento, los controles, la accesibilidad, la disposición.
- `references/verify.md`: el bucle de verificación sin interfaz con un script.
- `templates/model.mjs`, `templates/model.test.mjs`, `templates/build.mjs`, `templates/live.js`: una máquina de caché funcional. Ejecuta `node templates/build.mjs` para escribir `templates/out.html`. Ejecuta `node --test templates/model.test.mjs` para los tests del modelo.
- `kit/iso-kit.mjs`, `kit/lathe.mjs`, `kit/tube.mjs`: proyección, sólidos, cuerpos de torno, tubos y el CSS base. Mantén `kit/LICENSE` con el kit.
- `kit/ink.mjs`: la capa de color y tinta: `inkSolid`, `silhouetteSvg`, `castShadowSvg`, `glassSvg`, `pillSvg`, `wobbleFilter`, `PALETTES` e `INK_CSS`.

Dentro del repositorio AI Engineering from Scratch, mira también `scripts/decompiler-machine/` y `site/test_decompiler_machine.js` para una construcción hero completa con el aire de color y tinta, y `scripts/agent-machine/` para el aire gris anterior.
