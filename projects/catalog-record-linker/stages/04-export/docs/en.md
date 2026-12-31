# Exporta el cruce de referencias y el catálogo combinado

Etapa 4 de 4. Exporta un cruce de referencias que conserva las fuentes y las entidades revisadas.

## Construye el mecanismo

Lee crosswalk.csv con csv.DictReader, une su source_id al catálogo original y localiza la entidad resultante en merged-catalog.json.

```figure
pj-catalog-record-linker-4
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La figura explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

La entrada tiene left_csv, right_csv y un threshold opcional. Las salidas son crosswalk.csv, merged-catalog.json y review.html. Descarga decisions.json, añade entradas `{left,right,match,values}` por pares y después pasa `--decisions decisions.json`. Una huella rechaza las revisiones hechas para otras entradas de origen.

Lee [API.md](../../../API.md), incluidos los campos devueltos y el comportamiento ante fallos. El primer esqueleto suministra la lectura de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py catalog-record-linker --stage 4 --path learning-artifacts/catalog-record-linker --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, límites, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Ninguna similitud combina registros automáticamente. ready informa de las combinaciones aceptadas y resueltas; no afirma que se haya inspeccionado cada candidato.

Cuando termines las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
