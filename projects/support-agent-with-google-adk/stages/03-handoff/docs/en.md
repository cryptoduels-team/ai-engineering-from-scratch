# Conserva la respuesta real en el traspaso

> begin seguido de classify sobre invoice y después respond con Check the invoice reference produce answered y conserva response="Check the invoice reference". El historial registra classify y respond. Clasificar invoice login y luego llamar a respond falla; escalate es la transición válida.

**Tipo:** Construcción
**Etapa:** 3 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Modela el ticket como recibido, enrutado y después respondido o escalado. Una respuesta anterior a la clasificación no es válida. Una ruta humana no puede pasar a answered automáticamente. Devuelve un estado nuevo y copia su historial para que una operación fallida no modifique a medias el estado previo del llamador.

```figure
pj-support-agent-with-google-adk-3
```

## Resuelve el ejemplo

begin seguido de classify sobre invoice y después respond con Check the invoice reference produce answered y conserva response="Check the invoice reference". El historial registra classify y respond. Clasificar invoice login y luego llamar a respond falla; escalate es la transición válida.

Escribe los campos devueltos y el número esperado de efectos secundarios antes de programar. Guarda una segunda entrada que deba fallar para que el ejemplo correcto no se convierta en una respuesta fija.

## Define el contrato

Implementa `begin(ticket), transition(session, event, payload=None) in handoff.py` en tu espacio de trabajo del aprendiz. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

respond exige texto no vacío y lo almacena en response. La escalada guarda un escalation_reason. answered y escalated son estados terminales. La respuesta exportada debe salir de este estado, de modo que una ejecución correcta produzca un borrador usable y no solo un registro de transiciones.

`begin` devuelve `ticket_id`, `state="received"`, `route=None` y un `history` vacío. Cada transición correcta añade `{"event": event, "state": next_state}` a una copia del historial. La clasificación establece `route` usando la etapa 2. respond recorta el texto y guarda `response`; la escalada guarda el motivo suministrado o `Human review required` cuando no se da ninguno. Las transiciones inválidas lanzan `ValueError` sin modificar la sesión de entrada.

## Pistas

Compara el estado original antes y después de una transición. Comprueba que no cambió y que el historial devuelto creció en una entrada. Después comprueba que el texto de la respuesta sobrevivió, no solo que state sea igual a answered.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py support-agent-with-google-adk --init my-support-agent-with-google-adk
python3 scripts/project_test.py support-agent-with-google-adk --stage 3 --path my-support-agent-with-google-adk --strict
```

Inicializa una sola vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca concede un certificado al aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y los comandos del README del proyecto.

## Examina el resultado

¿Qué guardarías para recuperar este estado después de reiniciar el proceso? ¿Una respuesta conservada demuestra que un modelo la generó a partir de evidencia autorizada?

El proyecto completo produce una página HTML de revisión y support.json con el ticket censurado, la capacidad seleccionada, la guía de origen, la respuesta o la escalada y el historial de estado.

```bash
cd projects/support-agent-with-google-adk/solution
python3 main.py --ticket fixtures/ticket.json --out support-output
```

Sustituye la fixture por una entrada pequeña de tu propio flujo de trabajo. Conserva juntos los resultados esperados y la evidencia observada, y reserva después un conjunto aparte de casos para evaluar. Las pruebas de peticiones al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://google.github.io/adk-docs/). La implementación, las decisiones de política y los ejemplos son originales.
