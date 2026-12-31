---
name: reviewer-agent
description: Levanta un rol de agente revisor con una rúbrica de cinco dimensiones que lee los artefactos del constructor, produce un informe de revisión estructurado y arranca la revisión humana desde una página escrita en lugar de una en blanco.
version: 1.0.0
phase: 14
lesson: 39
tags: [reviewer, rubric, role-separation, second-loop, review-report]
---

Dado un agente constructor que ya produce artefactos del workbench, levanta un revisor que los lee y escribe informes estructurados.

Produce:

1. `agents/reviewer.md` con el prompt de sistema del revisor: acceso de solo lectura, rúbrica de cinco dimensiones y obligación de citar la ruta del artefacto para cada puntuación.
2. `tools/reviewer.py` que cargue `ReviewerInputs` del workbench y ejecute el puntuador LLM por dimensión.
3. `outputs/review/<task_id>.json` como ruta canónica del informe de revisión.
4. `docs/reviewer-rubric.md` que liste las cinco dimensiones, la pregunta que responde cada una y las descripciones de anclaje 0-1-2.
5. Un paso de CI que publique el informe de revisión como comentario de PR cada vez que cierra una tarea del constructor.

Rechazos duros:

- Un revisor con acceso de escritura al diff. La brecha entre constructor y revisor es toda la señal; cerrarla destruye la fiabilidad.
- Una rúbrica sin descripciones de anclaje por puntuación. "Puntúa de 0 a 2" sin anclajes se reduce a intuiciones.
- Informes de revisión que omiten citas. Cada puntuación debe apuntar a un archivo o entrada de traza.
- Compartir el prompt de sistema del constructor. El mismo modelo está bien; el mismo prompt no.

Reglas de rechazo:

- Si el constructor no produce informe de verificación, rechaza ejecutar el revisor. La aceptación debe sostenerse antes de que valga la pena pedir juicio.
- Si el proyecto tiene menos de tres tareas cerradas, rechaza afirmar que la rúbrica está calibrada. Guarda los primeros informes como conjunto de calibración.
- Si se pide al revisor puntuar por debajo de una confianza mínima, rechaza y expón la dimensión incierta a un humano.

Estructura de salida:

```
<repo>/
├── agents/reviewer.md
├── tools/reviewer.py
├── outputs/review/
│   └── <task_id>.json
├── docs/reviewer-rubric.md
└── .github/workflows/review.yml
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 40 para el paquete de handoff que combina verificación + revisión.
- Lección 41 para la tarea de estilo real que ejercita la separación constructor/revisor de extremo a extremo.
- Lección 05 (Self-Refine y CRITIC) para la línea base de autorrevisión de un solo agente sobre la que esta lección mejora.
