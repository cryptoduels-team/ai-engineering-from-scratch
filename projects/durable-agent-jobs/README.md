# Trabajos duraderos de agentes

Construye una cola local de informes que puedes interrumpir entre la reclamación, la salida y la finalización. Reinicia otro trabajador contra el mismo directorio e inspecciona exactamente qué trabajo se repite. El artefacto terminado acepta tus registros de texto y escribe un recibo vinculado al contenido por trabajo.

Go encaja bien con un pequeño binario trabajador autónomo y operaciones explícitas de sistema de archivos. El núcleo y la CLI usan solo su biblioteca estándar. Cuatro etapas llevan unas 8 horas. Necesitas Go 1.22+, Python 3.10+ para el calificador, Linux o macOS, y structs, punteros, errores y JSON básicos. Empieza con [A Tour of Go](https://go.dev/tour/) si esos conceptos son nuevos. Aprende las [API del sistema de archivos de os](https://pkg.go.dev/os) junto a la etapa 4.

## Construye y ejecuta tu versión

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py durable-agent-jobs --init /tmp/durable-agent-jobs-work
python3 scripts/project_test.py durable-agent-jobs --stage 1 --path /tmp/durable-agent-jobs-work --strict
```

El primer comando provee contratos tipados, una CLI y una entrada de muestra. La primera prueba falla a propósito hasta que implementes `stage1.go`. Continúa por las cuatro etapas y después califica y ejecuta tu espacio de trabajo terminado:

```bash
python3 scripts/project_test.py durable-agent-jobs --all --path /tmp/durable-agent-jobs-work --strict --report /tmp/durable-learner.json
cd /tmp/durable-agent-jobs-work
go build -o /tmp/durable-learner .
/tmp/durable-learner demo --input samples/jobs.json
```

La demostración llama a tu binario en procesos separados. Solo un informe completo del aprendiz establece la finalización local; las pruebas de referencia no otorgan un certificado.

## Ejecuta la referencia con tus propios datos

```bash
cd projects/durable-agent-jobs/solution
go build -o /tmp/durable-jobs .
STORE=$(mktemp -d /tmp/durable-jobs.XXXXXX)
/tmp/durable-jobs enqueue --store "$STORE" --input samples/jobs.json
/tmp/durable-jobs worker --store "$STORE" --max-jobs 100
/tmp/durable-jobs status --store "$STORE"
```

La entrada es un arreglo JSON de `{ "id": "report-one", "text": "your report text" }`. Edita una copia de la muestra provista o pasa tu propia ruta. Un enqueue repetido idéntico es seguro. Una carga modificada bajo un ID existente genera conflicto. Los recibos de salida incluyen SHA256, longitud en bytes UTF-8 y conteo de palabras delimitadas por espacios en blanco; este trabajador no genera ni envía un informe mediante un modelo.

Para una caída repetible, usa un almacén nuevo:

```bash
CRASH_STORE=$(mktemp -d /tmp/durable-crash.XXXXXX)
/tmp/durable-jobs enqueue --store "$CRASH_STORE" --input samples/jobs.json
/tmp/durable-jobs worker --store "$CRASH_STORE" --now-ms 100 --lease-ms 10 --crash-after effect
/tmp/durable-jobs status --store "$CRASH_STORE"
/tmp/durable-jobs worker --store "$CRASH_STORE" --now-ms 111 --lease-ms 10 --max-jobs 100
/tmp/durable-jobs status --store "$CRASH_STORE"
```

El comando de caída termina a propósito con 86. Antes de la recuperación, `incident-summary` está en ejecución v1 y su recibo ya existe: 95 bytes, 11 palabras. Después de la recuperación está completado v4, intentos 2, y el trabajador informa `reused_effect: true`. La segunda muestra completa v2 con un recibo de 79 bytes y 12 palabras. Cambia `--crash-after effect` por `claim` para observar la recuperación antes de que exista una salida. `go run . demo` automatiza la secuencia de caída con efecto y limpia solo su propio directorio temporal.

`--now-ms` es un reloj de prueba inyectado. Omítelo para una ejecución con el reloj real. `--delay-ms 500` permite que otro proceso recupere una reclamación expirada antes de que termine la antigua. Las finalizaciones obsoletas fallan; dos procesos trabajadores ordinarios pueden reclamar trabajos distintos con seguridad.

## Aprende cada límite

1. [Crea identidades de trabajo estables](stages/01-create-jobs-with-stable-identity/docs/en.md).
2. [Reclama con una versión y un lease](stages/02-claim-with-a-lease-and-version/docs/en.md).
3. [Recupera y cerca a los trabajadores antiguos](stages/03-finish-or-reclaim-expired-work/docs/en.md).
4. [Persiste instantáneas y recupera efectos](stages/04-write-and-recover-atomic-snapshots/docs/en.md).

[API.md](API.md) define el contrato de integración. Llama al binario desde cualquier lenguaje y analiza su JSON. El calificador compila el espacio de trabajo elegido y prueba caídas reales, trabajadores concurrentes, finalización obsoleta, entrada modificada y preservación de estado corrupto:

```bash
python3 scripts/project_test.py durable-agent-jobs --all --solution --strict
```

## Límites honestos

El almacén coordina procesos cooperativos en un sistema de archivos POSIX local con bloqueos consultivos. No lo pongas en NFS, no rodees el envoltorio, no lo compartas con escritores no confiables ni lo trates como un servicio autenticado. Windows necesita otra implementación de bloqueos.

La ejecución es al menos una vez. El recibo local inmutable hace idempotente este efecto en particular; no hace que pagos, correos o escrituras remotas arbitrarias sean exactamente una vez. Una caída puede dejar archivos temporales o una entrada sin referencia. El renombrado de instantáneas y la sincronización de archivos protegen la recuperación del proceso pero no prometen durabilidad ante pérdida de energía sin sincronización de directorios. En el límite de intentos, los trabajos siguen visibles para reconciliación manual. El artefacto es una cola de tamaño didáctico con un límite de instantánea de 4 MiB y sin planificación, renovación de latidos ni transporte remoto.
