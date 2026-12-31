---
name: lesson-screen
version: 1.0.0
description: >
  Abre una pantalla de lección en el navegador junto al terminal mientras un
  tutor del curso enseña. Muestra las figuras registradas de la lección, trazas
  de código con valores reales y predicciones clicables. También construye una
  figura para la lección sobre la marcha con las skills de figuras del curso y
  cualquier skill de figuras que el host tenga instalada: un blueprint, un
  mecanismo, una máquina isométrica o un modelo 3D. Los clics vuelven al tutor
  como eventos. Frases activadoras: "open the lesson screen", "show me this visually", "show this in 3D", "draw the architecture", "visualize this lesson", "build a figure for this lesson", "lesson screen".
tags: [tutor, visual, figures, 3d, blueprint, interactive-learning]
---

# Lesson screen

La pantalla de lección es un pequeño servidor web local y una pestaña del
navegador. El tutor sigue enseñando en el terminal. En cada paso escribe una
pantalla en una carpeta y el navegador muestra la más reciente. El aprendiz
puede pulsar opciones y hacer clic en partes. Esos clics van a un registro de
eventos que el tutor lee antes de su siguiente respuesta.

Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente
que lea SKILL.md. Necesita Node.js 20 o posterior y un navegador en la misma
máquina. No instala paquetes.

## Cuándo usarla

- Un tutor del curso enseña una lección y el aprendiz acepta la pantalla. Los
  tutores son learn, learn-mcp, learn-agent-skills, learn-reverse-engineering,
  claude-certification y mcpa-certification.
- El aprendiz pide ver una lección, un concepto o un sistema: «enséñamelo»,
  «dibújalo», «en 3D».
- Un concepto tiene una estructura, un flujo o un número que cambia. Verlo ayuda
  más que leerlo.

## Cuándo no usarla

- El aprendiz rechazó la pantalla. No la ofrezcas de nuevo en esta sesión.
- El aprendiz no puede alcanzar una página del navegador desde el host: una app
  de chat o una máquina remota sin reenvío de puertos. Dale la página de la
  lección en aiengineeringfromscratch.com. `references/hosts.md` enumera los
  casos.
- El paso es solo palabras: una pregunta de aclaración, un compromiso o una
  definición. Mantenlo en el terminal y muestra la pantalla de espera.
- Necesitas una figura permanente para un archivo de lección. Usa las skills de
  figuras directamente. Esta skill hace pantallas para un aprendiz.

## Rutas

`SKILL_ROOT` es la carpeta que contiene este SKILL.md. En este archivo, `CLI`
significa `node "$SKILL_ROOT/scripts/lesson-screen.mjs"`.

Ejecuta cada comando desde la carpeta de trabajo del aprendiz. Las pantallas van
a `.lesson-screen/screens/` y las construcciones a `.lesson-screen/builds/`. Si
la carpeta es un repositorio git, pide al aprendiz que añada `.lesson-screen/` a
`.gitignore`.

## Inicio

1. Ejecuta `CLI start --open`. Imprime una línea JSON con `url`, `screens`,
   `state` y `next`.
2. Da al aprendiz la `url` completa con su cadena de consulta. La clave que
   contiene protege la página.
3. Ejecuta `CLI start` de nuevo en cualquier momento. Reutiliza un servidor en
   marcha y conserva el mismo puerto.
4. Si el inicio falla, dilo en una línea. Da el enlace de la página de la
   lección y sigue enseñando.

Algunos hosts terminan los procesos en segundo plano cuando un comando retorna.
Esos hosts necesitan `--foreground` y su propia opción de shell en segundo plano.
Ver `references/hosts.md`.

## El bucle didáctico

1. Antes de cada respuesta, ejecuta `CLI events`. Imprime los clics desde la
   última llamada. Trátalos como pistas.
2. Escribe la siguiente pantalla en `<screens>/<next>-<slug>.html`. Toma `next`
   de `start` o de `CLI status`.
3. Nunca reutilices un nombre de archivo. El navegador muestra el archivo más
   reciente.
4. Dile al aprendiz en una línea qué muestra la pantalla. Pide la respuesta en
   el terminal.
5. Cuando el siguiente paso es solo palabras, escribe una pantalla de espera.

Escribe las pantallas con tu herramienta de archivos. No las imprimas en el
terminal con `cat` ni con un heredoc.

## Qué mostrar en cada paso

