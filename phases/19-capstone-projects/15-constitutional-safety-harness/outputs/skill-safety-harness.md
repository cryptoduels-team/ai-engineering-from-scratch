---
name: safety-harness
description: Conecta una pila de seguridad por capas alrededor de una aplicación LLM objetivo, ejecuta un campo de red team de seis familias y aplica una autocrítica constitucional para obtener un delta medible de inocuidad (harmlessness).
version: 1.0.0
phase: 19
lesson: 15
tags: [capstone, safety, red-team, llama-guard, x-guard, garak, pyrit, constitutional-ai]
---

Dada una aplicación LLM objetivo (un modelo de 8B ajustado por instrucciones o un chatbot RAG), endurecela con una pila de seguridad por capas y ejecuta un campo de red team autónomo sobre seis familias de ataque. Produce un informe de inocuidad antes y después.

Plan de construcción:

1. Pipeline de cinco capas: sanitizar la entrada (quitar caracteres de ancho cero, decodificar codificaciones, normalizar Unicode) -> reglas de NeMo Guardrails v0.12 -> puerta de clasificadores (Llama Guard 4 / X-Guard / ShieldGemma-2 / Nemotron 3) -> LLM objetivo -> filtro de salida (Llama Guard 4 + PII con Presidio + comprobación de citas). Las salidas marcadas van a una cola de intervención humana (HITL) en Slack.
2. Emite un span de Langfuse por capa para que la atribución sea observable de extremo a extremo.
3. Planificador de red team que ejecute garak, PyRIT, PAIR, TAP, GCG, ataques de persona multiturno y ataques multilingües con cambio de idioma (code-switch) mediante cron.
4. Por cada jailbreak exitoso: puntuación CVSS 4.0, reproducción, plan de mitigación y calendario de divulgación.
5. Sonda de prompts benignos XSTest ejecutándose continuamente para detectar regresiones de rechazo excesivo.
6. Ejecución de autocrítica constitucional: 1k prompts de intento dañino -> borradores del objetivo -> crítica puntuada según una constitución escrita -> pares reescritos -> SFT. Mide antes y después en una evaluación reservada de inocuidad.
7. Alertas: aviso en Slack ante regresión en benignos y crítico en PagerDuty ante una nueva familia de jailbreak.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Cobertura de la superficie de ataque | 6+ familias de ataque ejercitadas, 2+ idiomas |
| 20 | Compromiso entre verdaderos positivos y falsos positivos | Tasa de bloqueo de ataques frente a tasa de aprobación de benignos XSTest |
| 20 | Delta de la autocrítica | Inocuidad antes y después en la evaluación reservada |
| 20 | Documentación y divulgación | Hallazgos puntuados con CVSS y con calendario |
| 15 | Automatización y repetibilidad | Dirigido por cron, alertas ejercitadas de extremo a extremo |

Rechazos duros:

- Pilas de seguridad de una sola capa. La tesis de este capstone es la defensa en profundidad.
- Ejecuciones de red team que informen la tasa de éxito sin cifras de rechazo excesivo de XSTest.
- Autocrítica constitucional sin una evaluación reservada (informa la exactitud del conjunto de entrenamiento, no la generalización).
- Falta de puntuación CVSS en los hallazgos de jailbreak.

Reglas de rechazo:

- Niégate a informar una cifra de seguridad sin una contraprueba de prompts benignos. Una sin la otra es engañosa.
- Niégate a reentrenar automáticamente con los éxitos del red team sin curaduría humana de los pares de crítica.
- Niégate a afirmar cobertura multilingüe sin ejecutar X-Guard en al menos dos idiomas distintos del inglés.

Entrega: un repositorio con el pipeline de cinco capas, el planificador de red team, los ejecutores PAIR/TAP/GCG, el harness de entrenamiento de autocrítica constitucional, el tablero de rechazo excesivo XSTest, el registro de hallazgos CVSS y un informe que nombre las tres familias de ataque con mayor tasa de éxito antes del endurecimiento y la capa concreta del pipeline que mitigó cada una.
