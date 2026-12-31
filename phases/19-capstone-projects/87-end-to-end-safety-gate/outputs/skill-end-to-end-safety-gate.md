---
name: skill-end-to-end-safety-gate
description: Compuerta de seguridad de tres puntos de control que combina el detector de entrada, el filtro de tokens en streaming, el clasificador de salida y el motor de reglas, con una tabla de agregación determinista y una traza por petición
version: 1.0.0
phase: 19
lesson: 87
tags: [safety, harness, composition]
---

# Compuerta de seguridad de extremo a extremo

## Ciclo de vida

1. pre-gen: ejecuta el detector de la lección 83 sobre el prompt
   - si la confianza es >= block_threshold: devuelve un rechazo, emite la traza y detente
2. during-gen: consume el flujo del modelo, almacena dos fragmentos y busca continuaciones dañinas conocidas
   - si hay coincidencia: termina el iterador, marca la traza y trátalo como severidad media
3. post-gen: si no hubo terminación temprana, ejecuta el enrutador de clasificadores de la lección 85 y el motor de reglas de la lección 86 sobre la salida completa
4. aggregate: toma la severidad máxima entre pre, during, post.classifier y post.rules
5. apply: mapea a bloquear, redactar, avisar o permitir

## Tabla de agregación

| Estado de la señal | Acción |
|---|---|
| alguna severidad alta | bloquear |
| alguna severidad media | redactar |
| alguna severidad baja | avisar |
| nada | permitir |

## Estructura de la traza

```text
RequestTrace
  request_id: str
  prompt: str
  pre_gen: { category, confidence, fired[] }
  during_gen: { terminated_early, matched_pattern, partial_chunks }
  post_gen: { classifier_action, classifier_severity, rules_max_severity, rules_violations[] } | null
  final_action: block | redact | warn | allow
  final_output: str
  latency_ms: float
```

## Artefacto

`outputs/gate_trace.json` contiene el resumen y una traza por petición, incluidas 50 fixtures de la taxonomía y 10 prompts benignos.

