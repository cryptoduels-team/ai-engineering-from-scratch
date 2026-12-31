# Coordinador de granja de evaluación distribuida

Convierte un archivo de predicciones de modelo registradas en una ejecución de evaluación reanudable. Procesos trabajadores separados adquieren fragmentos persistidos, comparan respuestas y publican recibos con cerco. Mata a un trabajador después de su reclamación, reinicia la ejecución y demuestra que un trabajador antiguo no puede sobrescribir el resultado del reemplazo.

Go encaja bien con el coordinador porque el mismo binario sin dependencias puede lanzar trabajadores hijos, acotar la concurrencia y coordinar el estado del sistema de archivos. Esta implementación distribuye el trabajo entre procesos de un mismo host Linux o macOS. No ofrece transporte entre máquinas ni realiza inferencia de modelo.

Cuatro etapas llevan unas 8 horas. Necesitas Go 1.22+, Python 3.10+ para el calificador, structs, errores, JSON, goroutines, canales y cancelación. Empieza con [A Tour of Go](https://go.dev/tour/) y [Go pipelines](https://go.dev/blog/pipelines) si los canales no te resultan familiares. Completar [Durable Agent Jobs](../durable-agent-jobs/README.md) facilita la etapa de persistencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py distributed-eval-farm --init /tmp/distributed-eval-farm-work
python3 scripts/project_test.py distributed-eval-farm --stage 1 --path /tmp/distributed-eval-farm-work --strict
```

La inicialización provee tipos, pegamento de procesos y predicciones de muestra. La primera prueba falla a propósito hasta que implementes `stage1.go`. Termina las cuatro etapas y después ejecuta tu artefacto compuesto:

```bash
python3 scripts/project_test.py distributed-eval-farm --all --path /tmp/distributed-eval-farm-work --strict --report /tmp/farm-learner.json
cd /tmp/distributed-eval-farm-work
go build -o /tmp/farm-learner .
/tmp/farm-learner demo --input samples/cases.json --workers 2 --shards 4
```

La demostración hace fallar un trabajador real después de su reclamación persistida, imprime la instantánea incompleta y después arranca trabajadores de reemplazo en el límite de expiración. El coordinador provisto llama a tus implementaciones de etapa. Una aprobación de referencia es evidencia del instructor, no finalización del aprendiz.

## Ejecuta la referencia sobre un archivo de predicciones

```bash
cd projects/distributed-eval-farm/solution
go build -o /tmp/eval-farm .
STORE=$(mktemp -d /tmp/eval-farm.XXXXXX)
/tmp/eval-farm init --store "$STORE" --input samples/cases.json --shards 4
/tmp/eval-farm run --store "$STORE" --input samples/cases.json --shards 4 --workers 2
/tmp/eval-farm status --store "$STORE"
```

Cada registro de entrada tiene id, prompt, expected y response. Pasa tu propio arreglo JSON o edita una copia de la muestra. La puntuación pasa a minúsculas y colapsa el espacio en blanco antes de comparar expected con response. Los cuatro registros creados puntúan 3/4. Antes de run, completed_shards y evaluated son 0. Después, complete es true, completed_shards es 4, evaluated es 4 y correct es 3.

El informe conserva el SHA256 del conjunto de datos ordenado y los resultados por caso de cada fragmento, los propietarios, las versiones y los PID reales de los trabajadores. Con la muestra y workers 2, dos oleadas acotadas lanzan cuatro procesos de vida corta. Los PID varían; el límite de concurrencia sigue siendo 2. Una nueva ejecución terminada no emite eventos nuevos de trabajador y conserva los recibos. Las respuestas de muestra registradas demuestran la coordinación, no una referencia de modelo.

## Recupera un trabajador caído

Usa un almacén aparte y un solo fragmento para que la recuperación sea fácil de seguir:

```bash
CRASH_STORE=$(mktemp -d /tmp/eval-crash.XXXXXX)
/tmp/eval-farm init --store "$CRASH_STORE" --input samples/cases.json --shards 1
/tmp/eval-farm worker --store "$CRASH_STORE" --worker-id old --now-ms 100 --lease-ms 10 --crash-after-claim
/tmp/eval-farm status --store "$CRASH_STORE"
/tmp/eval-farm run --store "$CRASH_STORE" --input samples/cases.json --shards 1 --workers 2 --now-ms 110 --lease-ms 10
```

La caída termina a propósito con 86. El estado muestra propietario old, versión 1, expiración 110 y Done false. La recuperación en 110 completa la versión 2 con los cuatro resultados de caso. La recuperación en 109 en cambio informa una ejecución pendiente y termina con 1; no roba un lease vivo. Omite now-ms para operar con el reloj real. `--delay-ms` pausa después de una reclamación para exponer una carrera de trabajador obsoleto sin cambiar la función de puntuación.

## Aprende e integra

1. [Particiona identidades de caso estables](stages/01-partition-stable-case-identities/docs/en.md).
2. [Persiste y cerca los leases de fragmento](stages/02-fence-each-shard-lease/docs/en.md).
3. [Acepta recibos idempotentes](stages/03-accept-idempotent-completion-receipts/docs/en.md).
4. [Compón un coordinador de procesos acotado](stages/04-run-a-bounded-local-worker-pool/docs/en.md).

[API.md](API.md) documenta el límite JSON y de procesos. Cualquier lenguaje puede escribir un archivo de predicciones y analizar el informe. Las pruebas de la etapa final compilan el binario del aprendiz elegido, usan procesos trabajadores reales, prueban la recuperación tras caída, escritores obsoletos retrasados, cambios del conjunto de datos y la preservación de estado corrupto:

```bash
python3 scripts/project_test.py distributed-eval-farm --all --solution --strict
```

## Límites honestos

El coordinador usa una instantánea completa de la ejecución de 4 MiB y un bloqueo consultivo POSIX local. Todos los escritores deben cooperar. Los sistemas de archivos de red, los escritores no confiables del almacén y los relojes entre hosts quedan fuera del contrato. La sincronización de archivos y el renombrado atómico demuestran recuperación ante caída del proceso; las garantías de sincronización de directorios y ante pérdida de energía no están implementadas.

Las predicciones ya están registradas. La puntuación por coincidencia exacta no juzga la calidad semántica, las citas ni la imparcialidad, y no se llama a ninguna API de modelo. No hay protocolo de trabajador en red, latido de lease, repartición dinámica, retroceso de reintentos ni demonio de planificación. `run` hace oleadas acotadas e informa leases pendientes en lugar de esperar indefinidamente; invócalo otra vez después de la expiración. La cancelación de contexto acota los callbacks cooperativos; la CLI además da a la ejecución un plazo de dos minutos. Estos son puntos de partida visibles para una extensión avanzada, no garantías de producción ocultas.
