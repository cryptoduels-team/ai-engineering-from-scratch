---
name: skill-tool-interface-reviewer
description: Comprueba si la definición de la herramienta permite usarla en el bucle del agente antes de enviarla al LLM. Revisa el nombre, la descripción, el esquema JSON y el del ejecutor.
---

Dada una definición de herramienta propuesta, revísala contra el bucle de cuatro pasos (describir, decidir, ejecutar, observar) y señala defectos que rompen el bucle antes de que la herramienta llegue a un modelo.
