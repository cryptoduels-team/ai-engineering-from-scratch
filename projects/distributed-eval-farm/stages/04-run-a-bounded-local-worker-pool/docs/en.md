# Limita el número de procesos locales simultáneos

> Para ejecutar tareas en paralelo, cada proceso debe usar el mismo mecanismo persistente de asignación y entrega de resultados.

**Tipo:** Construcción
**Lenguajes:** Go
**Requisitos previos:** completa las etapas 1 a 3; entiende sus tipos exportados y sus contratos de fallo.
**Etapa:** 4 de 4
**Tiempo:** ~2 horas

## Qué vas a construir

Ejecuta toda la granja entre procesos. Implementa `stage4.go` en tu espacio de trabajo inicializado. La CLI provista llama a tu implementación; no importa la solución de referencia.

## Analiza el mecanismo paso a paso

Usa un grupo de goroutines con un límite de concurrencia para ejecutar la función recibida como argumento. Un canal distribuye identificadores de trabajo únicos. No permitas más llamadas simultáneas de las configuradas. Reúne los elementos Item obtenidos y ordénalos por identificador. Si una llamada falla, devuelve el error junto con los resultados que ya recibiste. Al cancelar, deja de iniciar tareas y comunica la cancelación a cada función.

El comando `run` usa este grupo para iniciar procesos del sistema operativo. Cada llamada ejecuta el mismo binario con el comando worker. Cada proceso obtiene una partición del registro persistente, evalúa las predicciones almacenadas y entrega el resultado con su asignación vigente. Sigue trabajando por grupos hasta que todas las particiones estén completas o las pendientes ya tengan una asignación vigente.

Con cuatro casos y un límite de dos procesos simultáneos, se crean cuatro procesos de corta duración en dos tandas. El informe muestra tres aciertos de cuatro, cobertura completa, el hash del conjunto de datos, los titulares de las particiones y los identificadores reales de los procesos. Los PID varían entre ejecuciones. Las puntuaciones dependen de las respuestas proporcionadas.

Las pruebas de etapa final ejecutan un worker antiguo retardado junto a un reemplazo. Después de que el reemplazo confirma, el proceso antiguo sale con un error de fencing y la instantánea persistida queda sin cambios. Las pruebas también hacen caer un worker, reinician desde disco, rechazan conjuntos de datos cambiados y conservan la entrada corrupta para diagnóstico. Esta es coordinación en el mismo host, no transporte entre máquinas.

```figure
pj-distributed-eval-farm-4
```

## Tu contrato

```go
func Parallel(ctx context.Context, ids []string, workers int, run func(context.Context, string) (string, error)) ([]Item, error)
```

Conserva la firma pública y los errores en `types.go`. Las llamadas rechazadas deben preservar el estado previo del llamador. Lee [la API del proyecto](../../../API.md) para conocer los límites de archivos y procesos del artefacto final.

## Pista de implementación

Solo la goroutine que distribuye las tareas debe cerrar el canal de trabajo. Cierra el canal de resultados cuando terminen todos los procesos de trabajo. Dale suficiente capacidad o sigue leyendo después de un error para que ningún emisor quede bloqueado.

## Comprueba tu trabajo

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py distributed-eval-farm --stage 4 --path /tmp/distributed-eval-farm-work --strict
```

El evaluador ejercita tu espacio de trabajo seleccionado, incluidas las etapas anteriores. Su modo de referencia es una comprobación separada del instructor y no otorga la finalización del aprendiz.

## Investiga un fallo

Ejecuta la muestra con uno y dos procesos. Compara la cobertura y los comprobantes, no el tiempo transcurrido. Prueba también con cero procesos y con un contexto cancelado. Explica por qué una función que ignora el contexto puede retrasar el cierre del grupo.

## Fuentes y limitaciones

Estudia según el caso el [paquete os](https://pkg.go.dev/os), [context](https://pkg.go.dev/context) y la [guía de pipelines de Go](https://go.dev/blog/pipelines) de la biblioteca estándar. Estos ejercicios y muestras son originales. La recuperación de procesos se demuestra en un solo host; el README nombra los límites de sistema de archivos y de evaluación que debes conservar al adaptar el artefacto.
