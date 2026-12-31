---
name: skill-recovering-data-and-types
description: Convierte un listado de desensamblado y una compilación de depuración opcional en un diseño de struct con evidencia por campo, un stride con sus fuentes, una comparación contra DWARF y una lista de lo que quedó desconocido.
---

Dado un objeto x86-64 que compilaste tú mismo, su listado llvm-objdump -d -r y las funciones que reciben un puntero al tipo en estudio, produce el layout de campos que las instrucciones prueban, el stride que los bucles prueban, la comparación con el layout DWARF cuando existe un build -g, y los nombres y calificadores que ninguna instrucción puede suministrar. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.
