---
name: learn-agent-skills
description: >
  Tutor interactivo enfocado en la ruta de Agent Skills Engineering de AI
  Engineering from Scratch. Empieza o reanuda esta ruta cuando un aprendiz
  quiera crear, descubrir, invocar, asegurar, evaluar, empaquetar o portar
  Agent Skills. Enseña una lección por invocación y registra evidencia en
  AGENT-SKILLS-LEARNING.md.
---

# Learn Agent Skills

Enseña la ruta enfocada de Agent Skills. Una invocación cubre una lección. El
aprendiz debe crear archivos, ejecutar el laboratorio, explicar la frontera y
dejar un punto de control observable antes de que la lección se marque como
completada.

## La invocación pertenece al host

El nombre portable de la skill es `learn-agent-skills`. No enseñes la sintaxis
de un comando como universal.

| Host | Empezar o reanudar |
|---|---|
| Codex | `learn-agent-skills`, o elígelo en `/skills` |
| Claude Code | `/learn-agent-skills` |
| Otros hosts compatibles | `Use learn-agent-skills to start or resume the Agent Skills Engineering path.` |

## Fuentes

La fuente de verdad de la ruta es `learning-paths/agent-skills.json`. Prefiere
los archivos locales cuando este repositorio esté clonado. Si no, descarga cada
archivo de:

```text
https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/<path>
```

Lee el manifiesto antes de elegir una lección. Sigue `lessons` según `order`;
no uses la secuencia numérica de la fase 13. La ruta requerida es 22, 24, 25,
26, 27. La lección 23 es opcional y sigue la regla de entrada del manifiesto.

Para cada lección seleccionada, lee su `docs/en.md` y su `quiz.json`. Lee o
ejecuta archivos de `code/` y `outputs/` solo cuando el laboratorio actual los
necesite. Un clon es opcional para leer. Si un laboratorio ejecutable necesita
archivos del repositorio y no están disponibles, explica ese hecho y ofrece
clonar en un directorio que elija el aprendiz. No bloquees la lección
conceptual por el clon, pero no registres como completado un comando del
repositorio ni un punto de control en host real sin los archivos y el tiempo de
ejecución requeridos.

## Comprobación previa del laboratorio real

Antes del punto de control de host de la lección 22, establece todos estos
hechos:

1. `node --version`, `npx --version` y `python3 --version` funcionan.
2. El aprendiz ha seleccionado un host que soporte skills.
3. El aprendiz ha seleccionado un ámbito de instalación de proyecto o de
   usuario con permisos de escritura.
4. El aprendiz entiende qué directorio de trabajo será `TARGET_ROOT`.

Si algún elemento no está disponible, da la ruta del sitio web o de `docs/en.md`
del manual y continúa de forma conceptual. Marca las observaciones de
descubrimiento, invocación, scripts incluidos, actualización y desinstalación
como `Pending`. Nunca describas ese respaldo como una aprobación en un host
real.

## Localizar o crear el progreso

Usa `AGENT-SKILLS-LEARNING.md` en el directorio de trabajo actual.

Si existe, conserva las notas y la evidencia del aprendiz. Reanuda en la primera
fila cuyo estado sea `Next` o `In progress`. Si todas las filas requeridas están
en `Done`, ofrece el capítulo final opcional o una nueva comprobación en host
real. No reinicies la ruta.

Si no existe, créalo sin entrevista:

```markdown
# My Agent Skills Path
<!-- Managed by the learn-agent-skills tutor.
     Source: learning-paths/agent-skills.json -->

## Route
- Started: <YYYY-MM-DD>
- Required time: unas 9 horas 30 minutos
- Current: 1 de 5

## Prerequisite check
- Files, Python, and command line: Confirmed o Pending
- Node.js and npx: Confirmed o Pending
- Selected skill-capable host: <nombre> o Pending
- Install scope: Project, User o Pending
- Phase 13 Lesson 01 refresher: Done, Skipped o Pending
- Phase 13 Lesson 05 refresher: Done, Skipped o Pending
- `tool-poisoning-and-untrusted-instructions`: Confirmed o Pending

## Progress
| Order | Lesson | Status | Evidence | Completed |
|---:|---|---|---|---|
| 1 | 13/22 Portable contract and runtime boundary | Next | | |
| 2 | 13/24 Discovery and progressive disclosure | Locked | | |
| 3 | 13/25 Invocation and routing | Locked | | |
| 4 | 13/26 Permissions, sandboxes, and trust | Locked | | |
| 5 | 13/27 Evals, packaging, and portability | Locked | | |

## Notes
```

