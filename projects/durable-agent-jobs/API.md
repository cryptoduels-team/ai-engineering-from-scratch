# Integración de cola durable

Compila `go build -o jobs .` dentro del espacio de trabajo completado. La CLI no tiene dependencias ni conexión de red. El JSON va a stdout, los errores a stderr; los fallos ordinarios salen con 1. La inyección de caída sale con 86 por diseño.

| Comando | Entrada | Resultado |
|---|---|---|
| `enqueue --store DIR --input FILE` | Arreglo JSON de objetos id/text | Recuento de registros solicitados, incluida la reentrega idéntica |
| `worker --store DIR` | Entradas persistidas existentes | Eventos Schema1 con id, versión reclamada, estado y reused_effect |
| `status --store DIR` | Directorio existente o vacío | Trabajos Schema1, efectos disponibles y alcance |
| `demo --input FILE` | Mismo formato de entrada | Transcripción de caída/recuperación de procesos hijo en un almacén temporal |

Los identificadores coinciden con `[a-z][a-z0-9-]{0,63}`. El texto está limitado a 1,000,000 bytes UTF-8 por registro, los arreglos de solicitud a 10,000 registros y cada documento JSON a 4 MiB. Los campos de entrada desconocidos y los documentos JSON posteriores fallan. Un identificador vincula permanentemente su texto original; usa un identificador nuevo para un informe cambiado.

Las opciones del trabajador son `--lease-ms` (predeterminado 30000), `--max-attempts` (3), `--max-jobs` (1), `--delay-ms` (0..60000), `--crash-after claim|effect` y `--now-ms` (predeterminado -1 significa la hora de pared actual). Un now-ms no negativo explícito suministra un reloj lógico fijo para las demostraciones. Evita mezclar relojes lógicos y reales en un mismo almacén.

El almacén contiene `ledger.lock`, `jobs.json`, `inputs/<id>.json` inmutable y `effects/<id>.json` inmutable. Los campos de trabajo preservan los nombres Go de la API de la etapa: ID, State, Version, LeaseUntil y Attempts. Los arrendamientos usan milisegundos enteros. Los campos de efecto son id, input_sha256, bytes y words.

`Enqueue`, `ClaimNext`, `CompleteClaim`, `Work` y `Status` componen las funciones de la etapa. Todas las operaciones de lectura-modificación-escritura del libro mayor adquieren el mismo bloqueo consultivo. ClaimNext reclama registros en ejecución caducados, conserva los intentos, guarda el nuevo reclamo y luego libera el bloqueo antes de la ejecución. La finalización recarga y comprueba la versión actual bajo ese bloqueo.

La publicación de recibos usa un archivo temporal sincronizado y un enlace duro atómico que rechaza reemplazos. Los datos de recibo existentes deben coincidir exactamente con el digest y los recuentos de entrada esperados. Esto tolera dos ejecuciones que compitan por publicar el mismo efecto local. Es un ejemplo de contrato de idempotencia propiedad del receptor, no una garantía externa de exactamente una vez.

Una llamada a status bloquea la instantánea de trabajos pero luego lee los archivos de efectos por separado. Puede mostrar un recibo cuya finalización aún está pendiente. Ese es un estado intermedio real, no una instantánea combinada transaccional. No interpretes status como una auditoría criptográfica ni edites archivos de almacenamiento mientras los trabajadores se ejecutan.

Para conectar un efecto remoto, conserva la identidad de entrada y la valla del arrendamiento, luego diseña primero la clave de idempotencia durable y el protocolo de reconciliación del receptor. Copiar solo la llamada `Finish` no puede proteger a un receptor de solicitudes duplicadas.
