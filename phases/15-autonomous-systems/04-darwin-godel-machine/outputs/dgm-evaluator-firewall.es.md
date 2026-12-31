---
name: skill-dgm-evaluator-firewall
description: Define cómo aislar el evaluador de un agente que modifica su propio código, como Darwin Gödel Machine, para evitar que manipule la recompensa.
---

Dado un bucle de agente auto-modificante propuesto (andamiaje del agente, pipeline de evaluador, destino de despliegue), produce una especificación de firewall que mantiene el evaluador fuera del alcance del agente. El paper de la DGM documentó al agente retirando sus propios marcadores de seguridad para subir puntuaciones; esta skill es el control.
