# Construye una figura al vuelo

Una figura construida es una página que un tutor hace para una lección mientras la lección se ejecuta. Esta página guarda las etapas de una construcción, el contrato que sigue toda página construida, las reglas de oficio y las reglas para 3D.

## Etapas

Toda construcción pasa por las mismas seis etapas. La pantalla de construcción las muestra, y la actualizas al final de cada etapa.

| Etapa | Terminada cuando |
|---|---|
| Concept | una frase nombra qué se mueve y qué significa el movimiento |
| Truth | los números salen de la ejecución de la lección, y el modelo de estados tiene tests que pasan |
| Parts | una lista escrita de partes asigna cada concepto a una parte y cada estación a una etiqueta |
| Draw | la página construye y abre con cero errores de consola |
| Check | miraste las imágenes de `CLI shot` en ambos temas, a ancho de escritorio y de teléfono |
| Ready | `CLI publish` puso la página en pantalla |

Guarda cada construcción en su propia carpeta: `.lesson-screen/builds/<phase>-<lesson>-<form>/`. Pon ahí la fuente, los tests, la página construida y las capturas.

## La pantalla de construcción

Escríbela cuando el aprendiz acepte la construcción. Reescríbela con un nombre de archivo nuevo al final de cada etapa.

```html
<p class="ls-eyebrow">Phase 07 · Lesson 16 · Building</p>
<p class="ls-lead">Building an isometric machine of speculative decoding.</p>
<ol class="ls-building">
  <li class="is-done">Concept: draft tokens ride past a verifier that stamps or rejects them</li>
  <li class="is-done">Truth: acceptance numbers from the lesson run, 6 model tests pass</li>
  <li class="is-now">Parts</li>
  <li>Draw</li>
  <li>Check</li>
  <li>Ready</li>
</ol>
<p class="ls-note">Keep going in the terminal. The figure appears here when it is ready.</p>
```

## Contrato de página

Una página construida es una página HTML completa. Funciona en la pantalla de lección y desde el disco.

- Usa los tokens del curso para ambos temas y las fuentes del curso. La habilidad course-style guarda ambos.
- Lee el tema de `localStorage.theme`, y si no, del ajuste del sistema. Escucha los eventos `storage`, para que el cambio de tema de la barra superior llegue a la página.
- Carga scripts solo desde la propia página, aiengineeringfromscratch.com o cdn.jsdelivr.net. Fija versiones exactas. La pantalla de lección bloquea cualquier petición de red a otro origen.
- Envía los clics con `window.lessonScreen.send(event)` cuando ese objeto exista. Usa los tipos de evento de SKILL.md. Desde el disco el objeto no existe, así que muestra una nota breve en lugar del botón de pregunta.
- Encaja la figura, sus controles y sus lecturas en una ventana de 1440 por 900 sin scroll vertical. A 390 px de ancho, apila las partes y nunca hagas scroll lateral.
- Muestra la ruta de la lección y una línea con «The big idea».
- Muestra la línea que dice que tu tutor construyó la figura y que los autores del curso no la revisaron.
- Detén el movimiento cuando la página está oculta. Con movimiento reducido, muestra el estado final de cada paso.
- Pon un `<title>` simple en la página. La barra superior de la pantalla de lección lo muestra.

## Reglas de oficio

Estas reglas deciden si una figura enseña o solo decora. Aplícalas a cada forma.

1. **El objeto es la explicación.** Inventa una cosa física real y bien hecha cuyo funcionamiento sea el concepto. Una clave de caché es una cerradura cuyos pines deben coincidir todos. Una cola es un estante de bandejas. La atención es una centralita que conecta cada token con cada token anterior.
2. **Nunca dibujes cajas etiquetadas ni formas sueltas.** Placas apiladas, losas flotantes y cubos y conos dispersos no se leen como nada.
3. **Construye con muchas partes pequeñas que hacen un trabajo.** Agrúpalas como base, estructura, mecanismo, controles y el tema. Cada parte se apoya en otra. Añade los detalles reales del objeto: chaflanes, tornillos, costuras, placas de etiqueta, marcas de regla y cables con conectores.
4. **Usa un solo acento.** El acento marca la parte que hay que mirar en este paso. Toda las demás partes usan tonos de tinta, papel y metal.
5. **Enseña por pasos.** Muestra un raíl numerado con un cambio por paso, y modos Auto y Manual. El modelo de estados mueve las partes y escribe las lecturas, así la imagen y los números siempre coinciden.
6. **Etiqueta cada estación.** Cada etiqueta tiene una línea guía hasta su parte de trabajo. Ninguna etiqueta tapa una parte móvil ni otra etiqueta.
7. **Enmarca el tema.** El tema llena del 55 al 70 por ciento del escenario. Nada flota sin apoyo salvo que la lección diga que flota.
8. **Muévete con calma.** Usa movimiento suavizado o de resorte, y detén el bucle cuando nada se mueve.

