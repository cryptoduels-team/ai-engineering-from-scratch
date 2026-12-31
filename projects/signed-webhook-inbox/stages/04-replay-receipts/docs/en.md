# Reproduce entregas aceptadas con recibos de procesamiento

> Hace explícita cada nueva ejecución de procesamiento sin romper la deduplicación del transporte.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 4 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

La reproducción lee solo las entradas aceptadas de la bandeja. El procesador local del proyecto extrae eventId y data del JSON y escribe un recibo de procesamiento indexado por el ID de entrega más un ID de ejecución explícito. Repetir la misma ejecución devuelve su recibo existente; una ejecución distinta es una reproducción deliberada.

## Ejemplo resuelto

La entrega delivery-1 lleva business-42. La ejecución de reproducción review-1 crea un recibo; repetir review-1 no crea ninguno. Una nueva entrega delivery-2 puede llevar business-42 y es una identidad de transporte distinta. La deduplicación a nivel de negocio es una política posterior.

```figure
pj-signed-webhook-inbox-4
```

## Implementa el contrato

`Replay(dir,id,run,now)(Processing,created,error)`; campos schemaVersion, deliveryId, runId, businessEventId, bodySHA256, processedAt y payload. Los modos de CLI demo, serve, sign, inspect y replay componen los contratos. El procesador escribe un artefacto local y no llama a ningún servicio externo con efectos secundarios.

Rechaza la entrada malformada antes de producir un artefacto parcial. Las pruebas incluyen registros retenidos, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py signed-webhook-inbox --init /tmp/signed-webhook-inbox-work
python3 scripts/project_test.py signed-webhook-inbox --stage 4 --path /tmp/signed-webhook-inbox-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del arranque de la primera etapa; las notas de arranque de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo de aprendizaje. Cuando apruebes la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Envía receipt.payload a una cola posterior con una clave de idempotencia. Los efectos exactamente una vez externos requieren un diseño transaccional aparte; un recibo de procesamiento local no puede establecer esa garantía.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [Biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
