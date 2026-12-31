---
name: skill-parallel-call-safety-check
description: Indica en el campo parallel_safe si cada herramienta puede ejecutarse en paralelo. Identifica las dependencias de orden y el riesgo de superar los límites de solicitudes de los servicios externos.
---

Dado un registro de herramientas (lista de herramientas con nombres, descripciones y ejecutores), devuelve una copia anotada con los campos parallel_safe: bool, ordering_deps: [tool_name] y rate_limit_group: name añadidos.