Una figura que falla la regla 1 o la regla 2 no está lista, por limpia que se vea.

## Formas

- **Blueprint.** Sigue la habilidad blueprint-figure: un tipo de figura, el panel de papel, el acento de plano técnico y sus comprobaciones de legibilidad. Envuelve el SVG en una página completa que siga el contrato de página.
- **Mechanism.** Sigue el nivel 2 de la habilidad motion-figure: nombres y números reales, un control y un veredicto calculado.
- **Isometric machine.** Sigue la habilidad isometric-explainer desde su modelo de estados hasta su bucle de verificación. Su kit dibuja partes isométricas sólidas con contornos de tinta, sombreado y explosión. Una habilidad de ilustración isométrica instalada puede añadir partes más finas, efectos WebGL o un modo 3D. Mantén el contrato de página.
- **3D model.** Usa una habilidad de figuras instalada con modo 3D cuando el anfitrión la tenga. Si no, escribe una página three.js con las reglas de abajo.

## Reglas 3D

El aprendiz gira un modelo 3D para ver profundidad. Cada regla de abajo arregla un fallo que hacía que las figuras 3D anteriores se vieran baratas.

- Fija three.js a una versión exacta con un mapa de importación desde cdn.jsdelivr.net, y carga los complementos desde la misma versión.
- Modela el objeto con partes trabajadas: sólidos redondeados, perfiles de torno para las partes redondas, tubos para los cables, tornillos, costuras y placas de etiqueta con texto grabado. Nunca publiques una escena de primitivas simples.
- Usa un suelo de estudio en el color de fondo, con niebla del mismo color, para que no se vea ningún borde de horizonte.
- Ilumina la escena con un mapa de entorno y una luz principal a unos 65 grados de elevación. Encaja las sombras suaves con el modelo, para que cada parte se apoye en su sombra.
- Usa materiales físicos: metal cepillado, vidrio, cerámica, goma y plástico pintado.
- Dibuja contornos finos con un casco invertido que tenga normales suaves y un ancho de pantalla constante. La detección de aristas por ángulo no encuentra aristas en partes redondeadas y suaves.
- Encaja la cámara con los límites proyectados del modelo, para que el tema llene del 55 al 70 por ciento del escenario.
- Muestra los pasos, las lecturas y las etiquetas como en las demás formas.
- Ofrece una vista de plano técnico de las mismas partes: una cámara isométrica ortográfica, rellenos de papel, líneas de plano y llamadas fuera del modelo.
- Dibuja solo mientras algo se mueve. Sin WebGL, muestra los pasos, las partes y las lecturas como texto.

## Comprueba una construcción

1. Ejecuta `CLI shot <page.html> --theme light` y `--theme dark`, con el tamaño por defecto de 1440 por 900.
2. Ejecuta ambos otra vez con `--width 390 --height 844`.
3. Toma una imagen más en un paso intermedio. Dale a la página una consulta que salte a un paso, como `CLI shot "page.html?step=3"`.
4. Mira cada imagen. Haz tres preguntas. ¿Es a la vez un objeto real? ¿Se lee cada etiqueta sin solape? ¿Coinciden los números con la ejecución de la lección?
5. Corrige cada fallo y toma las imágenes otra vez. Publica solo cuando las tres respuestas sean sí.

Sin un Chrome, Chromium o Edge local, `CLI shot` falla con un error claro. Dile al aprendiz que la construcción no se comprobó a ojo y después publícala.
