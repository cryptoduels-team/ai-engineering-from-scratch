# Conserva los bytes originales y el identificador de entrega

> Lee el cuerpo autenticado exacto antes de decodificar los datos de negocio.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 1 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Lee las peticiones POST con X-Delivery-ID, X-Timestamp y X-Signature. Conserva los bytes brutos con exactitud. Los espacios en blanco del JSON forman parte del contenido firmado; decodificar y luego volver a serializar alteraría el mensaje autenticado.

## Ejemplo resuelto

El cuerpo del fixture termina en un salto de línea en disco. Firmar ese archivo incluye su salto de línea. Eliminar el último byte cambia la firma aunque el objeto JSON represente los mismos datos. El identificador de entrega del transporte es distinto del eventId de negocio que va dentro del cuerpo.

```figure
pj-signed-webhook-inbox-1
```

## Implementa el contrato

`ReadDelivery(*http.Request)(Delivery,error)` devuelve ID, Timestamp, Signature y Body. Exige POST, una marca de tiempo decimal canónica int64, un ID que coincida con [A-Za-z0-9][A-Za-z0-9._-]{0,127} y entre 1 y 65536 bytes brutos. La validez del JSON es responsabilidad de la etapa de procesamiento.

Rechaza la entrada malformada antes de producir un artefacto parcial. Las pruebas incluyen registros retenidos, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py signed-webhook-inbox --init /tmp/signed-webhook-inbox-work
python3 scripts/project_test.py signed-webhook-inbox --stage 1 --path /tmp/signed-webhook-inbox-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del arranque de la primera etapa; las notas de arranque de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo de aprendizaje. Cuando apruebes la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Envía el mismo JSON con espacios en blanco distintos y compara su digest SHA-256 bruto. No uses la igualdad semántica de JSON en la frontera de la firma.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [Biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
