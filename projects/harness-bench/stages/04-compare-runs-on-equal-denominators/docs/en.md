# Compara ejecuciones con denominadores iguales

> Prueba que las ejecuciones son comparables antes de ordenarlas.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 4 de 4
**Requisitos previos:** Las etapas 1 a 3. Lee [Prompt Regression Tester](../../../../prompt-regression-tester/README.md) para las comparaciones de salidas emparejadas.
**Tiempo:** ~2 horas

## Qué vas a construir

Implementa `Leaderboard` para que valide los resultados antes de ordenarlos. Exige totales iguales y nombres de harness únicos. Los resultados con recibo deben tener el mismo SHA-256 del conjunto de datos ordenado, el mismo SHA-256 de la configuración del modelo y el mismo presupuesto de llamadas. Rechaza los recibos ausentes mezclados en una comparación con recibos.

`Fingerprint` serializa los valores tipados antes de aplicar el hash. El orden de las claves y los espacios en blanco del conjunto de datos desaparecen, pero el orden de los casos, los prompts, las respuestas esperadas y la evidencia siguen formando parte del recibo. El recibo del modelo incluye el adaptador, el id del modelo, los ajustes de generación, el endpoint cuando está en vivo y el resumen completo de la grabación al reproducir.

## Ejemplo resuelto

La grabación de Orchard escrita para el ejercicio produce `1/3` en la línea base con tres llamadas, `2/3` en el reintento con cuatro y `3/3` en la evidencia con tres. Son respuestas construidas a propósito para demostrar el mecanismo; no ordenan modelos reales.

Ahora reemplaza la pregunta de expiración pero conserva tres casos. Los denominadores iguales siguen diciendo `3`, mientras que los resúmenes del conjunto de datos difieren. Rechaza esa comparación con `ErrConflict`. Cambiar `max_tokens` de 128 a 256 también debe rechazar una comparación mezclada, aunque el nombre del modelo no cambie.

```figure
pj-harness-bench-4
```

## Implementa el contrato

```go
func Leaderboard(results []Result) (string, error)
```

Valida los contadores antes de ordenar una copia: `Correct + Errors <= Attempted <= Total`, y las ejecuciones con recibo deben cumplir `Attempted <= Calls <= CallBudget`. Ordena por respuestas correctas, luego por menos errores finales y luego por nombre. Los resultados heredados construidos a mano sin recibos conservan la API original basada solo en contadores; usa `EvaluatePolicy` para comparaciones grabadas o en vivo.

## Ejecuta tu implementación

Desde la raíz del repositorio, inicializa una vez; el evaluador conserva los archivos existentes del espacio de trabajo:

```bash
python3 scripts/project_test.py harness-bench --init /tmp/harness-bench-work
python3 scripts/project_test.py harness-bench --stage 4 --path /tmp/harness-bench-work --strict
```

Tu implementación va en `stage4.go` dentro de ese espacio de trabajo. Los adaptadores provistos llaman a esas funciones del aprendiz; no importan la solución de referencia. Las pruebas de etapa incluyen casos distintos de la demostración de Orchard.

## Revisa y amplía la solución

Ejecuta `go run . --cases fixtures/orchard-cases.json --recording fixtures/orchard-recording.json --out /tmp/orchard-runs.json` en tu espacio de trabajo completado. Inspecciona una traza de cada política. El adaptador HTTP acepta un endpoint completo de chat-completions, `--model`, `--key-env`, `--temperature` y `--max-tokens`; el README tiene el comando. Hacen falta ejecuciones repetidas en vivo para estimar la varianza, y estos recibos sin firma no acreditan que un modelo remoto se haya mantenido fijo.

[Referencia de la biblioteca estándar de Go](https://pkg.go.dev/encoding/json). El núcleo ejecutable usa solo la biblioteca estándar de Go. Las llamadas externas al modelo son opcionales y no se ejecutan durante la evaluación ordinaria.
