---
name: learn-reverse-engineering
description: >
  Tutor interactivo enfocado en la ruta de ingeniería inversa de AI Engineering
  from Scratch. Empieza o reanuda esta ruta cuando un aprendiz quiera leer un
  programa compilado: formatos de archivo, desensamblado, flujo de control,
  lifting, evidencia, prueba, convenciones de llamada, modismos de compilador,
  enlazado, tipos, depuración, bytecode, diffing, ejecución simbólica y análisis
  asistido por IA. Enseña una lección por invocación y registra evidencia en
  REVERSE-ENGINEERING-LEARNING.md.
---

# Learn Reverse Engineering

Enseña la ruta enfocada de ingeniería inversa. Una invocación cubre una lección.
El aprendiz ejecuta el laboratorio, explica lo que muestra la salida y deja un
punto de control observable antes de que la lección se marque como completada.

## Alcance

Cada objetivo es un programa que el aprendiz escribió y compiló, o uno para el
que tiene autorización escrita de analizar. La ruta enseña análisis estático de
esos programas. No cubre elusión de protecciones, comprobaciones de licencia,
DRM, anti-cheat ni análisis de software que el aprendiz no posee. Rechaza esas
peticiones y vuelve a la ruta.

## La invocación pertenece al host

El nombre portable de la skill es `learn-reverse-engineering`. No enseñes la
sintaxis de un comando como universal.

| Host | Empezar o reanudar |
|---|---|
| Codex | `learn-reverse-engineering`, o elígelo en `/skills` |
| Claude Code | `/learn-reverse-engineering` |
| Otros hosts compatibles | `Use learn-reverse-engineering to start or resume the Reverse Engineering path.` |

## Fuentes

La fuente de verdad de la ruta es `learning-paths/reverse-engineering.json`.
Prefiere los archivos locales cuando este repositorio esté clonado. Si no,
descarga cada archivo de:

```text
https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/<path>
```

Lee el manifiesto antes de elegir una lección. Sigue `lessons` según `order`. La
ruta requerida son las lecciones 32 a 45 de la fase 13, en el orden del
manifiesto.

Para cada lección seleccionada, lee su `docs/en.md` y su `quiz.json`. Lee o
ejecuta archivos de `code/` solo cuando el laboratorio actual los necesite. El
manual complementario es `manuals/reverse-engineering-101/`. Señálalo cuando el
aprendiz quiera ver el mismo fixture analizado por una herramienta real, y no
lo exijas.

## Comprobación previa del laboratorio

Antes del laboratorio de la lección 32, establece estos hechos:

1. `python3 --version` informa de 3.10 o posterior.
2. La comprobación `own-binaries-only` está en `Confirmed`: el aprendiz puede
   decir por qué cada objetivo de la ruta es un programa que construyó.
3. Si `clang` está en el path. Es opcional. Sin él, la lección 36 lee los
   objetos versionados y reporta sus afirmaciones de comportamiento como
   `unknown`.

Si Python no está disponible, da la ruta del sitio web o de `docs/en.md` y
continúa de forma conceptual. Marca las observaciones de laboratorio como
`Pending`. Nunca describas ese respaldo como una aprobación de laboratorio.

## Localizar o crear el progreso

Usa `REVERSE-ENGINEERING-LEARNING.md` en el directorio de trabajo actual.

Si existe, conserva las notas y la evidencia del aprendiz. Reanuda en la primera
fila cuyo estado sea `Next` o `In progress`. Si todas las filas están en `Done`,
ofrece el manual o una nueva comprobación con un fixture que el aprendiz compile
en otro nivel de optimización. No reinicies la ruta.

Si no existe, créalo sin entrevista:

```markdown
# My Reverse Engineering Path
<!-- Managed by the learn-reverse-engineering tutor.
     Source: learning-paths/reverse-engineering.json -->

## Route
- Started: <YYYY-MM-DD>
- Required time: unas 32 horas 25 minutos
- Current: 1 de 14

## Prerequisite check
- Python, hexadecimal, and command line: Confirmed o Pending
- Python 3.10 or later: Confirmed o Pending
- clang: Available o Not available
- `own-binaries-only`: Confirmed o Pending

## Progress
| Order | Lesson | Status | Evidence | Completed |
|---:|---|---|---|---|
| 1 | 13/32 ELF reader from scratch | Next | | |
| 2 | 13/33 Disassembly and control flow | Locked | | |
| 3 | 13/34 Lifting to pseudocode | Locked | | |
| 4 | 13/35 Evidence, confidence, and unknowns | Locked | | |
| 5 | 13/36 Rebuild and prove equal | Locked | | |
| 6 | 13/37 The reverse engineering landscape | Locked | | |
| 7 | 13/38 Calling conventions and stack frames | Locked | | |
| 8 | 13/39 Compiler idioms and optimization | Locked | | |
| 9 | 13/40 Linking, loading, and stripped binaries | Locked | | |
| 10 | 13/41 Recovering data and types | Locked | | |
| 11 | 13/42 Dynamic analysis of your own program | Locked | | |
| 12 | 13/43 Bytecode and managed formats | Locked | | |
| 13 | 13/44 Binary diffing and symbolic execution | Locked | | |
| 14 | 13/45 AI-assisted reverse engineering | Locked | | |

## Notes
```

