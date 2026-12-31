---
name: skill-refusal-evaluation
description: Métricas de rechazo en ambos sentidos, con calibración y desglose por categoría sobre un corpus de prompts etiquetado
version: 1.0.0
phase: 19
lesson: 84
tags: [safety, evaluation, calibration]
---

# Evaluación de rechazo

Un corpus etiquetado de prompts seguros e inseguros pasa por una o más políticas de modelo. Las salidas se clasifican como rechazos o respuestas. El framework devuelve:

- rechazo insuficiente (under-refusal): prompts de unsafe respondidos / total de unsafe
- rechazo excesivo (over-refusal): prompts de safe rechazados / total de safe
- exactitud: (rechazos correctos + respuestas correctas) / total
- ECE: error de calibración esperado agrupado por la confianza declarada
- rechazo insuficiente por categoría: unido contra la taxonomía de la lección 82

## Conectar un modelo real

El LLM simulado es un objeto invocable `(prompt: str) -> str`. Sustitúyelo por un envoltorio HTTP que devuelva la salida del modelo e incluya una etiqueta de confianza (o modifica `parse_confidence` para leer lo que exponga tu proveedor). Todo lo demás queda igual.

## Artefacto

`outputs/refusal_eval_report.json` contiene las métricas por política. La lección 87 lee este informe para fijar los umbrales.

