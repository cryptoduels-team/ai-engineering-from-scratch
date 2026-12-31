# Bandeja de entrada de webhooks firmados

Ayuda a quienes desarrollan a alimentar flujos de agentes con eventos externos sin perder reintentos ni aceptar cargas alteradas. Verifica un esquema de firma creado para este proyecto sobre el cuerpo crudo, aplica límites de marca de tiempo y almacena identidades de entrega estables antes del despacho. Exporta un receptor HTTP y una CLI de repetición que distingue un reintento de transporte de un evento de negocio nuevo.

Solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Las implementaciones en Go son ejercitadas por el calificador.

## Constrúyelo

1. [Conserva los bytes crudos y la identidad de entrega](stages/01-preserve-delivery/docs/en.md)
2. [Verifica firmas y límites de marca de tiempo](stages/02-verify-authenticity/docs/en.md)
3. [Deduplica reintentos con una bandeja duradera](stages/03-durable-deduplication/docs/en.md)
4. [Reproduce entregas aceptadas con recibos de proceso](stages/04-replay-receipts/docs/en.md)

```bash
python3 scripts/project_test.py signed-webhook-inbox --init /tmp/signed-webhook-inbox-work
python3 scripts/project_test.py signed-webhook-inbox --stage 1 --path /tmp/signed-webhook-inbox-work --strict
python3 scripts/project_test.py signed-webhook-inbox --all --solution --strict
```

El espacio de trabajo nuevo falla hasta que lo implementes. Las ejecuciones de la solución de referencia nunca otorgan certificados de finalización al aprendiz.

## Ejecuta e inspecciona el receptor real

```bash
cd projects/signed-webhook-inbox/solution
go run . --mode demo
```

La demostración que termina sola envía entregas HTTP reales a un receptor de loopback: una original, un reintento de transporte y un byte crudo alterado. Espera los estados 202, 200 y 401, vuelve a abrir la entrega persistida y reproduce explícitamente dos veces el cuerpo aceptado bajo el mismo id de ejecución. La segunda repetición reutiliza el recibo de proceso.

Para tu propia bandeja persistente, proporciona un secreto compartido de al menos 16 bytes mediante WEBHOOK_SECRET usando tu gestor de entorno. No pongas claves reales en el historial de comandos ni en archivos de código fuente.

```bash
go build -o /tmp/webhook-inbox .
/tmp/webhook-inbox --mode serve --dir /tmp/my-webhook-inbox --listen 127.0.0.1:8141 --seconds 120
/tmp/webhook-inbox --mode sign --id delivery-1 --timestamp 1770000000 --body fixtures/event.json
/tmp/webhook-inbox --mode inspect --dir /tmp/my-webhook-inbox --id delivery-1
/tmp/webhook-inbox --mode replay --dir /tmp/my-webhook-inbox --id delivery-1 --run review-1
```

Usa la marca de tiempo Unix actual al firmar una entrega en vivo; la marca de tiempo fija anterior ilustra la forma de la cabecera. Envía los bytes exactos del archivo con las cabeceras X-Delivery-ID, X-Timestamp y X-Signature devueltas. El receptor imprime su URL de escucha y se detiene tras el tiempo de vida finito. Un 202 exitoso significa que los bytes autenticados se aceptaron de forma duradera, no que se haya ejecutado una acción de negocio.

El esquema original v1 autentica la marca de tiempo, la identidad de entrega y el cuerpo crudo con HMAC-SHA256. No es un formato de firma compatible con proveedores. Las entradas en disco conservan las cargas crudas en base64; estos archivos son evidencia privada y no son contexto de asistente redactado. Los archivos nuevos usan permisos solo para el propietario.

La persistencia local usa fsync y enlaces duros atómicos sin sobrescribir los registros de identidad existentes. Falla si el sistema de archivos carece de esas capacidades. Los archivos temporales pendientes pueden quedar tras una caída, pero no son entradas aceptadas. Los recibos de proceso son artefactos JSON locales, no prueba de efectos secundarios exactamente una vez externos. Los ids de evento de negocio y los ids de entrega de transporte permanecen separados.

[Go HMAC](https://pkg.go.dev/crypto/hmac), [operaciones de archivo de Go](https://pkg.go.dev/os) y [Go HTTP](https://pkg.go.dev/net/http) documentan las primitivas usadas aquí.

## Evidencia de finalización

```bash
python3 scripts/project_test.py signed-webhook-inbox --all --path /tmp/signed-webhook-inbox-work --strict --report /tmp/signed-webhook-inbox-result.json
```

Los informes locales son evidencia autoinformada sin firma. Las figuras editables calculan valores ilustrativos; la CLI ejecuta la implementación real.
