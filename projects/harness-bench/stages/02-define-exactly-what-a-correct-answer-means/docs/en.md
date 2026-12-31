# Define exactamente qué significa una respuesta correcta

> Define el contrato de respuesta antes de ver las puntuaciones.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 2 de 4
**Requisitos previos:** La etapa 1 y procesamiento de cadenas. El evaluador usa a propósito un contrato de respuesta exacta.
**Tiempo:** ~2 horas

## Qué vas a construir

Implementa `Correct(actual, expected)` como minúsculas más espacios contraídos, seguido de igualdad. Las respuestas esperadas vacías nunca pasan. Conserva los números, las unidades y la puntuación: una expiración de 15 minutos y otra de 150 minutos tienen consecuencias operativas distintas.

Esta métrica es adecuada cuando los prompts piden una duración, un estado o una abstención explícita. No mide la calidad factual de ensayos libres.

## Ejemplo resuelto

Para `actual = " 15   MINUTES\n"`, divide el texto en `["15", "MINUTES"]`, únelo como `15 MINUTES` y luego pasa a minúsculas para obtener `15 minutes`. La respuesta esperada normalizada también es `15 minutes`, así que el caso gana un punto.

`15 min` falla frente a `15 minutes`. Esa es una limitación declarada de la métrica, no evidencia de que el modelo esté equivocado. Añade variantes aceptadas mediante un contrato especificado aparte si tu aplicación las necesita; no relajes la igualdad después de inspeccionar los ganadores.

```figure
pj-harness-bench-2
```

## Implementa el contrato

```go
func Correct(actual, expected string) bool
```

`strings.Fields` maneja las series de espacios en blanco. `strings.ToLower` maneja las mayúsculas Unicode, pero no compone acentos canónicamente equivalentes. Registra ese límite en lugar de afirmar que hay normalización semántica o Unicode completa.

## Ejecuta tu implementación

Desde la raíz del repositorio, inicializa una vez; el evaluador conserva los archivos existentes del espacio de trabajo:

```bash
python3 scripts/project_test.py harness-bench --init /tmp/harness-bench-work
python3 scripts/project_test.py harness-bench --stage 2 --path /tmp/harness-bench-work --strict
```

Tu implementación va en `stage2.go` dentro de ese espacio de trabajo. Los adaptadores provistos llaman a esas funciones del aprendiz; no importan la solución de referencia. Las pruebas de etapa incluyen casos distintos de la demostración de Orchard.

## Revisa y amplía la solución

Prueba `10 ms` frente a `100 ms`, y `ready!` frente a `ready`. ¿Cuáles deberían pasar bajo este contrato? Escribe la respuesta antes de ejecutar el evaluador. Para respuestas abiertas, usa [Report Judge](../../../../report-judge/README.md) con evidencia de la fuente en lugar de esta métrica.

[Referencia de la biblioteca estándar de Go](https://pkg.go.dev/encoding/json). El núcleo ejecutable usa solo la biblioteca estándar de Go. Las llamadas externas al modelo son opcionales y no se ejecutan durante la evaluación ordinaria.
