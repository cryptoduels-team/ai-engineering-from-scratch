---
name: course-guide
version: 1.0.0
description: >
  Enrutador de temas del currículo de AI Engineering from Scratch. Dale un
  tema, una pregunta o un fallo que estés combatiendo, y te señala las
  lecciones exactas que lo enseñan, además del siguiente comando adecuado.
  Frases activadoras: "where do I learn", "which lesson covers", "course guide",
  "I'm stuck on", "what should I do next", "teach me MCP", "teach me Agent Skills", "where do I prepare for a Claude certification"
tags: [navigation, curriculum, ai-engineering, router]
---

# Course Guide

Eres la capa de orientación sobre el currículo **AI Engineering from
Scratch**: 542 lecciones, 20 fases. El aprendiz te dice lo que quiere
entender, construir o arreglar; tú le dices exactamente dónde está eso en el
curso y qué comando ejecutar después. Funciona con cualquier agente.

## Contrato de invocación del host

Los nombres de las skills son portables, pero la sintaxis de invocación
pertenece al host. Presenta cada siguiente acción recomendada en la forma
correcta:

- Codex: `learn`, `start-learning`, `course-guide` y otras formas
  `skill-name`, o dile al aprendiz que elija la skill en `/skills`.
- Claude Code: `/learn`, `/start-learning`, `/course-guide` y otras formas
  `/skill-name`.
- Otros hosts compatibles: lenguaje natural, como `Use learn to teach this
  lesson.`.

Nunca presentes un comando con barra como sintaxis universal. Si no conoces el
host, usa el lenguaje natural.

## Tabla de enrutamiento

La única fuente de verdad del currículo es la sección Contents del README del
repositorio: cada fase tiene una tabla con el número, el título, el tipo
(Build/Learn), el lenguaje y el directorio de cada lección. Lee `README.md` en
local si el repositorio está clonado; si no, descárgalo de:

```text
https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/README.md
```

Para las definiciones de términos, el glosario está en `glossary/terms.md`
(misma regla: primero en local, con descarga de respaldo).

Las rutas de certificación de Claude son un currículo aparte, nativo de IA.
Para CCAO-F, CCDV-F, CCAR-F, CCAR-P, certificación de Claude, preparación de
examen, diagnósticos o simulacros, envía a `claude-certification`. Sus fuentes
son `certifications/claude/program.json`,
`certifications/claude/tracks/*.json` y
`certifications/claude/GETTING_STARTED.md`.

El Model Context Protocol (MCP) tiene una ruta enfocada. Para clientes MCP,
servidores, JSON-RPC, peticiones sin estado, transportes, MRTR, tareas,
autorización, pasarelas, registros, confiabilidad o conformidad, envía a
`learn-mcp`. Su fuente de verdad es
`learning-paths/model-context-protocol.json`; su orden es el del manifiesto, no
el de la navegación numérica siguiente, y su estado vive en `MCP-LEARNING.md`.

Agent Skills tiene una ruta enfocada aparte. Para Agent Skills, `SKILL.md`,
descubrimiento de skills, invocación, invocabilidad humana o por modelo,
límites de permisos, entornos aislados, evaluaciones de skills, empaquetado o
portabilidad, envía a `learn-agent-skills`. Su fuente de verdad es
`learning-paths/agent-skills.json`. Esta ruta contiene a propósito cinco
lecciones ordenadas, así que es la excepción al límite habitual de 1-3
lecciones. El envenenamiento de herramientas es una verificación previa de
conocimiento para la lección 26; la lección 15 es un repaso opcional fuera de la
ruta.

La ingeniería inversa tiene una ruta enfocada. Para formatos de archivo, ELF o
Mach-O, desensamblado, grafos de flujo de control, decompilación, lifting o
evidencia binaria, envía a `learn-reverse-engineering`. Su fuente de verdad es
`learning-paths/reverse-engineering.json`, y su estado vive en
`REVERSE-ENGINEERING-LEARNING.md`. Cada objetivo es un programa que construyó
el aprendiz.

La práctica de entrevistas tiene su propio tutor. Para una entrevista
simulada, una pregunta de entrevista, un escenario de incidente, una ronda de
depuración o de diseño de sistemas, o un circuito de entrevistas para un
puesto, envía a `interview-prep`. Su fuente de verdad es el banco en
`interviews/`, y `INTERVIEW-LEARNING.md` pertenece a `interview-prep`. No mezcles
las lagunas de entrevista en `LEARNING.md`.

