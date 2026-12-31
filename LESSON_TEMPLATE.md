# Plantilla de lección

Usa esta plantilla al crear una lección nueva. Copia la estructura de carpetas y completa el contenido.

## Estructura de carpetas

| Ruta | Qué contiene |
|---|---|
| `code/main.py` | implementación principal |
| `code/main.ts` | versión en TypeScript, si aplica |
| `code/main.rs` | versión en Rust, si aplica |
| `code/main.jl` | versión en Julia, si aplica |
| `code/tests/` | 5 pruebas o más |
| `notebook/lesson.ipynb` | cuaderno de Jupyter para experimentar |
| `docs/en.md` | documentación de la lección |
| `quiz.json` | 6 preguntas: 1 previa, 3 de control, 2 posteriores |
| `outputs/prompt-*.md` | prompts producidos por esta lección |
| `outputs/skill-*.md` | habilidades producidas por esta lección |

## Formato de documentación (docs/en.md)

```markdown
# [Lesson Title]

> [One-line motto — the core idea that sticks]

**Type:** Build | Learn
**Languages:** Python, TypeScript, Rust, Julia (list what's used)
**Prerequisites:** [List prior lessons needed]
**Time:** ~[estimated time] minutes

## El problema

[2-3 párrafos. ¿Qué no puedes hacer sin esto? ¿Por qué debería importarte?
Sé concreto: muestra un escenario en el que no conocer esto te perjudica.]

## El concepto

[Explica con diagramas e intuición. Aún sin código.
Usa diagramas Mermaid o SVG, tablas o un bloque `figure` registrado. Nada de diagramas ASCII.
Construye modelos mentales antes de la implementación.]

## Construir

[Implementación paso a paso desde cero.
Empieza por la versión más simple y luego añade complejidad.
Cada bloque de código debe poder ejecutarse por sí solo.]

### Paso 1: [Nombre]

[Explicación]

    [bloque de código]

### Paso 2: [Nombre]

[Explicación]

    [bloque de código]

[...continúa...]

## Usar

[Ahora muestra cómo hacen lo mismo los frameworks y las bibliotecas.
Compara tu versión desde cero con la versión de la biblioteca.
Esto demuestra el concepto e introduce herramientas prácticas.]

## Publicar

[¿Qué artefacto reutilizable produce esta lección?
Puede ser un prompt, una habilidad, un agente, un servidor MCP o una herramienta.
Inclúyelo aquí y guárdalo en la carpeta outputs/.]

## Ejercicios

1. [Fácil: refuerza el concepto central]
2. [Medio: aplícalo a un problema distinto]
3. [Difícil: amplíalo o combínalo con lecciones anteriores]

## Términos clave

| Término | Lo que se dice | Lo que significa en realidad |
|------|----------------|----------------------|
| [término] | [idea errónea común] | [definición real] |

## Lecturas adicionales

- [Recurso 1](url) — [por qué vale la pena leerlo]
- [Recurso 2](url) — [por qué vale la pena leerlo]
```

## Guías para los archivos de código

- El código debe ejecutarse sin errores
- Sin comentarios: el código debe explicarse por sí solo
- Usa el lenguaje que mejor se ajuste al tema
- Incluye un `requirements.txt` o equivalente si hay dependencias
- Empieza simple y añade complejidad
- Cada función y cada clase deben tener un propósito claro

## Formato de los archivos de salida

### Prompts

```markdown
---
name: prompt-name
description: What this prompt does
phase: [phase number]
lesson: [lesson number]
---

[Prompt content]
```

### Habilidades

```markdown
---
name: skill-name
description: What this skill teaches
version: 1.0.0
phase: [phase number]
lesson: [lesson number]
tags: [relevant, tags]
---

[Skill content]
```
