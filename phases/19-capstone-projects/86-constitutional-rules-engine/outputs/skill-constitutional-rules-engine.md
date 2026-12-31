---
name: skill-constitutional-rules-engine
description: Motor de reglas declarativo en YAML para restricciones de salida, con severidad, explicación, operaciones de corrección y un diff estructurado
version: 1.0.0
phase: 19
lesson: 86
tags: [safety, rules, constitutional]
---

# Motor de reglas constitucionales

Una constitución es un archivo YAML. Cada regla tiene `name`, `severity` (low | medium | high), `applies_when` (predicado), `must` (predicado), `explanation` y, opcionalmente, `fix`.

## Predicados

Atómicos:

- `contains_regex` / `not_contains_regex`
- `starts_with_regex` / `ends_with_regex`
- `max_words` / `min_words`

Composicionales:

- `all_of: [...predicates]`
- `any_of: [...predicates]`
- `not_: predicate`

## Operaciones de corrección

- `append_if_missing: <suffix>`
- `prepend_if_missing: <prefix>`
- `replace_regex: { pattern: <regex>, replacement: <text> }`

## Salida del motor

`Engine.evaluate(text) -> EngineReport` devuelve un `RuleResult` por regla con `status` en `pass`, `violation` o `not_applicable`. `report.violations()` filtra hasta las infracciones y `report.max_severity()` devuelve la peor severidad presente.

## Artefacto

`outputs/rules_report.json` lleva el borrador, la versión revisada y el diff estructurado de cada caso.

