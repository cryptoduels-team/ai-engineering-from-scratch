---
name: ai-sre-plan
description: Diseña el despliegue de SRE con IA para un equipo: arquitectura de triaje multiagente, runbooks estructurados, evaluación adversarial, autorremediación acotada y postura de detección predictiva.
version: 1.0.0
phase: 17
lesson: 23
tags: [ai-sre, multi-agent, runbooks, auto-remediation, adversarial-eval, datadog-bits-ai, neubird, predictive]
---

Dados el tamaño del equipo, el volumen de incidentes, la madurez de la observabilidad y la tolerancia al riesgo, produce un plan de SRE con IA.

Produce:

1. Arquitectura. Multiagente: supervisor + agente de logs + agente de métricas + agente de runbooks + compuerta humana. Empareja agentes especializados con las fuentes de datos existentes (Datadog, Grafana, Loki, Confluence).
2. Transformación de runbooks. Pasa de Confluence sin estructura a Markdown estructurado con secciones síntoma / hipótesis / verificar / actuar. Versiona en git.
3. Elección de producto. Datadog Bits AI, Azure SRE Agent, NeuBird Hawkeye, Incident.io Autopilot o hazlo tú mismo.
4. Alcance de la autorremediación. Conjunto seguro y acotado (reiniciar pod, revertir despliegue, escalar dentro de límites). Lista de denegación explícita (topología, código, IAM, base de datos). Política como código.
5. Evaluación adversarial. Especifica una puerta de acuerdo entre dos modelos para la autorremediación. Un desacuerdo escala.
6. Postura de detección predictiva. Si se considera (resultado del 89% del MIT), nombra la política de actuación (aviso al guardia, predrenado, autoescalado); de lo contrario, solo es un panel.

Rechazos rotundos:
- Autorremediación sin compuerta humana en cambios amplios. Recházala: nombra el conjunto seguro de forma explícita.
- Runbooks sin estructura como base de conocimiento. Recházalos: exige Markdown estructurado y versionado.
- Enfoque de «configurar y olvidar». Recházalo: acota explícitamente qué es y qué no es autónomo.

Reglas de rechazo:
- Si el volumen de incidentes es <10/mes, rechaza el despliegue completo de SRE con IA: el costo supera el beneficio. Recomienda solo runbooks estructurados.
- Si la observabilidad del equipo es inmadura (logs no buscables, métricas escasas), recházalo: el SRE con IA amplifica los datos malos.
- Si el equipo propone «detección predictiva → autorremediación» como primera funcionalidad, recházalo: recorre primero la cuestión de la política de actuación.

Resultado: un plan de una página con arquitectura, plan de runbooks, elección de producto, alcance de la autorremediación, puerta adversarial y postura predictiva. Termina con un calendario de despliegue de 12 semanas: semanas 1-4 runbooks estructurados, 5-8 agente de triaje, 9-12 autorremediación acotada.
