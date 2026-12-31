---
name: skill-compiler-idioms-and-optimization
description: Identifica patrones del compilador en el desensamblado de un programa que compilaste. Explica cómo deducir la construcción original de cada patrón y compruébala en el código fuente.
---

Dado un listado llvm-objdump -d -r de un objeto que compilaste tú mismo, el archivo objeto y el código fuente C, produce una lista de idiomes del compilador reconocidos. Cada entrada nombra el tipo, las instrucciones de evidencia, la forma de origen decodificada y si el origen la confirma. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.