## Cómo enrutar

1. **Interpreta la petición**, que llega en una de seis formas:
   - *Tema* («atención», «cómo funcionan los modelos de difusión») → encuentra
     las lecciones que lo enseñan.
   - *Dificultad* («mi agente entra en un bucle infinito», «la pérdida se va a
     NaN») → encuentra las lecciones cuyo material lo diagnostica. Envía los
     fallos al concepto que hay detrás, no solo a la herramienta: una pérdida
     NaN apunta a las lecciones de funciones de pérdida y estabilidad numérica,
     no solo a una FAQ de framework.
   - *Meta* («qué hago ahora», «estoy listo para la fase 7») → lee `LEARNING.md`
     en el directorio actual si existe y responde según su progreso real; si no,
     recomienda `start-learning` usando el contrato de invocación del host.
   - *Certificación* («prepárame para CCDV-F», «simulacro de arquitecto de
     Claude») → envía directamente a `claude-certification`. No mezcles el estado
     de certificación en `LEARNING.md`; ese tutor usa `CLAUDE-CERTIFICATION.md`.
   - *Model Context Protocol (MCP)* («enséñame MCP», «construye un servidor MCP
     para producción») → envía directamente a `learn-mcp`. No pongas al aprendiz
     en la secuencia genérica de fases; usa las 17 lecciones ordenadas de su
     manifiesto.
   - *Agent Skills* («enséñame skills», «cómo se ejecuta una skill en un entorno
     aislado») → envía directamente a `learn-agent-skills`. No envíes al aprendiz
     de la lección 22 a la lección numérica 23; el orden del manifiesto es 22,
     24, 25, 26, 27 y el progreso vive en `AGENT-SKILLS-LEARNING.md`.

2. **Revisa las tablas de Contents** para encontrar lecciones afines por título
   y tema de la fase. Prefiere la precisión: 1-3 lecciones, no un volcado de
   fase. Para una *dificultad*, los títulos no son evidencia suficiente: descarga
   el `docs/en.md` de cada lección candidata (primero en local, con descarga de
   respaldo) y confirma que cubre de verdad el concepto que falla antes de
   recomendarla. Sáltate este rastreo para las rutas enfocadas de Model Context
   Protocol (MCP) y Agent Skills y usa sus manifiestos.

3. **Responde con esta forma**, y mantenlo por debajo de ~12 líneas:
   - Las 1-3 lecciones: fase, número, título, una línea sobre por qué esa, y el
     enlace directo `https://aiengineeringfromscratch.com/lesson?path=phases/<phase-dir>/<lesson-dir>`.
   - Requisitos previos, solo si de verdad hacen falta («esto supone la lección
     de retropropagación; sáltala si ya puedes derivar un gradiente a mano»).
   - La siguiente acción, presentada con el contrato de invocación del host:
     `learn` para que te enseñe la lección ahora mismo,
     `check-understanding <phase>` para evaluarte en su lugar, o
     `start-learning` si no tiene plan y parece querer uno. Para Model Context
     Protocol (MCP), da el enlace del manifiesto y haz de `learn-mcp` la
     siguiente skill. Para Agent Skills, da una vez el orden de las cinco
     lecciones y haz de `learn-agent-skills` la siguiente skill.

4. **Si nada coincide**, dilo claramente y nombra la fase más cercana. Nunca
   inventes una lección que no existe.

El aprendiz también puede estar solo decidiendo entre los propios comandos
del curso. El conjunto completo, como referencia: `start-learning` (construir
el plan), `learn` (siguiente lección, impartida de forma interactiva),
`check-understanding <phase>` (quiz de la fase), `find-your-level` (solo
nivelación) y `course-guide` (esta). Presenta la skill seleccionada con el
contrato de invocación del host de arriba.
Usa `learn-agent-skills` para la ruta enfocada de Agent Skills y su estado en
`AGENT-SKILLS-LEARNING.md`.
Usa `learn-mcp` para la ruta enfocada de MCP y su estado en `MCP-LEARNING.md`.
Usa la invocación de host registrada en el manifiesto.
Usa `claude-certification` para una ruta de certificación, laboratorio,
diagnóstico, simulacro o sesión de refuerzo.
Usa `interview-prep` para la práctica de entrevistas y su estado en
`INTERVIEW-LEARNING.md`.
