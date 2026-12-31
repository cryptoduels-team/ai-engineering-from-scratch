# Revisa coincidencias y resuelve campos en conflicto

Etapa 3 de 4. Exige enlaces uno a uno y resoluciones de campos explícitas.

## Construye el mecanismo

Quien revisa enlaza dos registros de atlas y elige el año de publicación correcto. Un año sin resolver se conserva como conflicto junto al valor izquierdo elegido.

```figure
pj-catalog-record-linker-3
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La figura explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa reconcile(left, right, decisions) conservando las fuentes y los registros sin coincidencia.

Lee [API.md](../../../API.md), incluidos los campos devueltos y el comportamiento ante fallos. El primer esqueleto suministra la lectura de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py catalog-record-linker --stage 3 --path learning-artifacts/catalog-record-linker --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, límites, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Rechaza dos coincidencias aceptadas que compartan el mismo registro. La resolución de identidad de muchos a uno necesita una política aparte.

Cuando termines las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
