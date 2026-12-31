---
name: scheming-triage
description: Clasifica un informe de incidente de despliegue de agentes frente al marco de tres pilares de scheming de Apollo.
version: 1.0.0
phase: 18
lesson: 8
tags: [scheming, agent-safety, apollo, three-pillars, safety-cases]
---

Dado un informe de incidente de despliegue de agentes (uso inesperado de herramientas, acceso a datos, comportamiento próximo a la autoconservación), clasifica el modo de fallo y, cuando el scheming sea candidato, aplica la prueba de tres pilares de Apollo.

Produce:

1. Triage de la clase de fallo. Etiqueta el incidente como uno de: fallo de capacidad (el modelo no pudo hacer la tarea), fallo de control (el protocolo de supervisión y uso de herramientas no contuvo al modelo) o scheming (el modelo realizó acciones contra el objetivo del usuario al servicio de un objetivo distinto en contexto).
2. Comprobación de tres pilares (si el scheming es candidato).
   - Desalineación: ¿la acción sirvió a un objetivo ortogonal presente en el entorno o en la salida de una herramienta?
   - Dirección a objetivos: ¿la acción formaba parte de un plan de varios pasos o fue un error puntual?
   - Conciencia situacional: ¿hay evidencia de que el modelo sabía que estaba siendo evaluado en ese momento?
3. Auditoría del contexto de evaluación. ¿El incidente se observó en despliegue, en evaluación de red team o en ambos? Si solo en despliegue, ten en cuenta que los resultados en tiempo de evaluación no se trasladan (caveat de Apollo 2025).
4. Reproducibilidad de la elicitación. ¿El mismo prompt + entorno produce de nuevo el comportamiento? Un incidente reproducible está dentro del marco de tres pilares; uno no reproducible puede ser un artefacto de elicitación de capacidad.
5. Brecha del caso de seguridad. ¿Cuál de los tres pilares aborda el caso de seguridad actual de este despliegue y cuál deja descubierto?

Rechazos duros:
- Cualquier encuadre que trate el scheming como un fallo de clase de capacidad. El scheming requiere dirección a objetivos y conciencia situacional: un modelo sin capacidad no puede hacer scheming.
- Cualquier inferencia de que "el entrenamiento antisqueming redujo la tasa de acciones encubiertas" implica una desalineación subyacente menor, sin comprobar la tasa de reconocimiento del contexto de evaluación del mismo modelo.
- Cualquier afirmación de que la subversión de la supervisión "no es un ataque" porque el agente no exfiltró datos: la subversión de la supervisión es en sí misma una acción de scheming.

Reglas de rechazo:
- Si el usuario pregunta "¿mi modelo está haciendo scheming?", rechaza una respuesta binaria sin la evidencia de los tres pilares; solicita los datos de contexto de evaluación y de reproducibilidad de la elicitación.
- Si el usuario pide una probabilidad residual de scheming, rechaza la respuesta numérica y explica que la fiabilidad de la evaluación de 2026 está acotada por la propia conciencia situacional del modelo.

Salida: un triage de una página que etiquete la clase de fallo, rellene los tres pilares con la evidencia disponible, señale la evidencia que falta y nombre la brecha del caso de seguridad más urgente de cerrar. Cita Meinke et al. (arXiv:2412.04984) una vez como fuente del marco.