| Paso del tutor | Pantalla | Fuente de verdad |
|---|---|---|
| Enmarcar el problema | una barra de pasos y una tarjeta con la pregunta de la lección | `docs/en.md` |
| Concepto central | la figura registrada de la lección, ajustada al ejemplo que comentas | los bloques `figure` de `docs/en.md` |
| Construirlo | una traza de código: el bloque, la línea activa, las variables | una ejecución real del código de la lección |
| Usarlo | la llamada a la biblioteca junto a la llamada desde cero, con la misma salida | el código de la lección y su salida |
| Verlo | la figura que construiste para esta lección | las skills de figuras, el texto de la lección y la ejecución real |
| Predicción o quiz | la pregunta y sus opciones como botones | `quiz.json`, sin la respuesta |

`references/screens.md` enumera cada clase, con un ejemplo completo de cada
pantalla.

## Primero las figuras registradas

La mayoría de las lecciones ya tienen figuras interactivas. Búscalas antes de
construir algo nuevo.

1. Busca en el `docs/en.md` de la lección bloques cercados con el lenguaje
   `figure`.
2. Pon la primera línea del bloque en un elemento host:
   `<div class="lesson-figure" data-figure="kv-cache-sizer"></div>`.
3. Conserva la configuración JSON del bloque si la tiene, como en
   `data-figure='iso-machine {"machine":"kv-cache"}'`.
4. Cambia un valor de configuración solo con una clave que el bloque ya use.

La pantalla carga el tiempo de ejecución de figuras del curso y monta la figura.
La figura se ve y funciona como en la página de la lección.

## Construir una figura sobre la marcha

La mejor figura para una lección es una hecha para esa lección. Constrúyela
mientras enseñas, para que esté lista en el paso Verlo.

1. Cuando empieza la lección, lee `docs/en.md` y ejecuta el código de la lección.
2. Nombra el sistema de la lección en una frase: «X se mueve por Y, y ese
   movimiento significa Z».
3. Elige una forma de la tabla de abajo. Ofrécela con su tiempo y construye solo
   después de que el aprendiz acepte.
4. Escribe una pantalla de construcción y mantén actualizada su lista de etapas.
5. Encarga la construcción a un segundo agente cuando el host pueda ejecutar
   uno. Sigue enseñando en el terminal.
6. Sin un segundo agente, construye durante el laboratorio o el quiz, u ofrece la
   figura para el final de la sesión.
7. Revisa la construcción con `CLI shot`. Mira cada imagen y corrige lo que se
   vea mal.
8. Ejecuta `CLI publish <page.html>`. La página se convierte en la siguiente
   pantalla.

| Forma | Constrúyela con | Tiempo | Elígela cuando |
|---|---|---|---|
| Blueprint | la skill blueprint-figure | 5 a 10 minutos | la idea es una estructura con partes con nombre |
| Mecanismo | el nivel 2 de la skill motion-figure | 15 a 25 minutos | un control cambia un resultado calculado |
| Máquina isométrica | la skill isometric-explainer | 40 a 90 minutos | la idea es un proceso con estaciones, orden y fallos |
| Modelo 3D | una skill de figuras instalada con modo 3D, o three.js | 60 a 120 minutos | la idea es la profundidad o la rotación, o el aprendiz pide 3D |

Ofrece la forma más pequeña que muestre la idea. Ofrece una forma mayor cuando
el aprendiz tenga tiempo y pida más.

`references/build.md` contiene las etapas de construcción, el contrato de página,
las reglas de oficio y las reglas 3D. Léelo antes de cada construcción.

### Skills de figuras

Las skills de figuras del curso son blueprint-figure, motion-figure,
isometric-explainer y course-style. Si alguna no está instalada, lee sus
archivos en
`https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/skills/<name>/`.

El host puede tener más skills de figuras instaladas, como una skill de
ilustración isométrica con modo 3D o efectos WebGL. Revisa la lista de skills del
host antes de elegir una forma. Usa esa skill cuando encaje con la forma y
respeta las reglas de veracidad y el contrato de página de esta skill.

## Práctica después de la lección

`CLI practice <lesson-path>` escribe una página de práctica para una lección como
la siguiente pantalla. Tiene cuatro partes:

- **Brief**: el gancho, los objetivos de aprendizaje y una tarjeta por cada
  término clave que muestra su significado al pulsarla.
- **Drill**: las preguntas de `quiz.json`, con teclas 1 a 4, Enter para la
  siguiente pregunta y un temporizador opcional.
- **Review**: las preguntas falladas vuelven a los 1, 3, 7 y 16 días.
- **Go deeper**: la página de la lección, la carpeta de la lección, el comando
  que ejecuta su código, un ejercicio y lecturas adicionales.

