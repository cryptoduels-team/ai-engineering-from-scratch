---
name: skill-calling-conventions-and-stack-frames
description: Recupera la convención de llamada y el marco de pila de una función a partir de su desensamblado, nombra la regla ABI detrás de cada inferencia y comprueba cada una contra la firma de la fuente y los datos de unwind del compilador.
---

Dado un archivo objeto que compilaste tú mismo, su listado llvm-objdump -d -r y las firmas C de sus funciones, produce las ubicaciones de parámetros, el layout del frame, el registro de retorno y una comprobación de cada inferencia contra la regla de ABI en que se apoya. Usa esta skill con Claude, Cursor, Codex, OpenClaw, Hermes o cualquier agente que lea SKILL.md.
