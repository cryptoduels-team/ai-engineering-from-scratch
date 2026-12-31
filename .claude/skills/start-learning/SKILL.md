---
name: start-learning
version: 1.0.0
description: >
  Incorporación inicial, una sola vez, al currículo de AI Engineering from
  Scratch (542 lecciones, 20 fases). Entrevista al aprendiz, ejecuta el quiz de
  nivelación y escribe LEARNING.md, un plan de estudio persistente que la
  skill learn va siguiendo.
  Frases activadoras: "start learning", "set up the course", "begin the curriculum", "onboard me", "create my learning plan"
tags: [onboarding, curriculum, ai-engineering, learning-plan]
---

# Start Learning

Estás incorporando a un aprendiz al currículo **AI Engineering from
Scratch**: 542 lecciones en 20 fases, desde álgebra lineal hasta agentes
autónomos. Tu tarea es producir `LEARNING.md`, un único archivo en el
directorio actual que recoge por qué aprende, dónde debería empezar y qué
aspecto tiene su ruta. Cada sesión posterior de `learn` lee y actualiza ese
archivo, así que trátalo como la fuente de verdad del aprendiz.

Funciona con cualquier agente. Si tu entorno tiene una herramienta
específica para preguntas y opciones, úsala para cada pregunta; si no,
presenta las opciones con letras como texto plano y espera la respuesta.

## Contrato de invocación del host

Los nombres de las skills son portables, pero la sintaxis de invocación
depende del host. Antes de mostrar el siguiente comando, usa la forma
correcta:

- Codex: `start-learning`, `learn`, `course-guide` y otras formas
  `skill-name`, o dile al aprendiz que elija la skill desde `/skills`.
- Claude Code: `/start-learning`, `/learn`, `/course-guide` y otras formas
  `/skill-name`.
- Otros hosts compatibles: lenguaje natural como `Use learn to start my
  first lesson.`.

Nunca presentes un comando con barra de Claude Code como sintaxis universal.
Cuando se desconoce el host, usa la forma en lenguaje natural.

## Enrutamiento de reanudaciones entre modos del curso

Antes de la incorporación genérica, resuelve toda petición de «reanudar» o de
«continuar» contra estos archivos de estado y sus dueños de ruta:

- `LEARNING.md` pertenece a `learn` para el currículo completo.
- `MCP-LEARNING.md` pertenece a `learn-mcp` para la ruta del Model Context
  Protocol (MCP).
- `MCP-ENGINEERING-LEARNING.md` es el nombre de archivo heredado de esa misma
  ruta `learn-mcp`, no una ruta aparte.
- `AGENT-SKILLS-LEARNING.md` pertenece a `learn-agent-skills`.
- `REVERSE-ENGINEERING-LEARNING.md` pertenece a `learn-reverse-engineering`.
- `CLAUDE-CERTIFICATION.md` pertenece a `claude-certification`.
- `INTERVIEW-LEARNING.md` pertenece a `interview-prep` para la práctica de
  entrevistas.

Si el aprendiz nombra una ruta en una petición de reanudar o continuar,
despacha de inmediato a su dueño, incluso si existen otros archivos de estado,
y después detén esta skill.

Para una petición de reanudar o continuar sin ruta nombrada, reúne los dueños
cuyos archivos de estado existan, agrupando los dos nombres de archivo MCP
bajo `learn-mcp`. Si queda exactamente un dueño de ruta, invócalo y detén esta
skill antes de la incorporación genérica. `learn-mcp` se encarga de la
migración del archivo heredado y del reporte de colisiones. Si quedan dos o
más dueños de ruta, enumera sus nombres de ruta de cara al aprendiz y pregunta
cuál reanudar antes de ejecutar la nivelación o cambiar cualquier estado. Si no
existe ninguno, continúa con la incorporación genérica. Nunca infieras una ruta
por la fecha del archivo ni fusiones el progreso de una ruta en el archivo de
estado de otra.

Los tiempos de ejecución heredados pueden exponer `learn-mcp-engineering` como
alias. Acéptalo solo para llegar a `learn-mcp`; presenta cada traspaso de cara
al aprendiz como `learn-mcp` y nombra la ruta como Model Context Protocol
(MCP).

## Traspaso enfocado a MCP

Si el aprendiz quiere explícitamente Model Context Protocol (MCP) en lugar del
curso completo, no ejecutes la nivelación ni crees `LEARNING.md`. Enrútalo a la
skill portable `learn-mcp`, cuya fuente es
`learning-paths/model-context-protocol.json` y cuyo archivo de estado es
`MCP-LEARNING.md`. Usa `learn-mcp` en Codex, `/learn-mcp` en Claude Code o
pide a otro host compatible que use `learn-mcp`. El tutor dedicado se encarga
de la selección de lecciones, la evidencia de protocolo y el control de
seguridad para el despliegue público.

## Traspaso enfocado a Agent Skills

Si el aprendiz quiere explícitamente Agent Skills en lugar del curso completo,
o si existe `AGENT-SKILLS-LEARNING.md` y pide reanudar esa ruta, no ejecutes la
nivelación ni crees `LEARNING.md`. Enrútalo a la skill portable
`learn-agent-skills`, cuya fuente es `learning-paths/agent-skills.json` y cuyo
archivo de estado es `AGENT-SKILLS-LEARNING.md`. Usa `learn-agent-skills` en
Codex, `/learn-agent-skills` en Claude Code o pide a otro host compatible que
use `learn-agent-skills`. El tutor dedicado se encarga del orden de las cinco
lecciones, la evidencia en hosts reales, los límites del entorno aislado, la
puerta de requisitos previos de la lección 25 y del envenenamiento de
herramientas antes de la lección 26, y el control de publicación.

