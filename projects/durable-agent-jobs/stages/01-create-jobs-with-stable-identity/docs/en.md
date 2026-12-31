# Crea trabajos con una identidad estable

> Una solicitud de informe llega dos veces porque el productor perdió su acuse de recibo. Dos entregas deben referirse a un solo trabajo.

**Tipo:** Construcción
**Lenguajes:** Go
**Requisitos previos:** structs, punteros, errores, archivos JSON y una shell de Go; completa las etapas anteriores en orden.
**Etapa:** 1 de 4
**Tiempo:** ~2 horas

## Qué vas a construir

Dale una sola identidad a los reintentos. Implementa `stage1.go` en tu espacio de trabajo inicializado. La CLI provista llama a tu implementación; no importa la solución de referencia.

## Analiza el mecanismo paso a paso

Un trabajo es el registro duradero de una intención. Tu función crea ese registro sin ejecutar la intención. Mantén visibles `ID`, `State`, `Version`, `LeaseUntil` y `Attempts` en lugar de comprimirlos en un booleano. Un booleano no puede decirte si otro trabajador posee el trabajo en ese momento.

Para `report-1`, devuelve queued, versión 0, intentos 0 y arrendamiento 0. Rechaza `../report`, la cadena vacía, las mayúsculas iniciales, los espacios y los identificadores de más de 64 caracteres. La forma aceptada es una letra minúscula seguida de letras minúsculas, dígitos o guiones. No recortes un identificador inválido para convertirlo en otra identidad válida.

La CLI provista guarda más adelante `{id,text}` por separado del estado del trabajo. Encolar el mismo identificador y un texto idéntico no hace nada; cambiar el texto bajo un identificador existente es un conflicto. Así puede un productor reintentar sin reemplazar por accidente un trabajo que ya se ejecutó.

```figure
pj-durable-agent-jobs-1
```

## Tu contrato

```go
func NewJob(id string) (Job, error)
```

Conserva la firma pública y los errores de `types.go`. Las llamadas rechazadas deben preservar el estado previo del llamador. Lee [la API del proyecto](../../../API.md) para conocer los límites de archivo y de proceso del artefacto final.

## Pista de implementación

Comprueba el identificador completo antes de construir un Job. Un Job con valor cero tiene un estado vacío, así que devuelve el estado queued explícito solo cuando la construcción tenga éxito.

## Comprueba tu trabajo

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py durable-agent-jobs --stage 1 --path /tmp/durable-agent-jobs-work --strict
```

El evaluador trabaja sobre el espacio de trabajo que seleccionas, incluidas las etapas anteriores. Su modo de referencia es una comprobación aparte para el instructor y no cuenta como finalización del aprendiz.

## Investiga un fallo

Crea `a` e intenta después `a ` y `a/`. Explica por qué recortar espacios o depurar la ruta volvería ambiguo un reintento. Amplía el payload con un formato de informe solo después de decidir si cambiar el formato exige un identificador nuevo.

## Fuentes y limitaciones

Estudia el [paquete os](https://pkg.go.dev/os) de la biblioteca estándar, [context](https://pkg.go.dev/context) y la [guía de pipelines de Go](https://go.dev/blog/pipelines) según los necesites. Estos ejercicios y muestras son originales. La recuperación de procesos se demuestra en un solo host; el README nombra los límites de sistema de archivos y de evaluación que debes conservar al adaptar el artefacto.
