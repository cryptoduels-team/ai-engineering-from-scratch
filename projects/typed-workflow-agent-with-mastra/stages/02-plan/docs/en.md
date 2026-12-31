# Indica en el plan qué acciones requieren aprobación

> Una acción update con requiresApproval=false falla. Un plan que solo tiene lookup con requiresApproval=true también viola la representación declarada. Se permiten de una a diez acciones, y cada acción tiene una herramienta admitida y una consulta no vacía.

**Tipo:** Construcción
**Etapa:** 2 de 4
**Tiempo:** Unas 2 horas

## Alcance práctico

Una clasificación de lectura crea lookup; una de escritura crea update. Valida el plan resultante otra vez en la ejecución, porque puede haber sido serializado o editado. El indicador requiresApproval debe equivaler a si alguna acción es update. Esto impide que un booleano desactive en silencio una puerta.

```figure
pj-typed-workflow-agent-with-mastra-2
```

## Resuelve el ejemplo

Una acción update con requiresApproval=false falla. Un plan que solo tiene lookup con requiresApproval=true también viola la representación declarada. Se permiten de una a diez acciones, y cada acción tiene una herramienta admitida y una consulta no vacía.

Anota los campos devueltos y el número esperado de efectos secundarios antes de programar. Conserva una segunda entrada que deba fallar para que el ejemplo correcto no pueda convertirse en una respuesta fija.

## Define el contrato

Implementa `makePlan(classification), validatePlan(plan) in main.ts` en tu espacio de trabajo de aprendizaje. Conserva los nombres exportados y sigue usando las etapas anteriores en lugar de duplicar sus políticas.

El punto de control de borrador es JSON local, no una autorización autenticada. El framework opcional almacena el plan real y vincula la aprobación a su resumen y al id del ticket. Un resumen detecta un contexto que no coincide; no identifica quién aprobó la operación.

## Pistas

Prueba un plan válido y luego modifica un campo cada vez. Comprueba la lista de acciones antes de contar las herramientas de escritura. Mantén la consulta sin cambios para que un flujo de trabajo reanudado no ejecute en silencio una petición reescrita.

## Comprueba tu trabajo

```bash
python3 scripts/project_test.py typed-workflow-agent-with-mastra --init my-typed-workflow-agent-with-mastra
python3 scripts/project_test.py typed-workflow-agent-with-mastra --stage 2 --path my-typed-workflow-agent-with-mastra --strict
```

Inicializa una vez. Las pruebas acumulativas importan tu espacio de trabajo y conservan tu código anterior. Una ejecución de la solución de referencia verifica la implementación didáctica y nunca otorga un certificado de aprendiz. Las comprobaciones opcionales del SDK requieren las dependencias y comandos del README del proyecto.

## Examina el resultado

¿Qué controles adicionales de identidad y acceso necesitaría un punto de aprobación público? ¿Por qué no basta el hash de un plan?

El proyecto completado produce una revisión del flujo de trabajo en HTML/JSON de borrador y una ejecución real de Mastra almacenada en SQLite con un documento de aprobación vinculado al plan.

```bash
cd projects/typed-workflow-agent-with-mastra/solution
node --experimental-strip-types cli.ts --ticket fixtures/ticket.json --out workflow-output
```

Sustituye el caso de prueba por una entrada pequeña de tu propio flujo de trabajo. Mantén juntos los resultados esperados y la evidencia observada, y conserva después un conjunto aparte de casos para evaluación. Las pruebas de solicitud al proveedor establecen la serialización y el flujo de control; no establecen la calidad del modelo.

## Referencia principal

[Documentación oficial de la API](https://mastra.ai/docs/workflows/suspend-and-resume). La implementación, las decisiones de política y los ejemplos son originales.
