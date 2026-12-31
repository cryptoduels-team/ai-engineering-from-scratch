# Puntúa categorías a partir de características visibles del archivo

Etapa 2 de 4. Explica las categorías a partir de la evidencia de extensión y nombre de archivo.

## Construye el mecanismo

workshop-handout.csv obtiene `tables=3` y `documents=2`, así que gana `tables` con ambas puntuaciones visibles.

```figure
pj-download-folder-sort-desk-2
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa `categorize(record)`. El nombre de archivo es evidencia débil; las extensiones reconocidas reciben tres puntos.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py download-folder-sort-desk --stage 2 --path learning-artifacts/download-folder-sort-desk --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Esta es una heurística de clasificación transparente, no verificación MIME ni análisis de malware. Agrega una sonda de formato por separado.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