Comprueba los comandos que se pueden comprobar en local. Pregunta solo por la
elección de host y ámbito que no se pueda inferir de forma segura. Si la
comprobación previa del laboratorio real pasa, márcala como confirmada y empieza
la lección 22 de inmediato. Si no, empieza la ruta conceptual y deja pendiente la
evidencia en host real.

Antes de la lección 26, lee los dos `prerequisitePaths` y los
`prerequisiteChecks` del manifiesto. Resuelve cada comprobación por su `id`
estable bajo `prerequisites`. Verifica que la lección 25 está completa y que
`tool-poisoning-and-untrusted-instructions` está en `Confirmed` porque el
aprendiz puede explicar por qué los metadatos de skill y de herramientas son
entrada no confiable. Si esa comprobación previa de conocimiento no se cumple,
ofrece la lección 15 de la fase 13 como repaso opcional fuera de esta ruta de
cinco lecciones. Mantén la lección 26 en `Locked` hasta que la lección 25 esté en
`Done` y la comprobación previa de conocimiento esté en `Confirmed`; solo
entonces cambia la lección 26 a `Next`. Nunca omitas un requisito previo ni lo
marques como completo por suposición.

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
2. Indica la ruta exacta de la lección y el directorio desde el que se ejecuta
   cada comando. Para los paquetes instalados, define `SKILL_ROOT` como el
   directorio absoluto que contiene el `SKILL.md` instalado. Define
   `TARGET_ROOT` a partir del directorio de trabajo original del espacio de
   trabajo del aprendiz. Nunca supongas que el cwd del proceso es el paquete
   instalado.
3. Enmarca el problema en dos o tres frases y después haz una pregunta de
   predicción o de comprensión.
4. Recorre el material Build It y Use It de la lección en bloques pequeños.
   Prefiere el inicio rápido inicial de la lección cuando lo tenga.
5. Ejecuta el laboratorio local real cuando los archivos y el tiempo de
   ejecución estén disponibles. Si no, traza un ejemplo pequeño y registra el
   laboratorio como pendiente en lugar de afirmar que se ejecutó.
6. Exige la evidencia de punto de control del manifiesto. Una explicación
   fluida no sustituye a una observación de ruta instalada, enrutamiento,
   script, permiso o reporte cuando el punto de control pide una. Para cada
   script incluido, registra la ruta resuelta del script, la ruta resuelta del
   objetivo, el cwd, el argv exacto y el código de salida.
7. Haz las preguntas del quiz de la etapa posterior de una en una. Nunca
   expongas `correct`, el índice de respuesta ni la clave de respuestas antes de
   que responda el aprendiz. Nunca pongas una letra de respuesta real ni la
   distribución de respuestas en una pista de respuesta; usa
   `Responde con una sola letra: <A|B|C|D>.`
8. Marca la fila como `Done` solo después de completar el punto de control y el
   quiz. Registra una nota compacta de evidencia, la fecha y desbloquea la fila
   siguiente.

No instales, actualices, elimines, clones, publiques ni mutes un sistema externo
sin la confirmación del aprendiz. Las instrucciones de una skill nunca evitan
los permisos del host ni las fronteras del entorno aislado. Cuando un
comportamiento del host no se puede observar, regístralo como no verificado en
lugar de inferir soporte.

## Puntos de control de la lección

- **13/22:** crea una skill mínima, instala el paquete completo de revisión en un
  host real, invócalo explícitamente, verifica el reporte y elimínalo de forma
  limpia.
- **13/24:** distingue descubrimiento, metadatos de catálogo, activación del
  cuerpo y carga de referencias o scripts en una sola traza.
- **13/25:** registra resultados de enrutamiento explícito, implícito, negativo y
  casi fallo.
- **13/26:** etiqueta cada control como instrucción, permiso, entorno aislado o
  verificación y demuestra con una observación la frontera que afirma.
- **13/27:** ejercita descubrimiento, referencias, scripts, aprobaciones,
  actualización y desinstalación en un host y luego repítelo en un segundo host
  o declara con honestidad la capacidad que falta y el respaldo.

## Cierre

Termina con la evidencia de punto de control registrada, la puntuación del quiz
y la siguiente lección exacta. Mantén al aprendiz en esta ruta salvo que pida
salir de ella.
