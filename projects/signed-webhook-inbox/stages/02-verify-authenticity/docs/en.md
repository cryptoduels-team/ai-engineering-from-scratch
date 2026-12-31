# Verifica las firmas y el margen de tiempo permitido

> Autentica la identidad, la marca de tiempo y los bytes brutos con un esquema didáctico explícito.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 2 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

La firma del proyecto es v1= seguido de HMAC-SHA256 en hexadecimal minúscula sobre decimalTimestamp + punto + deliveryID + punto + rawBody. El secreto compartido proviene de una variable de entorno y nunca se escribe en la bandeja de entrada. Verifica con hmac.Equal y acota las marcas de tiempo aceptadas.

## Ejemplo resuelto

Con now=1770000000 y una ventana de 300 segundos, se aceptan now-300 y now+300. now-301 está caducada. Alterar un solo byte del cuerpo o el ID de entrega invalida la autenticación incluso dentro de la ventana temporal.

```figure
pj-signed-webhook-inbox-2
```

## Implementa el contrato

`Sign(key []byte,id string,timestamp int64,body []byte)string`; `Verify(Delivery,key,now,skew)error`. Las claves requieren al menos 16 bytes; el margen debe estar entre 0 y 1 hora. El receptor usa cinco minutos. Este formato es original y no es compatible con el de ningún proveedor de webhooks con nombre propio.

Rechaza la entrada malformada antes de producir un artefacto parcial. Las pruebas incluyen registros retenidos, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py signed-webhook-inbox --init /tmp/signed-webhook-inbox-work
python3 scripts/project_test.py signed-webhook-inbox --stage 2 --path /tmp/signed-webhook-inbox-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del arranque de la primera etapa; las notas de arranque de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo de aprendizaje. Cuando apruebes la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Añade un adaptador de proveedor solo después de implementar y probar sus reglas publicadas de firma sobre bytes brutos. No supongas que otro servicio usa este mismo orden de concatenación.

[HMAC de Go](https://pkg.go.dev/crypto/hmac) y [SHA-256 de Go](https://pkg.go.dev/crypto/sha256).
