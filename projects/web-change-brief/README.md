# Resumen de cambios web

Convierte capturas HTML ruidosas en un informe pequeño de cambios exactos en el texto legible.

Construyes un informe de cambios autónomo, changes.json y una instantánea baseline.json reutilizable. Entradas: dos capturas HTML guardadas de la misma URL, o una línea base JSON guardada y una URL HTTP(S) en vivo explícita.

## Antes de empezar

Go 1.22 o posterior. El núcleo requerido usa la biblioteca estándar y se ejecuta sin conexión. La biblioteca estándar de Go expone límites HTTP, cancelación de contexto, reemplazo atómico de archivos y plantillas HTML seguras sin framework.

- Escribe funciones, slices, mapas y retornos de error en Go.
- Entiende el estado de una respuesta HTTP, el Content-Type y el cuerpo.
- Entiende que una captura de texto y una página web renderizada exponen información distinta.

## Constrúyelo

```bash
python3 scripts/project_test.py web-change-brief --init my-web-change-brief
python3 scripts/project_test.py web-change-brief --stage 1 --path my-web-change-brief
python3 scripts/project_test.py web-change-brief --all --solution --strict
```

El primer comando crea un espacio de trabajo incompleto a propósito. Las etapas posteriores extienden el mismo archivo fuente; sus pruebas incluyen entradas reservadas nuevas. Las aprobaciones de la solución de referencia verifican los ejemplos y no otorgan un certificado de aprendiz.

## Úsalo

```bash
cd projects/web-change-brief/solution
go run . --before fixtures/before.html --after fixtures/after.html --url https://example.invalid/makerspace --out ./web-change-output
```

Abre localmente el index.html resultante. Copia el HTML y el JSON a tu propio flujo de trabajo, o importa las funciones nombradas desde main. La demostración incluida ejecuta la misma implementación sobre fixtures originales:

```bash
python3 demo.py
```

## Etapas

1. [Extrae el texto antes de comparar páginas](stages/01-extract-readable-blocks/docs/en.md)
2. [Compara el texto exacto y conserva los duplicados](stages/02-compare-snapshots/docs/en.md)
3. [Descarga una página sin perder la línea base](stages/03-fetch-and-save/docs/en.md)
4. [Exporta un resumen que una persona pueda inspeccionar](stages/04-export-change-evidence/docs/en.md)

## Qué establece el resultado

El extractor es un escáner de bloques legibles deliberadamente limitado, no un DOM de HTML5 ni un navegador. No ejecuta JavaScript, no evalúa la visibilidad por CSS ni descarga recursos enlazados. Se ignora el orden de los bloques; se conservan los conteos de texto repetido. Las frases de filtrado pueden ocultar cambios útiles, así que usa la misma política explícita de filtrado para ambas capturas.

Modo en vivo: go run . --fetch https://YOUR_HOST/YOUR_PAGE --baseline ./web-change-output/baseline.json --out ./next-report. Solo se descarga la página seleccionada, con un tiempo de espera HTTP, un límite de cuerpo de 2 MB y redirecciones al mismo host. Las descargas HTTPS rechazan las redirecciones a HTTP. La línea base existente permanece intacta salvo que se pase explícitamente --accept después de un informe exitoso. No se instala monitoreo en segundo plano ni notificaciones.

Las pruebas de proveedor usan respuestas controladas o HTTP de loopback. Verifican los contratos de solicitud y respuesta, no la calidad de un modelo ni la disponibilidad de un servicio en vivo. Ninguna conexión de cuenta, mensaje saliente, tarea recurrente ni despliegue en la nube se configura en este proyecto.

## Hazlo tuyo

Sustituye los fixtures creados para este proyecto por una exportación pequeña de tu flujo de trabajo y escribe el resultado esperado antes de ejecutarlo. Conserva un segundo conjunto de ejemplos para la evaluación. Una demostración útil de antes y después debe mostrar la entrada, la evidencia intermedia inspeccionable y la salida portable; no debe sustituir un resultado medido por una afirmación de popularidad.

## Referencia principal

[Documentación oficial de la API](https://pkg.go.dev/net/http). Todo el código del proyecto, la prosa de la lección y los fixtures son originales.