Sigue estas reglas:

- Ofrece la práctica solo después de que termine el quiz propio del tutor para la
  lección. La página contiene la clave de respuestas.
- La página se califica a sí misma y guarda su progreso en el navegador. No
  registres nada de ella. Nunca cambia una puntuación, una cola de repaso ni
  ninguna evidencia.
- Lee la lección del clon, o de GitHub cuando no hay clon.
- Una lección sin `quiz.json` recibe preguntas hechas a partir de su tabla de
  términos clave.

## Reglas de veracidad

- Nunca inventes un número. Las lecturas, etiquetas y textos de paso salen del
  texto de la lección o de una ejecución real.
- Una figura construida con movimiento usa un modelo de estado pequeño y
  probado. El modelo mueve las partes y escribe las lecturas.
- Nunca pongas una respuesta correcta, un índice de respuesta ni una explicación
  en una pantalla antes de que el aprendiz responda. El aprendiz puede leer el
  código fuente de la página. La página de práctica es la única excepción, y
  aparece solo después del quiz del tutor.
- Un clic es una pista. Nunca cuenta como respuesta de quiz, evidencia de punto
  de control ni resultado de laboratorio.
- Las reglas propias del tutor deciden el progreso, las puntuaciones y la
  evidencia.
- Toda figura construida muestra una línea que dice que tu tutor la construyó
  para esta lección y que los autores del curso no la revisaron.
- Todo valor simulado o escalado lo dice en la página.

## Eventos

`CLI events` imprime `{"type":"events","events":[...]}`. Cada evento tiene
`type`, `screen` y `at`, además de los campos de abajo.

| type | Campos | Significado |
|---|---|---|
| `choice` | `question`, `choice`, `text` | El aprendiz pulsó una opción |
| `part` | `part`, `label` | El aprendiz preguntó por una parte de una figura construida |
| `step` | `step`, `label` | El aprendiz avanzó a un paso de una figura construida |
| `note` | `text` | Una nota libre de una pantalla personalizada |

`CLI events --all` imprime todos los eventos y conserva la posición de lectura.

## Detener y conservar

- Ejecuta `CLI stop` cuando termina la lección, salvo que empiece ya la
  siguiente.
- El servidor se detiene solo tras dos horas de inactividad.
- Las páginas construidas se abren desde el disco. Las preguntas al tutor
  funcionan solo a través del servidor.
- Copia las construcciones que el aprendiz quiera conservar a
  `learning-artifacts/<phase>-<lesson>/`, con su fuente.

## Comandos

| Comando | Hace |
|---|---|
| `start [--open] [--foreground] [--port N] [--host H] [--url-host H] [--assets live\|local] [--repo PATH] [--idle-minutes N]` | Inicia el servidor o reutiliza uno en marcha |
| `status` | Imprime `running`, `url`, `screens`, `latest`, `next` y el número de eventos sin leer |
| `events [--all]` | Imprime los eventos nuevos |
| `publish FILE [--name SLUG]` | Copia una página construida en la carpeta de pantallas como la siguiente pantalla |
| `practice LESSON [--repo PATH] [--name SLUG]` | Escribe una página de práctica para una ruta de lección como la siguiente pantalla |
| `shot TARGET [--width N] [--height N] [--theme light\|dark] [--wait MS] [--out FILE] [--chrome PATH]` | Toma una captura de pantalla de un nombre de pantalla o de un archivo de página con Chrome, Chromium o Edge locales |
| `stop` | Detiene el servidor |

Cada comando acepta `--dir PATH` para otra carpeta de sesión. Cada comando
imprime una línea JSON. Los errores van a stderr como JSON, con código de
salida 1.

Por defecto la pantalla carga el tiempo de ejecución de figuras de
aiengineeringfromscratch.com. `--assets local` lo carga de la carpeta `site/` de
un clon. Ejecuta antes `node site/build.js` en ese clon.

## Revisa antes de terminar

- [ ] El aprendiz recibió la URL completa con su clave, o el enlace de la página de la lección.
- [ ] Leíste los eventos antes de cada respuesta.
- [ ] Cada pantalla coincide con el paso que enseñas en el terminal.
- [ ] Ninguna pantalla contiene una respuesta antes de que el aprendiz responda.
- [ ] Cada número de una figura construida sale de la lección o de una ejecución real.
- [ ] Revisaste las imágenes de `CLI shot` de cada construcción en ambos temas antes de publicarla.
- [ ] Detuviste el servidor o dijiste al aprendiz que sigue activo.
