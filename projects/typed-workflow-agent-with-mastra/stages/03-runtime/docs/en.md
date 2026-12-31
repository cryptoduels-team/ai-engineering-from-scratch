# Pausa la ejecución antes de aplicar cambios y cuenta los intentos fallidos

> Un lookup que devuelve un resultado termina en una llamada. Una herramienta que devuelve texto vacío dos veces falla después de dos llamadas. Una escritura sin aprobación devuelve un punto de control y cero llamadas; reanudar ese punto de control con approved=true ejecuta la consulta original.

**Tipo:** Construcción
**Etapa:** 3 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Ejecuta una herramienta inyectada bajo un presupuesto compartido de llamadas y un límite de reintentos por acción. Las llamadas fallidas consumen el presupuesto. Las escrituras no aprobadas devuelven suspendido con un plan desacoplado antes de cualquier llamada a la herramienta. La salida vacía de la herramienta cuenta como fallo porque no ofrece una respuesta utilizable.

```figure
pj-typed-workflow-agent-with-mastra-3
```

## Resuelve el ejemplo

Un lookup que devuelve un resultado termina en una llamada. Una herramienta que devuelve texto vacío dos veces falla después de dos llamadas. Una escritura sin aprobación devuelve un punto de control y cero llamadas; reanudar ese punto de control con approved=true ejecuta la consulta original.

Anota los campos devueltos y el número esperado de efectos secundarios antes de programar. Conserva una segunda entrada que deba fallar para que el ejemplo correcto no pueda convertirse en una respuesta fija.

## Define el contrato

Implementa `executePlan(plan, tool, options), runTicket(raw, tool, options) in main.ts` en tu espacio de trabajo de aprendizaje. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

El entorno de ejecución de borrador vive en memoria y no tiene recuperación tras fallos durante una llamada a la herramienta. Las herramientas usadas en la CLI son simulaciones locales explícitas. Las escrituras reales necesitan claves de idempotencia, porque puede ocurrir un fallo de red después de que un sistema remoto aplicó la acción pero antes de que llegara la respuesta.

## Pistas

Inyecta una herramienta que registre cada invocación. Comprueba tanto el estado devuelto como la lista real de llamadas. Valida los presupuestos antes de entrar en bucles. Mantén suspendido distinto de fallido para que una cola de revisión pueda reanudar el trabajo en lugar de reintentar un error.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py typed-workflow-agent-with-mastra --init my-typed-workflow-agent-with-mastra
python3 scripts/project_test.py typed-workflow-agent-with-mastra --stage 3 --path my-typed-workflow-agent-with-mastra --strict
```

Inicializa una vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca otorga un certificado de aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y comandos del README del proyecto.

## Examina el resultado

¿Por qué debe contar una llamada fallida para el presupuesto? ¿Qué evidencia distingue un flujo de trabajo suspendido de una escritura completada cuya respuesta se perdió?

El proyecto completado produce una revisión del flujo de trabajo en HTML/JSON de borrador y una ejecución real de Mastra almacenada en SQLite con un documento de aprobación vinculado al plan.

```bash
cd projects/typed-workflow-agent-with-mastra/solution
node --experimental-strip-types cli.ts --ticket fixtures/ticket.json --out workflow-output
```

Sustituye el caso de prueba por una entrada pequeña de tu propio flujo de trabajo. Mantén juntos los resultados esperados y la evidencia observada, y conserva después un conjunto aparte de casos para evaluación. Las pruebas de solicitud al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://mastra.ai/docs/workflows/suspend-and-resume). La implementación, las decisiones de política y los ejemplos son originales.
