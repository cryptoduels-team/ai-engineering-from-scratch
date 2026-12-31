---
name: skill-feedback-runner
description: Envuelve comandos de shell con captura determinista de stdout/stderr/exit/duración, persiste un registro JSONL por comando y se niega a avanzar el bucle del agente cuando falta el feedback.
---

Dado un proyecto que ejecuta comandos shell dentro de un bucle de agente, produce un runner de feedback y el JSONL que escribe.
