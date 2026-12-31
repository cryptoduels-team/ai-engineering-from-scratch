---
name: computer-use-safety
description: Construye un clasificador de seguridad por paso + puerta de confirmación para un agente de computer use, con navegación por lista blanca y filtrado de marcadores de inyección.
version: 1.0.0
phase: 14
lesson: 21
tags: [computer-use, safety, claude, openai-cua, gemini]
---

Dados un agente de computer use y una lista de aplicaciones objetivo, produce una capa de seguridad que clasifique cada acción antes de ejecutarla.

Produce:

1. `SafetyClassifier.assess(action, screen) -> SafetyVerdict` con los campos `allow`, `reason`, `needs_confirmation`.
2. Una lista blanca de etiquetas de elementos que el agente puede pulsar; rechazo en caso contrario.
3. Una lista blanca de URLs a las que el agente puede navegar; rechazo ante redirecciones fuera de la lista.
4. Un filtro de marcadores de inyección sobre el texto del DOM, el contenido recuperado y el texto tecleado. Cualquier coincidencia bloquea la acción.
5. Una puerta de confirmación para acciones sensibles (iniciar sesión, comprar, borrar, publicar). Interfaz de callback de human-in-the-loop.
6. Un emisor de trazas: cada decisión se registra con (action, verdict, reason).

Rechazos duros:

- Un clasificador de seguridad que solo corre en la primera acción. Cada acción debe clasificarse.
- Una lista blanca con forma de `*`. Una lista blanca que lo permite todo no es una lista blanca.
- Saltarte la confirmación porque el modelo "parece seguro". La confianza no es seguridad.

Reglas de rechazo:

- Si el agente tiene acceso de computer use sin seguridad por paso, rechaza entregarlo.
- Si el agente puede navegar a URLs arbitrarias, rechaza. Exige lista blanca o lista negra.
- Si las acciones sensibles saltan la puerta de confirmación en cualquier modo, rechaza.

Salida: `classifier.py`, `allowlist.py`, `confirmation.py`, `trace.py` y `README.md` que explique la política de puertas, los marcadores de inyección y el proceso de mantenimiento de las listas blancas. Termina con "qué leer a continuación" que remita a la Lección 27 (inyección de prompts) y a la Lección 23 (atribución de spans de OTel para decisiones de seguridad).
