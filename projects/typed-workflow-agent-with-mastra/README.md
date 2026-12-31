# Agente de flujo de trabajo tipado con Mastra

Construye un flujo de trabajo de aprobación tipado y después suspéndelo y reanúdalo mediante pasos reales de Mastra. Un almacén SQLite local conserva el plan pendiente entre ejecuciones separadas. La aprobación nombra el ticket y el resumen del plan antes de llamar a cualquier herramienta de actualización.

Usa Node 22.18 o posterior y Python 3 para el calificador. Empieza con tipos de objeto de TypeScript, funciones asíncronas y validación en tiempo de ejecución de JSON. El entorno de ejecución mínimo requerido no tiene dependencias.

```bash
python3 scripts/project_test.py typed-workflow-agent-with-mastra --init my-workflow
python3 scripts/project_test.py typed-workflow-agent-with-mastra --stage 1 --path my-workflow --strict
python3 scripts/project_test.py typed-workflow-agent-with-mastra --all --solution --strict
cd projects/typed-workflow-agent-with-mastra/solution
node --experimental-strip-types cli.ts --ticket fixtures/ticket.json --out workflow-output
```

La CLI mínima escribe index.html, workflow.json y un checkpoint cuando se requiere aprobación. Su herramienta es explícitamente una simulación local; no cambia ninguna cuenta externa. Reanuda el checkpoint guardado solo después de revisarlo:

```bash
node --experimental-strip-types cli.ts --checkpoint workflow-output/checkpoint.json --approved --out resumed-output
```

El entorno de ejecución mínimo puede reproducir un plan guardado pero no puede recuperar un efecto secundario interrumpido. Los adaptadores de escritura reales necesitan claves de idempotencia y aprobación autenticada.

## Flujo de trabajo persistente de Mastra

Instala las dependencias opcionales fijadas en la raíz del espacio de trabajo que elijas. Desde la raíz del repositorio:

```bash
npm install --prefix projects/typed-workflow-agent-with-mastra/solution --ignore-scripts --package-lock=false --save-exact @mastra/core@1.71.0 zod@4.3.6 @mastra/libsql@1.23.3
python3 scripts/project_test.py typed-workflow-agent-with-mastra --all --solution --optional --strict
```

Usa tu espacio de trabajo de aprendiz con --prefix y --path para probar tu implementación. Un paquete faltante produce SKIP; la calificación opcional estricta falla. Las pruebas reales del SDK comprueban la paridad, los fallos acotados, la suspensión, la aprobación falsa o no coincidente, la reanudación exitosa y la recuperación mediante una instancia nueva de flujo de trabajo respaldada por SQLite. No se necesitan credenciales de modelo.

Inicia una ejecución local duradera desde el directorio de la solución:

```bash
node --experimental-strip-types optional-mastra/cli.ts --ticket fixtures/ticket.json --db ./runs.db --out pending-output
```

Informa un runId y escribe workflow.json más approval.json con approved=false. Inspecciona la consulta original y el plan en el informe. Para aprobar ese plan exacto, edita approved a true conservando ticketId y planHash, y después invoca un proceso nuevo:

```bash
node --experimental-strip-types optional-mastra/cli.ts --resume RUN_ID_FROM_OUTPUT --approval pending-output/approval.json --db ./runs.db --out resumed-output
```

El paso de ejecución almacenado se reanuda mediante la propia API de reanudación de Mastra. Un ticket o un resumen equivocado falla antes de la herramienta inyectada. Una aprobación falsa permanece suspendida. El resumen ata el contexto, no la identidad del revisor; un endpoint público necesitaría autenticación y autorización alrededor de esta operación.

La fábrica predeterminada createTicketWorkflow usa un almacén en memoria. persistentWorkflow usa la URL de archivo explícita de la base de datos. Ambos comparten la misma validación de dominio y los mismos presupuestos de llamadas. La persistencia en archivo no establece efectos exactamente una vez en un sistema externo.

1. [Valida entradas tipadas](stages/01-contracts/docs/en.md)
2. [Haz la aprobación parte del plan](stages/02-plan/docs/en.md)
3. [Suspende y cuenta intentos](stages/03-runtime/docs/en.md)
4. [Persiste y reanuda con Mastra](stages/04-framework-boundary/docs/en.md)

[Documentación oficial de suspensión y reanudación](https://mastra.ai/docs/workflows/suspend-and-resume). Las políticas del flujo de trabajo, el código, los ejemplos y los fixtures son originales.