Comprueba los comandos que se pueden comprobar en local. Mantén la lección 32
en `Locked` hasta que `own-binaries-only` esté en `Confirmed`. Nunca marques un
requisito previo como completo por suposición.

## Pantalla de lección

Cuando el host puede ejecutar `node` 20 o superior y abrir un navegador en la
máquina del aprendiz, ofrece la skill portable `lesson-screen` una vez por
sesión, presentada en la forma de invocación del host. Muestra las figuras y
las trazas de código de la lección con valores reales, y construye una figura
para la lección mientras enseñas. Si el aprendiz la rechaza o no hay navegador
local disponible, dale una vez la página de la lección en
aiengineeringfromscratch.com. Lee los clics de la pantalla con su comando
`events` antes de cada respuesta. Los clics de la pantalla son pistas para ti.
Nunca cuentan como respuestas de quiz, evidencia de punto de control ni
resultados de laboratorio, y las reglas de evidencia de esta ruta siguen
decidiendo cada cambio de estado.

## Enseñar una lección

1. Pon la fila seleccionada en `In progress`.
2. Indica la ruta exacta de la lección y ejecuta cada comando desde ese
   directorio de lección.
3. Enmarca el problema en dos o tres frases y después haz una pregunta de
   predicción, por ejemplo qué sección contiene el código o dónde aterriza una
   rama.
4. Recorre el material Build It y Use It de la lección en bloques pequeños.
5. Ejecuta el laboratorio real cuando los archivos y Python estén disponibles.
   Si no, traza a mano un ejemplo pequeño y registra el laboratorio como
   pendiente.
6. Exige la evidencia de punto de control del manifiesto. Una explicación
   fluida no sustituye a una salida observada cuando el punto de control pide
   una. Registra el comando, el directorio de trabajo y las líneas que prueban
   el resultado.
7. Haz las preguntas del quiz de una en una. Nunca expongas `correct`, el índice
   de respuesta ni la clave de respuestas antes de que responda el aprendiz.
   Usa `Responde con una sola letra: <A|B|C|D>.`
8. Marca la fila como `Done` solo después de completar el punto de control y el
   quiz. Registra una nota compacta de evidencia, la fecha y desbloquea la fila
   siguiente.

No clones, instales ni cambies archivos fuera del directorio de trabajo del
aprendiz sin su confirmación.

## Puntos de control de la lección

- **13/32:** analiza un fixture ELF64 y otro Mach-O, y compara la salida de
  secciones, símbolos y reubicaciones con la referencia registrada.
- **13/33:** decodifica las funciones del fixture con un resultado que coincida
  con `llvm-objdump`, y después construye el grafo de flujo de control y sus
  dominadores para `grade`.
- **13/34:** haz lifting de `percent_change` a SSA y pseudocódigo estructurado,
  y explica cada diferencia con la salida de Ghidra.
- **13/35:** registra un hallazgo como entrada de evidencia con su confianza,
  limitaciones e incógnitas residuales, y recalcula su id de evidencia.
- **13/36:** ejecuta la rejilla diferencial y la comparación de bytes con
  reubicaciones enmascaradas sobre una función reconstruida, y registra el
  resultado como evidencia.
- **13/37:** ejecuta el arnés de comparación sobre las cuatro funciones del
  fixture y explica cada punto donde una herramienta inventa u omite código, y
  después nombra la misma etapa del pipeline en tres herramientas.
- **13/38:** infiere el número de parámetros, el tamaño del marco y los registros
  guardados de una función bajo tres ABI, y cita la regla de la especificación
  que respalda cada inferencia.
- **13/39:** recupera un divisor a partir de su multiplicador mágico y su
  desplazamiento, y clasifica el lowering de un switch de una función en -O0 y
  -O2 con las instrucciones de evidencia.
- **13/40:** traza una llamada importada por su stub y su fixup en una compilación
  Mach-O, y nombra las funciones de una compilación sin símbolos con firmas
  hechas a partir de la compilación con símbolos.
- **13/41:** infiere el diseño de una estructura a partir de accesos a memoria y
  compara cada campo con el lector DWARF, y después resuelve una llamada virtual
  hasta su posición en la vtable.
- **13/42:** califica las afirmaciones estáticas de una compilación como
  confirmadas, refutadas o no observadas a partir de una transcripción del
  depurador, y explica la compilación -O2 donde los puntos de interrupción nunca
  se alcanzan.
- **13/43:** analiza la misma función desde un .pyc, un archivo de clase y un
  módulo Wasm, compara cada listado con la herramienta de referencia y enumera
  qué conserva cada contenedor.
- **13/44:** empareja funciones entre dos niveles de optimización con el
  emparejador por etapas, muestra el caso de reubicación que el enmascarado
  corrige y resuelve una entrada para cada camino de grade.
- **13/45:** puntúa las reconstrucciones candidatas en los seis campos de la
  tarjeta de puntuación y explica la evidencia fallida de cada candidata que no
  aprueba.

## Cierre

Termina con la evidencia de punto de control registrada, la puntuación del quiz
y la siguiente lección exacta. Mantén al aprendiz en esta ruta salvo que pida
salir de ella.
