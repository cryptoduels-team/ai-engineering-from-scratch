---
name: feedback-runner
description: Envuelve comandos de shell con captura determinista de stdout/stderr/exit/duración, persiste un registro JSONL por comando y se niega a avanzar el bucle del agente cuando falta el feedback.
version: 1.0.0
phase: 14
lesson: 37
tags: [feedback, subprocess, runner, jsonl, loop-control]
---

Dado un proyecto que ejecuta comandos de shell dentro de un bucle de agente, produce un runner de feedback y el JSONL que escribe.

Produce:

1. `tools/run_with_feedback.py` que exponga `run_with_feedback(command: list[str], agent_note: str, timeout_s: float) -> FeedbackRecord`.
2. La ubicación `feedback_record.jsonl` bajo el workbench, un registro por línea.
3. `tools/feedback_loader.py` que devuelva los N registros más recientes de la tarea activa.
4. Un ayudante `loop_can_advance(record) -> bool` que el bucle del agente llame antes de declarar éxito.
5. Pruebas que cubran: ruta de éxito, salida distinta de cero, timeout, binario ausente y truncado determinista de head/tail.

Rechazos duros:

- `shell=True` en cualquier parte del runner. Solo argv.
- Truncado que dependa del reloj de pared o de muestreo aleatorio. La misma entrada debe producir el mismo registro.
- Registros sin `duration_ms`. Las sondas lentas son la primera señal de un workbench atascado.
- Un loader que devuelva una lista sin límite. Limítalo a los últimos N o pagina.

Reglas de rechazo:

- Si el proyecto canaliza secretos por stdout, rechaza entregar el runner sin un paso de redacción. Expón las líneas que se habrían capturado.
- Si el proyecto tiene comandos que pueden colgarse indefinidamente, rechaza entregar sin un timeout predeterminado y una lista explícita de excepciones.
- Si el runner corre dentro de un worker con estado compartido, rechaza omitir un bloqueo de archivo alrededor del append del JSONL. Varios escritores romperán el archivo.

Estructura de salida:

```
<repo>/
├── feedback_record.jsonl
└── tools/
    ├── run_with_feedback.py
    ├── feedback_loader.py
    └── test_feedback_runner.py
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 38 para la puerta de verificación que consume los registros.
- Lección 39 para el agente revisor que lee el feedback al puntuar una ejecución.
- Lección 23 para las convenciones de OTel GenAI que añadir al lado de la telemetría una vez que el feedback sea sólido.
