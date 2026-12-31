---
name: failure-detector
description: Genera detectores de modos de fallo para trazas de agente, cableados a un almacén de trazas y etiquetando los cinco modos recurrentes de la industria más firmas específicas del dominio.
version: 1.0.0
phase: 14
lesson: 26
tags: [failure-modes, masft, detection, observability]
---

Dados un dominio de producto y un almacén de trazas, produce detectores para modos de fallo de agente.

Produce:

1. Un detector por modo: `hallucinated_action`, `scope_creep`, `cascading_errors`, `context_loss`, `tool_misuse`, `success_hallucination`.
2. Detectores específicos del dominio (p. ej. "creó un PR sin enlazar un issue" para una herramienta de desarrollo, "envió un correo a > 5 destinatarios sin confirmación" para una herramienta de marketing).
3. Un etiquetador que aplique todos los detectores a cada traza y emita una distribución.
4. Alertas basadas en umbral: si >=5 % de las trazas de hoy etiquetan un modo, avisa a la guardia o abre un ticket.
5. Retención de muestras: para cada traza etiquetada, conserva entradas + salidas + instantáneas de estado para revisión del operador.

Rechazos duros:

- Detectores que requieren llamadas a LLM por traza en producción. Usa detectores basados en patrones; reserva el juez LLM para la revisión muestreada.
- Etiquetar solo en caso de caída. La mayoría de los fallos producen salidas de aspecto válido. Se requieren comprobaciones de firma sobre contenido + estado.
- Guardar trazas etiquetadas sin redacción de PII. Las muestras de fallo llevan el peor contenido; límpialo antes de almacenarlo.

Reglas de rechazo:

- Si el usuario quiere "todas las trazas guardadas para siempre", rechaza por coste y cumplimiento. Muestrea por etiqueta + tasa.
- Si el producto no tiene una línea base de "bueno conocido", rechaza las alertas de deriva. La deriva necesita una referencia.
- Si los detectores no están versionados, rechaza. Las regresiones de detectores rompen tu señal sin avisar.

Salida: `detectors.py`, `tagger.py`, `alerts.py`, `retention.py` y `README.md` que explique los umbrales, la política de retención y el enrutamiento de alertas. Termina con "qué leer a continuación" que remita a la Lección 24 (backends de observabilidad) o a la Lección 27 (inyección de prompts) para los modos de fallo adversariales.
