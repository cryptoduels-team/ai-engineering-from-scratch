# Integración de la granja de evaluación

Compila `go build -o farm .` en el espacio de trabajo completado. Un llamador suministra registros de predicción JSON UTF-8 y lee un informe JSON; no se requiere SDK ni servicio de inferencia.

```json
[
  {"id":"case-one","prompt":"Safe HTTP read verb?","expected":"GET","response":" get "}
]
```

Los ID deben ser únicos y no vacíos, con un máximo de 256 bytes. Las respuestas esperadas deben ser no vacías. Prompt, expected y response tienen cada uno un límite de 100,000 bytes. Se aceptan como máximo 10,000 registros y 4 MiB de JSON. Los campos desconocidos y los documentos JSON posteriores fallan. La regla de puntuación actual es igualdad normalizada por espacios y en minúsculas.

| Comando | Comportamiento |
|---|---|
| `init --store DIR --input FILE --shards N` | Vincula el hash del conjunto de datos y el número de fragmentos; una repetición idéntica conserva el progreso |
| `worker --store DIR --worker-id NAME` | Reclama, evalúa y envía como máximo un fragmento elegible |
| `run --store DIR --input FILE --shards N --workers W` | Inicializa o valida la identidad; lanza oleadas acotadas de procesos; emite cobertura y recibos |
| `status --store DIR` | Valida e informa la instantánea persistida |
| `demo --input FILE` | Imprime instantáneas reales de caída y recuperación de trabajadores desde un almacén temporal |

Los fragmentos van de 1 a 1024; las ranuras de procesos concurrentes, de 1 a 64. Los contenedores vacíos se omiten de los arrendamientos activos. El conjunto de datos ordenado, incluidas las predicciones registradas, se hashea con la codificación canónica de struct JSON de Go. Es el formato de identidad de este artefacto, no un estándar de canonicalización JSON entre lenguajes. Conserva el hash emitido al integrar informes.

Opciones del trabajador: `--lease-ms` (predeterminado 30000), `--now-ms` (predeterminado -1 usa el reloj de pared), `--delay-ms` (0..60000) y `--crash-after-claim` (salida intencional 86). Un now-ms no negativo explícito es un reloj lógico fijo para las pruebas. Al completar se vuelve a comprobar el propietario y la versión persistidos; no puede confiar en el Lease en memoria anterior de un trabajador.

`farm.json` guarda schema_version 1, dataset_sha256, shard_count, cases y shards. Cada fragmento guarda case_ids y el objeto Lease de la etapa con Shard, Worker, Version, Until, Result y Done. Un Result completado es JSON codificado que contiene worker_pid, indicadores ordenados de corrección de casos, correct y total. Los nombres de campo del arrendamiento en mayúsculas preservan la API didáctica original de Go.

`Partition` define la pertenencia. `InitFarm` hace durable la pertenencia. `ClaimShard` bloquea, carga, adquiere y persiste antes de devolver la entrada. `WorkShard` realiza la evaluación de coincidencia exacta fuera del bloqueo. `CompleteShard` recarga y llama a `Submit` mientras está bloqueado. `RunFarm` usa el pool `Parallel` del aprendiz para lanzar el comando worker del mismo binario, pasando la cancelación a `exec.CommandContext`.

Los informes contienen complete, active_shards, completed_shards, correct, evaluated, dataset_cases, worker_processes, receipts y el registro completo de fragmentos. `worker_processes` cuenta los PID distintos de recibos aceptados; no es una medida de concurrencia configurada. `run` emite además worker_events. El pool por invocación acota los procesos hijo simultáneos; los ID de proceso pueden variar en cada ejecución.

stdout contiene JSON y stderr contiene los fallos. La salida 0 significa que el comando tuvo éxito; `run` sale con 1 tras imprimir complete:false cuando aún quedan arrendamientos propios. La entrada mal formada, una finalización obsoleta, un conjunto de datos cambiado o un estado corrupto también salen con 1. La inyección intencional de caída sale con 86 después de persistir el reclamo. Las repeticiones completadas no recalculan resultados.

El sistema de archivos es almacenamiento local confiable, no evidencia autenticada. El validador de instantáneas comprueba la identidad del conjunto de datos, la pertenencia a la partición, la forma del arrendamiento y la cobertura/recuentos de recibos. No autentica a una persona que edite una instantánea consistente. Una extensión de red necesita trabajadores autenticados, solicitudes acotadas, un coordinador con capacidad de transacción y una política de reloj; conservar solo los nombres de campo JSON es insuficiente.
