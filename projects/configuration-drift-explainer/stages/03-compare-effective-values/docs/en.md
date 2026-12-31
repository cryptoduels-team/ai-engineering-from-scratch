# Compara valores efectivos

> Distingue claves iguales, cambiadas, ausentes e inesperadas.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 3 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Compara los valores resueltos esperados con el mapa escalar observado. Emite una fila ordenada por cada clave de la unión. Una clave ausente es distinta de un null presente. Evalúa la igualdad antes de redactar, para que dos valores secretos distintos sigan informándose como cambiados.

## Ejemplo resuelto

El timeout efectivo es 5 pero el timeout observado es 30, así que kind es changed. api_token también cambia, pero tanto los valores mostrados como cada valor del historial pasan a [REDACTED]. region sigue igual.

```figure
pj-configuration-drift-explainer-3
```

## Implementa el contrato

`Compare(in Input) Report` devuelve `schemaVersion:1`, `drift:boolean` y `changes` ordenados. Cada fila tiene `key`, `kind`, `expected`, `observed`, `history` y `redacted`. Las claves sensibles coinciden con password/secret/token/api-key/credential sin distinguir mayúsculas, o con la lista explícita de sensibles.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py configuration-drift-explainer --init /tmp/configuration-drift-explainer-work
python3 scripts/project_test.py configuration-drift-explainer --stage 3 --path /tmp/configuration-drift-explainer-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de los esqueletos posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Ejecuta el comando del README con tu propia entrada después de superar la etapa.

## Revisa y amplía la solución

Añade una lista blanca explícita para un consumidor de CI que solo considera bloqueantes algunas filas de deriva seleccionadas.

[Go standard library](https://pkg.go.dev/std) y [Node standard library](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
