# Controla la vigencia de cada asignación temporal

> La asignación temporal (lease) debe persistir aunque termine el proceso que la obtuvo. El siguiente proceso debe incrementar la versión registrada.

**Tipo:** Construcción
**Lenguajes:** Go
**Requisitos previos:** completa la etapa 1; entiende sus tipos exportados y sus contratos de fallo.
**Etapa:** 2 de 4
**Tiempo:** ~2 horas

## Qué vas a construir

Deja que otro proceso tome el control de forma segura. Implementa `stage2.go` en tu espacio de trabajo inicializado. La CLI provista llama a tu implementación; no importa la solución de referencia.

## Analiza el mecanismo paso a paso

A los 100 ms, el primer proceso obtiene la partición shard-0 por 10 ms. El registro indica owner old, versión 1 y until 110. A los 109 ms, otro proceso todavía no puede obtenerla. A los 110 ms, el proceso new puede asumir el control con la versión 2. Una partición completada no se vuelve a abrir por el paso del tiempo.

`Acquire` modifica una estructura Lease en memoria. `ClaimShard` aplica esa operación a una instantánea de la ejecución completa bajo el bloqueo de `ledger.lock`. Sin liberar el bloqueo, vuelve a cargar el estado, elige una partición disponible, llama a Acquire y guarda el resultado. Solo entonces entrega los casos al proceso. Si la evaluación empezara antes de guardar la asignación, tras un fallo no se podría determinar qué proceso tenía el control.

Tras la inicialización, ejecuta `farm worker --crash-after-claim`. El proceso termina con el código 86 después de cambiar el nombre del archivo y deja la asignación en disco. En el instante en que vence el plazo, otro proceso puede recuperar la partición. Para observar el fallo no necesitas una red, un servicio de modelos ni una función de prueba que simule el trabajo.

Todos los participantes deben usar el envoltorio de bloqueo en un sistema de archivos local de Linux o macOS. Una llamada directa a Acquire no coordina procesos. Un sistema de archivos en red o una base de datos remota requiere su propio contrato de transacciones y de reloj.

```figure
pj-distributed-eval-farm-2
```

## Tu contrato

```go
func Acquire(l *Lease, worker string, now, ttl int64) error
```

Conserva la firma pública y los errores en `types.go`. Las llamadas rechazadas deben preservar el estado previo del llamador. Lee [la API del proyecto](../../../API.md) para conocer los límites de archivos y procesos del artefacto final.

## Pista de implementación

Antes de modificar el estado, comprueba Done y si existe una asignación vigente con un titular. Valida los cálculos de tiempo. Actualiza juntos el titular (owner), la versión y el vencimiento.

## Comprueba tu trabajo

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py distributed-eval-farm --stage 2 --path /tmp/distributed-eval-farm-work --strict
```

El evaluador ejercita tu espacio de trabajo seleccionado, incluidas las etapas anteriores. Su modo de referencia es una comprobación separada del instructor y no otorga la finalización del aprendiz.

## Investiga un fallo

Pausa un worker después de que reclame y luego ejecuta otro en el mismo tiempo lógico. Confirma que se informa trabajo pendiente en lugar de robarlo. Reanuda a los 110 e inspecciona la versión persistida.

## Fuentes y limitaciones

Estudia según el caso el [paquete os](https://pkg.go.dev/os), [context](https://pkg.go.dev/context) y la [guía de pipelines de Go](https://go.dev/blog/pipelines) de la biblioteca estándar. Estos ejercicios y muestras son originales. La recuperación de procesos se demuestra en un solo host; el README nombra los límites de sistema de archivos y de evaluación que debes conservar al adaptar el artefacto.
