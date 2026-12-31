# Reserva el trabajo con un plazo de validez y un número de versión

> La reclamación es el momento en que un trabajador adquiere permiso para actuar. Persístela antes de empezar el trabajo.

**Tipo:** Construcción
**Lenguajes:** Go
**Requisitos previos:** Completa la etapa 1; entiende sus tipos exportados y sus contratos de fallo.
**Etapa:** 2 de 4
**Tiempo:** ~2 horas

## Qué vas a construir

Reserva una ventana de ejecución. Implementa `stage2.go` en tu espacio de trabajo inicializado. La CLI provista llama a tu implementación; no importa la solución de referencia.

## Analiza el mecanismo paso a paso

Empieza con queued, versión 0, intentos 0. Una reclamación en 100 ms por 10 ms con versión esperada 0 pasa a running, versión 1, intentos 1, arrendamiento 110. El intervalo del arrendamiento es [100,110): su extremo derecho queda excluido.

Dos trabajadores pueden leer la versión 0. Solo la primera reclamación que tiene éxito puede continuar. Comprobar la versión esperada después de cambiar el registro perdería la evidencia necesaria para rechazar al segundo trabajador. Valida el estado, la versión esperada, el tope de intentos, el reloj y el desbordamiento antes de asignar cualquier campo.

`ClaimJob` es una transición pura en memoria. El envoltorio `ClaimNext` provisto mantiene un bloqueo de archivo del sistema operativo sobre la carga, la transición y el guardado. Los procesos separados abren el mismo `ledger.lock`; un fallo libera el bloqueo del kernel. `jobs.json` se reemplaza mientras ese archivo de bloqueo estable permanece en su sitio. Bloquear la instantánea renombrada dejaría que los procesos bloquearan objetos de archivo distintos.

El contador de intentos sobrevive a la recuperación. Un trabajo que falla tres veces debe seguir visible como queued con intentos 3 cuando el tope es 3; borrar el contador en silencio crearía un bucle de reintentos ilimitado.

```figure
pj-durable-agent-jobs-2
```

## Tu contrato

```go
func ClaimJob(j *Job, expected int, now, ttl int64, maxAttempts int) error
```

Conserva la firma pública y los errores de `types.go`. Las llamadas rechazadas deben preservar el estado previo del llamador. Lee [la API del proyecto](../../../API.md) para conocer los límites de archivo y de proceso del artefacto final.

## Pista de implementación

Escribe cada rechazo como un retorno temprano. Comprueba `now > MaxInt64-ttl` antes de la suma. Solo entonces asigna el arrendamiento, la versión, el número de intentos y el estado.

## Comprueba tu trabajo

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py durable-agent-jobs --stage 2 --path /tmp/durable-agent-jobs-work --strict
```

El evaluador trabaja sobre el espacio de trabajo que seleccionas, incluidas las etapas anteriores. Su modo de referencia es una comprobación aparte para el instructor y no cuenta como finalización del aprendiz.

## Investiga un fallo

Predice la instantánea después de que dos llamadores envíen la versión esperada 0. Luego fija maxAttempts en 1 y reclama el primer intento. ¿Por qué falla la siguiente reclamación aunque el estado sea queued?

## Fuentes y limitaciones

Estudia el [paquete os](https://pkg.go.dev/os) de la biblioteca estándar, [context](https://pkg.go.dev/context) y la [guía de pipelines de Go](https://go.dev/blog/pipelines) según los necesites. Estos ejercicios y muestras son originales. La recuperación de procesos se demuestra en un solo host; el README nombra los límites de sistema de archivos y de evaluación que debes conservar al adaptar el artefacto.
