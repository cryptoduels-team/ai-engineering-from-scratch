# Carga casos de evaluación inéditos

> Congela los casos antes de comparar políticas.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 1 de 4
**Requisitos previos:** structs, slices y decodificación JSON de Go. Lee [evaluación de modelos](../../../../../phases/02-ml-fundamentals/09-model-evaluation/docs/en.md) para entender el papel de los ejemplos reservados.
**Tiempo:** ~2 horas

## Qué vas a construir

Un asistente de enlaces de exportación recuerda una expiración antigua de 60 minutos. Tu runbook dice 15 minutos. Mantén la pregunta, la respuesta esperada y la evidencia permitida en campos separados para que puedas ver exactamente qué recibe cada política.

`Cases(data, max)` acepta un arreglo JSON de `Case{ID, Prompt, Expected, Evidence}`. `Evidence` es un arreglo de cadenas opcional. Rechaza los campos desconocidos, los identificadores duplicados, los campos obligatorios en blanco, el JSON final y más de `max` casos. El archivo de entrada se limita a un MiB antes de decodificar.

## Ejemplo resuelto

Empieza con el primer registro de `fixtures/orchard-cases.json`. Su identificador es `orchard-ttl`, la respuesta esperada es `15 minutes` y su evidencia es una frase del runbook. Después de decodificar, tu estado contiene un registro tipado y un conjunto de identificadores vistos que contiene `orchard-ttl`.

Añade un segundo registro con el mismo identificador y una pregunta distinta. Devuelve `ErrConflict`; no reemplaces en silencio el primer registro. Con `max=0`, incluso el primer registro supera el presupuesto de casos declarado. Un arreglo vacío puede analizarse, pero la CLI final rechaza un benchmark sin casos.

```figure
pj-harness-bench-1
```

## Implementa el contrato

```go
func Cases(data []byte, max int) ([]Case, error)
```

Usa `json.Decoder.DisallowUnknownFields`, y luego haz una segunda decodificación y exige `io.EOF`. Cuenta los registros por separado de la validación de sus campos. Una clave `Expected` mal escrita debe producir un error en lugar de una respuesta vacía que cambia la puntuación en silencio.

## Ejecuta tu implementación

Desde la raíz del repositorio, inicializa una vez; el evaluador conserva los archivos existentes del espacio de trabajo:

```bash
python3 scripts/project_test.py harness-bench --init /tmp/harness-bench-work
python3 scripts/project_test.py harness-bench --stage 1 --path /tmp/harness-bench-work --strict
```

Tu implementación va en `stage1.go` dentro de ese espacio de trabajo. Los adaptadores provistos llaman a esas funciones del aprendiz; no importan la solución de referencia. Las pruebas de etapa incluyen casos distintos de la demostración de Orchard.

## Revisa y amplía la solución

¿Por qué una colisión de identificadores es distinta de dos casos con la misma respuesta esperada? Intenta cambiar los espacios en blanco del JSON sin modificar ningún campo: el recibo final del conjunto de datos debe permanecer idéntico. Cambiar el orden de los casos debe cambiar el recibo, porque un presupuesto limitado visita los casos en orden.

[Referencia de la biblioteca estándar de Go](https://pkg.go.dev/encoding/json). El núcleo ejecutable usa solo la biblioteca estándar de Go. Las llamadas externas al modelo son opcionales y no se ejecutan durante la evaluación ordinaria.
