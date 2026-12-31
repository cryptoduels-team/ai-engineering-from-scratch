# Ejecuta el entorno de evaluación con un límite de llamadas

> Gasta las llamadas en una política, no en filtrar respuestas.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 3 de 4
**Requisitos previos:** Las etapas 1 y 2. Entiende los callbacks de Go y la cancelación de contexto antes de añadir un modelo en vivo.
**Tiempo:** ~2 horas

## Qué vas a construir

Implementa `EvaluatePolicy` y `PolicyPrompt`; conserva `Evaluate` como envoltorio de conveniencia para la línea base. Las tres políticas reciben los mismos casos ordenados y la misma configuración de modelo. `baseline` hace una llamada por caso. `retry-errors` permite una llamada extra después de un error del proveedor. `evidence` añade al prompt solo la evidencia declarada del caso.

Cobra `Calls` antes de cada invocación. `Attempted` cuenta casos, `Errors` cuenta los casos cuya llamada final falla, y `Total` incluye siempre todos los casos de entrada. Registra el prompt, la respuesta, el fallo y la corrección de cada llamada en `Trace`. Nunca reintentes solo porque una respuesta haya fallado el evaluador.

## Ejemplo resuelto

La primera respuesta registrada de la pregunta de restauración es un error y la segunda es `ready`. La línea base termina ese caso con `Calls=1, Attempted=1, Errors=1`. La política de reintento usa `Calls=2, Attempted=1, Errors=0, Correct=1`.

Reduce el presupuesto a uno. El reintento no puede ocurrir, así que el caso sigue siendo un error y el estado es `budget-exhausted`. Los casos posteriores permanecen en el denominador. En la pregunta de expiración, una respuesta `60 minutes` válida pero incorrecta nunca dispara un reintento del oráculo.

```figure
pj-harness-bench-3
```

## Implementa el contrato

```go
func PolicyPrompt(c Case, policy string) string
func EvaluatePolicy(ctx context.Context, name, policy string, cases []Case, model ContextModel, budget int, modelReceipt string) (Result, error)
func Evaluate(name string, cases []Case, model Model, budget int) (Result, error)
```

Mantén los intentos por caso separados del contador de llamadas de la ejecución. Solo el prompt del modelo entra en `ContextModel`; `Expected` se queda en el lado de la puntuación. Construye un adaptador de grabación nuevo para cada política, de modo que una política anterior no consuma la primera respuesta de la siguiente. Las grabaciones agotadas devuelven errores en lugar de repetir su respuesta final para siempre.

## Ejecuta tu implementación

Desde la raíz del repositorio, inicializa una vez; el evaluador conserva los archivos existentes del espacio de trabajo:

```bash
python3 scripts/project_test.py harness-bench --init /tmp/harness-bench-work
python3 scripts/project_test.py harness-bench --stage 3 --path /tmp/harness-bench-work --strict
```

Tu implementación va en `stage3.go` dentro de ese espacio de trabajo. Los adaptadores provistos llaman a esas funciones del aprendiz; no importan la solución de referencia. Las pruebas de etapa incluyen casos distintos de la demostración de Orchard.

## Revisa y amplía la solución

Ejecuta el artefacto completado del aprendiz con `go run . --budget 2 --out /tmp/orchard-budget.json` desde su espacio de trabajo. Explica por qué gastar un reintento en un caso temprano puede dejar sin intentar un caso posterior. Un plazo de contexto acota el adaptador HTTP provisto; un callback personalizado arbitrario debe cooperar con la cancelación.

[Referencia de la biblioteca estándar de Go](https://pkg.go.dev/encoding/json). El núcleo ejecutable usa solo la biblioteca estándar de Go. Las llamadas externas al modelo son opcionales y no se ejecutan durante la evaluación ordinaria.
