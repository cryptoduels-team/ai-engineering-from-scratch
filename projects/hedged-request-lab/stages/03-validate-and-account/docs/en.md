# Valida los ganadores y contabiliza el trabajo tardío

> Un error rápido no puede ganar, y la cancelación es una observación más que una garantía de facturación.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 3 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Solo puede ganar HTTP 200 con un valor JSON no vacío. Lee como máximo 64KiB. Después de un ganador, cancela la petición y recoge las observaciones pendientes del cliente durante como máximo 100 ms. Registra los intentos no observados si ese periodo de gracia expira. Un intento que llega después del ganador se marca como tardío aunque haya terminado por cancelación.

## Ejemplo resuelto

Un primario que devuelve HTTP 500 en 1 ms no supera a un secundario que devuelve JSON válido en 15 ms. El ganador es el índice 1. El fixture puede seguir completando el trabajo del servicio primario después de que el cliente lo haya cancelado.

```figure
pj-hedged-request-lab-3
```

## Implementa el contrato

`ValidBody(status int,body []byte)(string,error)`; `Read(ctx,client,endpoint,index) Attempt`. Attempt registra status, valid, cancelled, late, elapsedMs y de forma opcional value/error. Receipt distingue cancelRequested y unobserved. Ningún resultado del cliente puede probar que el cálculo del servicio se detuvo.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados distintos del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py hedged-request-lab --init /tmp/hedged-request-lab-work
python3 scripts/project_test.py hedged-request-lab --stage 3 --path /tmp/hedged-request-lab-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Ejecuta el comando del README con tu propia entrada después de aprobar la etapa.

## Revisa y amplía la solución

Usa un endpoint que ignore a propósito la cancelación de la petición. Compara el cliente cancelado con el contador de trabajo completado del fixture.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
