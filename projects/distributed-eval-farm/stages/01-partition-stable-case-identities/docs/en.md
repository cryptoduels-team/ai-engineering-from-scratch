# Distribuye los casos según sus identificadores estables

> Al reanudar una evaluación, debes saber qué casos corresponden a cada partición antes de iniciar los procesos.

**Tipo:** Construcción
**Lenguajes:** Go
**Requisitos previos:** structs, punteros, errores, archivos JSON y una shell de Go; completa las etapas anteriores en orden.
**Etapa:** 1 de 4
**Tiempo:** ~2 horas

## Qué vas a construir

Haz reproducible la ubicación de los casos del conjunto de datos. Implementa `stage1.go` en tu espacio de trabajo inicializado. La CLI provista llama a tu implementación; no importa la solución de referencia.

## Analiza el mecanismo paso a paso

Para elegir la partición de cada identificador, inicializa el hash FNV-1a32 en 2166136261. Por cada byte UTF-8, aplica XOR y multiplica por 16777619 con desbordamiento de 32 bits. El resto de dividir el hash entre el número de particiones indica cuál usar. El paquete `hash/fnv` de Go ya realiza el cálculo. Tu tarea es definir y probar las reglas que identifican cada caso.

Con cuatro particiones, case-d queda en la 0, case-c en la 1, case-b en la 2 y case-a en la 3. Si reordenas la entrada, cambia el orden dentro de cada partición, pero no la asignación de los casos. Un reparto determinista no garantiza que todas las particiones tengan el mismo tamaño.

Rechaza los identificadores vacíos o duplicados y cualquier número de particiones fuera del intervalo 1..1024. El sistema de almacenamiento calcula una huella de los registros de entrada en orden, incluidos los prompts, las respuestas esperadas y las registradas. Si cambia una predicción o el número de particiones, usa otro almacén. De lo contrario, al reanudar el trabajo podrías mezclar dos experimentos bajo el mismo nombre.

Las particiones vacías no necesitan una asignación temporal y no figuran en la lista de particiones activas. La cobertura se calcula sobre los casos reales. Si repartes un registro entre cuatro particiones, solo una queda activa. No cuentes cuatro tareas completadas.

```figure
pj-distributed-eval-farm-1
```

## Tu contrato

```go
func Partition(ids []string, shards int) ([][]string, error)
```

Conserva la firma pública y los errores en `types.go`. Las llamadas rechazadas deben preservar el estado previo del llamador. Lee [la API del proyecto](../../../API.md) para conocer los límites de archivos y procesos del artefacto final.

## Pista de implementación

Reserva primero todas las cubetas solicitadas, registra los identificadores vistos, hashea los bytes y añade a exactamente una cubeta. Conserva los IDs intactos; la normalización puede fusionar casos distintos.

## Comprueba tu trabajo

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py distributed-eval-farm --stage 1 --path /tmp/distributed-eval-farm-work --strict
```

El evaluador ejercita tu espacio de trabajo seleccionado, incluidas las etapas anteriores. Su modo de referencia es una comprobación separada del instructor y no otorga la finalización del aprendiz.

## Investiga un fallo

Divide la muestra primero en cuatro particiones y luego en tres. ¿Qué casos cambian de partición? Explica por qué cambiar un solo prompt modifica la huella de la ejecución aunque el reparto no cambie.

## Fuentes y limitaciones

Estudia según el caso el [paquete os](https://pkg.go.dev/os), [context](https://pkg.go.dev/context) y la [guía de pipelines de Go](https://go.dev/blog/pipelines) de la biblioteca estándar. Estos ejercicios y muestras son originales. La recuperación de procesos se demuestra en un solo host; el README nombra los límites de sistema de archivos y de evaluación que debes conservar al adaptar el artefacto.
