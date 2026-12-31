# Evita procesar dos veces la misma entrega con una bandeja de entrada persistente

> Persiste la identidad y el cuerpo aceptados antes de confirmar la entrega.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 3 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Escribe un archivo temporal con modo 0600, sincroniza su contenido y publícalo mediante un enlace duro atómico que no sobrescribe. Sincroniza el directorio antes de confirmar el éxito. Los nombres de archivo de entrega son digests SHA-256 de los IDs, lo que impide el recorrido de rutas. Los IDs existentes con bytes brutos idénticos son reintentos del transporte; unos bytes distintos son un conflicto.

## Ejemplo resuelto

La primera entrega firmada devuelve HTTP 202. El mismo ID y los mismos bytes devuelven 200 sin reemplazar el acceptedAt original. El mismo ID con una firma nueva válida pero un cuerpo distinto devuelve 409. Un cuerpo modificado bajo la firma antigua devuelve 401 antes de almacenarse.

```figure
pj-signed-webhook-inbox-3
```

## Implementa el contrato

`Accept(dir,id,body,now)(Entry,created,error)`; `LoadEntry(dir,id)(Entry,error)`. Entry guarda schemaVersion, deliveryId, el cuerpo en base64, sha256 y acceptedAt. `ErrConflict` identifica IDs de entrega reutilizados. Los registros almacenados corruptos fallan de forma cerrada.

Rechaza la entrada malformada antes de producir un artefacto parcial. Las pruebas incluyen registros retenidos, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py signed-webhook-inbox --init /tmp/signed-webhook-inbox-work
python3 scripts/project_test.py signed-webhook-inbox --stage 3 --path /tmp/signed-webhook-inbox-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del arranque de la primera etapa; las notas de arranque de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo de aprendizaje. Cuando apruebes la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Mata el proceso entre la escritura y el enlace. Los archivos .pending sin enlazar pueden quedar en disco, pero nunca son entregas aceptadas. Este diseño de sistema de archivos local requiere soporte de enlaces duros y fsync; no afirmes un comportamiento equivalente en sistemas de archivos de red arbitrarios.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [Biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
