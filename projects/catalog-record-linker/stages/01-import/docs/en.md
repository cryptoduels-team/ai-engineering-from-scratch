# Importa dos catálogos con identificadores de origen estables

Etapa 1 de 4. Conserva los identificadores estables y los campos originales del catálogo.

## Construye el mecanismo

left:map-1 y right:r-7 pueden describir el mismo atlas, pero ninguno de los dos registros de origen se descarta.

```figure
pj-catalog-record-linker-1
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La figura explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa import_catalog(text, source); exige las columnas id y title, y reserva source y source_id.

Lee [API.md](../../../API.md), incluidos los campos devueltos y el comportamiento ante fallos. El primer esqueleto suministra la lectura de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py catalog-record-linker --stage 1 --path learning-artifacts/catalog-record-linker --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, límites, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Los identificadores duplicados vuelven ambiguas las decisiones. Recházalos antes de generar candidatos.

Cuando termines las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
