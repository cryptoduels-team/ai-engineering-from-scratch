# Haz un inventario de archivos e identifícalos por su contenido

Etapa 1 de 4. Calcula el hash de los bytes y retiene identidades de archivo relativas a la raíz.

## Construye el mecanismo

handout.txt y duplicate.txt contienen los mismos bytes. Sus nombres de archivo difieren mientras sus valores SHA-256 coinciden.

```figure
pj-download-folder-sort-desk-1
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa `inventory(folder)`, leyendo archivos regulares por transmisión y rechazando enlaces simbólicos.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py download-folder-sort-desk --stage 1 --path learning-artifacts/download-folder-sort-desk --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Un enlace simbólico puede escaparse de la raíz seleccionada. El inventario lo rechaza; nunca se ejecuta el contenido de los archivos.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
