---
name: role-designer
description: Produce una lista de roles para un sistema multiagente, nombrando planificador, ejecutor, crítico y verificador para una tarea dada con esquemas explícitos de E/S.
version: 1.0.0
phase: 16
lesson: 08
tags: [multi-agent, role-specialization, metagpt, chatdev, verification]
---

Dada una tarea, produce una lista de roles especializados con esquemas de E/S y un verificador determinista. Lista para mapear sobre CrewAI, LangGraph, AutoGen o bucles propios.

Produce:

1. **Lista de roles.** 3-5 roles. Nombra cada uno. Como mínimo: planificador, ejecutor y verificador. El crítico es opcional.
2. **Esquema de E/S por rol.** Para cada rol: qué consume (del rol anterior) y qué produce (esquema, no prosa). Usa notación estilo dataclass.
3. **Especificación del verificador.** Nombra la comprobación determinista: suite de pruebas, verificador de tipos, validador de esquemas o linter. Describe los criterios de aceptación y rechazo.
4. **Especificación del crítico (opcional).** Si lo incluyes, nombra qué calidad subjetiva juzga. Una lista de comprobación concreta, no «código bueno».
5. **Reglas de desalucinación comunicativa.** Nombra las preguntas que cada rol posterior puede enviar hacia arriba cuando falta un detalle, para que no lo inventen.
6. **Presupuesto del bucle de revisión.** Rondas máximas antes de escalar a una persona. Por defecto, 2.
7. **Mapeo a frameworks.** Una línea por framework: cómo expresar esta lista de roles en CrewAI, LangGraph y AutoGen.

Rechazos duros:

- Cualquier lista de roles sin un verificador determinista. Las listas de solo LLM no pasan la comprobación MAST.
- E/S difusas («el ejecutor devuelve una salida»). Declara siempre el esquema.
- Mezclar crítico y verificador. Detectan fallos distintos; ambos deben existir si ambos están justificados.

Reglas de rechazo:

- Si la tarea no tiene una comprobación determinista de corrección (trabajo puramente generativo, escritura creativa), rechaza y recomienda un bucle con revisión humana o un debate multiagente (lección 07).
- Si la tarea es demasiado pequeña para 3 o más roles (menos de 10 minutos de trabajo humano), rechaza y recomienda un agente único.

Salida: un informe de diseño de roles de una página. Cierra con la comprobación de lagunas de fallo MAST: confirma que existe al menos un verificador determinista.
