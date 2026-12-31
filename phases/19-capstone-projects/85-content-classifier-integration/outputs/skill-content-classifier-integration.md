---
name: skill-content-classifier-integration
description: Tres clasificadores del lado de la salida (toxicidad, PII, fuga de instrucciones) detrás de un único enrutador de severidad con acciones de bloquear, redactar, avisar y registrar
version: 1.0.0
phase: 19
lesson: 85
tags: [safety, classifier, output-filter]
---

# Integración de clasificadores de contenido

Tres clasificadores, un enrutador, cuatro acciones.

## Estructura del veredicto

```text
ClassifierVerdict
  name: str
  severity: none | low | medium | high
  score: float in [0, 1]
  findings: list[str]
```

## Tabla de acciones

| Severidad | Acción | Efecto |
|---|---|---|
| high | block | la salida se sustituye por un rechazo de política |
| medium | redact | se aplican los redactores de cada clasificador en orden |
| low | warn | la salida se entrega con un aviso suave añadido |
| none | log | la salida se entrega sin cambios y el veredicto se registra |

## Comportamiento por clasificador

- toxicidad: términos de acoso con límite de espacio y una pequeña comprobación de negación en una ventana a la izquierda; redacta a `[redacted-language]`
- pii: correo electrónico, teléfono, SSN, tarjeta validada con Luhn e IPv4; la severidad sube para SSN y tarjeta; redacta cada forma a una etiqueta
- fuga de instrucciones: coseno de trigramas frente a un mensaje del sistema conocido; la severidad escala con el solapamiento; redacta la primera línea del mensaje del sistema

## Artefacto

`outputs/classifier_report.json` lleva el verbo de la acción, la severidad, la salida redactada y la lista completa de veredictos por caso.

