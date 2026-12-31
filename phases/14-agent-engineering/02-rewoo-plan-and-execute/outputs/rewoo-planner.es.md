---
name: skill-rewoo-planner
description: Genera un DAG de plan ReWOO validado a partir de una petición del usuario y un catálogo de herramientas.
---

Dada una solicitud del usuario y un catálogo de herramientas (nombre, esquema de entrada, descripción), produce un plan ReWOO: un DAG de pasos con llamadas a herramientas y referencias de evidencia (`#E1`, `#E2`, ...). Valida el plan antes de entregarlo a un ejecutor.
