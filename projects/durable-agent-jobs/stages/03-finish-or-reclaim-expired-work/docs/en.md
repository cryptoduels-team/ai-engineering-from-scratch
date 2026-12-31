# Completa el trabajo o recupéralo cuando venza la reserva

> Un trabajador lento puede despertar después de que otro ya haya completado su trabajo. Su recibo antiguo no debe reescribir el libro mayor.

**Tipo:** Construcción
**Lenguajes:** Go
**Requisitos previos:** Completa las etapas 1 y 2; entiende sus tipos exportados y sus contratos de fallo.
**Etapa:** 3 de 4
**Tiempo:** ~2 horas

## Qué vas a construir

Separa la finalización del permiso. Implementa `stage3.go` en tu espacio de trabajo inicializado. La CLI provista llama a tu implementación; no importa la solución de referencia.

## Analiza el mecanismo paso a paso

El trabajador A posee la versión 1 hasta 110. En 110, finalizar la versión 1 falla. Reclamar convierte running v1 en queued v2 y limpia el arrendamiento, mientras conserva intentos 1. El trabajador B reclama queued v2 y recibe running v3 con intentos 2. Una finalización tardía de A sigue llevando 1, así que falla aunque su reloj diga 105. La comprobación de versión protege contra una vista desactualizada del tiempo.

El trabajador B completa antes de su expiración y produce completed v4. Completar es una transición de estado nueva; su versión no es la versión de la reclamación. Las llamadas duplicadas a `Finish` fallan porque el trabajo ya no está en running. Esto difiere de forma deliberada de un recibo de salida idempotente: las transiciones del libro mayor y los efectos de negocio tienen contratos separados.

Usa `--now-ms` de la CLI solo para experimentos repetibles. Los trabajadores normales llaman al reloj de pared actual al reclamar y al finalizar. Un reloj fijo inyectado prueba el vallado por versión, pero no modela un reloj real que avanza durante el cálculo. Varias máquinas con relojes independientes necesitan una autoridad de tiempo propiedad del coordinador.

```figure
pj-durable-agent-jobs-3
```

## Tu contrato

```go
func Finish(j *Job, expected int, now int64) error
func Reclaim(j *Job, now int64) bool
```

Conserva la firma pública y los errores de `types.go`. Las llamadas rechazadas deben preservar el estado previo del llamador. Lee [la API del proyecto](../../../API.md) para conocer los límites de archivo y de proceso del artefacto final.

## Pista de implementación

Reclaim debe probar tanto el estado running como la expiración. Un registro queued o completed debe permanecer idéntico byte a byte. Finish debe comprobar la versión actual y también el arrendamiento.

## Comprueba tu trabajo

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py durable-agent-jobs --stage 3 --path /tmp/durable-agent-jobs-work --strict
```

El evaluador trabaja sobre el espacio de trabajo que seleccionas, incluidas las etapas anteriores. Su modo de referencia es una comprobación aparte para el instructor y no cuenta como finalización del aprendiz.

## Investiga un fallo

Prueba 109 y 110 frente al arrendamiento 110. Luego permite que A finalice después de que B haya reclamado v3. Describe por qué ampliar el tiempo de espera de A no puede restaurar su autoridad.

## Fuentes y limitaciones

Estudia el [paquete os](https://pkg.go.dev/os) de la biblioteca estándar, [context](https://pkg.go.dev/context) y la [guía de pipelines de Go](https://go.dev/blog/pipelines) según los necesites. Estos ejercicios y muestras son originales. La recuperación de procesos se demuestra en un solo host; el README nombra los límites de sistema de archivos y de evaluación que debes conservar al adaptar el artefacto.