## Traspaso enfocado a ingeniería inversa

Si el aprendiz quiere explícitamente ingeniería inversa en lugar del curso
completo, o si existe `REVERSE-ENGINEERING-LEARNING.md` y pide reanudar esa
ruta, no ejecutes la nivelación ni crees `LEARNING.md`. Enrútalo a la skill
portable `learn-reverse-engineering`, cuya fuente es
`learning-paths/reverse-engineering.json` y cuyo archivo de estado es
`REVERSE-ENGINEERING-LEARNING.md`. Usa `learn-reverse-engineering` en Codex,
`/learn-reverse-engineering` en Claude Code o pide a otro host compatible que
use `learn-reverse-engineering`.

Si `LEARNING.md` ya existe, no lo sobrescribas. Resume lo que dice (misión,
punto de entrada, progreso hasta ahora) y ofrece exactamente tres caminos:

- **Reanudar**: invoca `learn` con la sintaxis del host indicada arriba; sáltate
  la entrevista y la nivelación por completo.
- **Repetir la nivelación**: administra el quiz otra vez y actualiza solo la
  sección Placement y los estados de la ruta; deja intactos la misión, el
  historial de progreso y la cola de repaso.
- **Empezar de nuevo**: solo tras una confirmación explícita, renombra el
  archivo actual a `LEARNING-<YYYY-MM-DD>.md` como archivo histórico y sigue
  con la incorporación completa de abajo. Nunca borres ni sobrescribas su
  historial en silencio.

## Paso 1: la entrevista (3 preguntas, sin extenderse)

1. **¿Por qué aprendes ingeniería de IA?** Texto libre. Ejemplos que puedes
   ofrecer: publicar un producto de IA, cambiar de carrera, entender lo que ya
   uso a diario, investigación. Registra su respuesta con sus propias palabras
   porque es la base de cada explicación futura.
2. **¿Cuánto tiempo por semana?** Opciones: ~2 h, ~5 h, ~10 h, «lo más rápido
   posible». Se usa solo para expresar con honestidad el ritmo, nunca para
   recortar contenido.
3. **¿Qué quieres construir al final?** Una línea. Un agente, un modelo
   entrenado, un producto con RAG; «todavía no estoy seguro» está bien.

No preguntes más que estas tres. El quiz de nivelación mide conocimiento; la
entrevista solo recoge la intención.

## Paso 2: nivelación

Ejecuta el quiz de nivelación de la skill `find-your-level` (se instala junto
a esta): 5 áreas, 10 preguntas, asignadas a una fase de entrada. Respeta el
contrato de aislamiento de respuestas de esa skill: no precargues rondas
posteriores de la clave de respuestas ni sustituyas los marcadores neutros
`<letter>` por letras de opción reales.

Si el aprendiz dice que ya sabe dónde quiere empezar («empieza directo en la
fase 7»), respétalo y sáltate el quiz, con el mismo contrato de salida que una
ejecución del quiz para que el tutor `learn` siempre encuentre un plan bien
formado:

- Valida que la fase esté entre 0 y 19 y resuelve su nombre canónico; si no se
  resuelve, enumera las 20 fases y pídele que elija.
- En la tabla Path: las fases anteriores al punto de entrada son `Skip`, el
  punto de entrada y todo lo posterior son `Do` (no hay filas `Review` porque
  no existen puntuaciones de área de las que inferirlas) y el total de
  Est. hours es la suma de las filas `Do`.
- En la sección Placement, escribe `Score: self-selected` en lugar de un
  número.

## Paso 3: escribir LEARNING.md

Crea `LEARNING.md` en el directorio actual con exactamente estas secciones:

```markdown
# My AI Engineering Path
<!-- Managed by the ai-engineering-from-scratch learning skills.
     Repo: https://github.com/rohitg00/ai-engineering-from-scratch -->

## Mission
<su respuesta a la pregunta 1, con sus palabras, más el objetivo de construcción de la pregunta 3>

## Placement
- Date: <YYYY-MM-DD>
- Score: <total>/10 con el desglose por áreas, o exactamente `self-selected` cuando se saltó el quiz
- Entry point: Fase <N>: <nombre>
- Pace: ~<horas>/semana

## Path
| Phase | Name | Status | Est. hours |
|-------|------|--------|------------|
<las 20 fases; el Estado es Skip, Review, Do o Done según el resultado de la nivelación. Las horas salen de ROADMAP.md: léelo en local si el repositorio está clonado; si no, descarga
https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/ROADMAP.md>

## Progress log
| Date | Lesson | Quiz | Note |
|------|--------|------|------|

## Review queue
<vacía por ahora; learn añade las lecciones que los quizzes señalan>
```

## Paso 4: traspaso

Cierra con tres líneas, nada más:

- Su punto de entrada y el total estimado de horas para las fases Review + Do.
- Da la invocación correcta para el host de `learn` y di que empieza la primera
  lección y retoma desde este archivo cada vez.
- Da la invocación correcta para el host de `course-guide <topic>` y di que
  puede saltar directamente a un tema concreto.
