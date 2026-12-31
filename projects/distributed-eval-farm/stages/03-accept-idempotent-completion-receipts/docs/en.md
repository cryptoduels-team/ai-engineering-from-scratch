# Acepta confirmaciones de finalización sin duplicar resultados

> Aunque la respuesta sea correcta, debes rechazarla si corresponde a una asignación que ya se sustituyó.

**Tipo:** Construcción
**Lenguajes:** Go
**Requisitos previos:** completa las etapas 1 y 2; entiende sus tipos exportados y sus contratos de fallo.
**Etapa:** 3 de 4
**Tiempo:** ~2 horas

## Qué vas a construir

Acepta un resultado para un préstamo. Implementa `stage3.go` en tu espacio de trabajo inicializado. La CLI provista llama a tu implementación; no importa la solución de referencia.

## Analiza el mecanismo paso a paso

Cada resultado corresponde a una partición, un proceso responsable y una versión. Supón que old/v1 calculó la respuesta correcta, pero new/v2 ya completó la partición. Rechaza el envío de old/v1 antes de comparar el texto. Acertar no da permiso para escribir el resultado.

Para aceptar el primer envío, exige now < Until y un resultado no vacío de hasta 1 MiB. Si el mismo proceso reenvía la misma versión y un resultado idéntico, confirma la recepción incluso si el plazo ya venció. La evaluación permanece cerrada. Si cambia un solo byte, hay un conflicto.

La interfaz de línea de comandos compara la respuesta registrada con la esperada después de convertirlas a minúsculas y normalizar los espacios. `GET` y ` get ` coinciden; `no` y `yes` no. El comprobante de cada partición incluye los identificadores de caso ordenados, los indicadores de acierto y el PID real del proceso. El coordinador verifica la cobertura y los recuentos antes de guardar el comprobante en Lease.Result.

Este es un evaluador estrecho de coincidencia exacta. No puede calificar paráfrasis, respaldo de citas ni razonamiento del modelo. Reemplaza el evaluador solo después de definir una versión de puntuación estable e incluir esa versión en la identidad de la ejecución.

```figure
pj-distributed-eval-farm-3
```

## Tu contrato

```go
func Submit(l *Lease, worker string, version int, now int64, result string) error
```

Conserva la firma pública y los errores en `types.go`. Las llamadas rechazadas deben preservar el estado previo del llamador. Lee [la API del proyecto](../../../API.md) para conocer los límites de archivos y procesos del artefacto final.

## Pista de implementación

Comprueba primero el titular y la versión. Después, comprueba si ya se aceptó el resultado. Verifica el vencimiento solo en el primer envío para permitir que se reenvíen comprobantes idénticos.

## Comprueba tu trabajo

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py distributed-eval-farm --stage 3 --path /tmp/distributed-eval-farm-work --strict
```

El evaluador ejercita tu espacio de trabajo seleccionado, incluidas las etapas anteriores. Su modo de referencia es una comprobación separada del instructor y no otorga la finalización del aprendiz.

## Investiga un fallo

Envía el resultado a los 109 ms, repítelo a los 200 ms sin cambiar los datos y luego modifica un byte. Predice qué ocurrirá en cada caso. Repite el envío con el titular anterior y los datos originales. ¿Por qué sigue fallando?

## Fuentes y limitaciones

Estudia según el caso el [paquete os](https://pkg.go.dev/os), [context](https://pkg.go.dev/context) y la [guía de pipelines de Go](https://go.dev/blog/pipelines) de la biblioteca estándar. Estos ejercicios y muestras son originales. La recuperación de procesos se demuestra en un solo host; el README nombra los límites de sistema de archivos y de evaluación que debes conservar al adaptar el artefacto.
