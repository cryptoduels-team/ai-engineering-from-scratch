# Guarda el estado de aprobación de Mastra y reanuda el flujo

> Inicia la actualización del taller de ejemplo y observa status=suspended con cero llamadas a herramientas. Cierra el almacén LibSQL local, crea un flujo de trabajo nuevo sobre el mismo archivo SQLite y reanuda por runId. Una aprobación coincidente produce éxito y exactamente una llamada local observada a la herramienta en la prueba de recuperación; un hash incorrecto falla con cero llamadas.

**Tipo:** Construcción
**Etapa:** 4 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Compón tres pasos reales de Mastra con contratos Zod: clasificar, planificar y ejecutar. El paso de ejecución llama a la suspensión de Mastra con ticketId, planHash, plan y reason cuando una acción update carece de aprobación. Al reanudar, valida approved, ticketId y planHash contra el plan almacenado antes de llamar al ejecutor compartido de borrador.

```figure
pj-typed-workflow-agent-with-mastra-4
```

## Resuelve el ejemplo

Inicia la actualización del taller de ejemplo y observa status=suspended con cero llamadas a herramientas. Cierra el almacén LibSQL local, crea un flujo de trabajo nuevo sobre el mismo archivo SQLite y reanuda por runId. Una aprobación coincidente produce éxito y exactamente una llamada local observada a la herramienta en la prueba de recuperación; un hash incorrecto falla con cero llamadas.

Anota los campos devueltos y el número esperado de efectos secundarios antes de programar. Conserva una segunda entrada que deba fallar para que el ejemplo correcto no pueda convertirse en una respuesta fija.

## Define el contrato

Implementa `createTicketWorkflow, planHash, persistentWorkflow in optional-mastra/adapter.ts` en tu espacio de trabajo de aprendizaje. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

La fábrica por defecto usa InMemoryStore para pruebas ligeras. persistentWorkflow requiere una URL con file: explícita y @mastra/libsql 1.23.3 junto a @mastra/core 1.71.0 y Zod 4.3.6. La CLI escribe approval.json con approved=false. Inspecciona el plan almacenado, edita approval explícitamente y ejecuta el comando de reanudación aparte. Una decisión falsa permanece suspendida.

## Pistas

Ejecuta las pruebas opcionales del instructor mediante project_test.py --optional --strict. El adaptador invoca la suspensión y la reanudación reales del SDK; no lances un error solo porque la política de borrador pausaría. Usa el id de ejecución devuelto, nunca una entrada nueva para imitar una reanudación.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py typed-workflow-agent-with-mastra --init my-typed-workflow-agent-with-mastra
python3 scripts/project_test.py typed-workflow-agent-with-mastra --stage 4 --path my-typed-workflow-agent-with-mastra --strict
```

Inicializa una vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca otorga un certificado de aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y comandos del README del proyecto.

## Examina el resultado

¿Qué estado sobrevive a un reinicio de proceso y qué efectos externos todavía necesitan idempotencia? ¿Cómo conectarías una interfaz de revisión autenticada sin confiar en que un modelo apruebe su propio plan?

El proyecto completado produce una revisión del flujo de trabajo en HTML/JSON de borrador y una ejecución real de Mastra almacenada en SQLite con un documento de aprobación vinculado al plan.

```bash
cd projects/typed-workflow-agent-with-mastra/solution
node --experimental-strip-types cli.ts --ticket fixtures/ticket.json --out workflow-output
```

Sustituye el caso de prueba por una entrada pequeña de tu propio flujo de trabajo. Mantén juntos los resultados esperados y la evidencia observada, y conserva después un conjunto aparte de casos para evaluación. Las pruebas de solicitud al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://mastra.ai/docs/workflows/suspend-and-resume). La implementación, las decisiones de política y los ejemplos son originales.
