# Planifica destinos y saca a la luz conflictos de nombres

Etapa 3 de 4. Reserva cada destino antes de planificar el siguiente archivo.

## Construye el mecanismo

Dos archivos note.txt se convierten en documents/note.txt y documents/note-2.txt. Las rutas ocupadas existentes participan del mismo conjunto de colisiones.

```figure
pj-download-folder-sort-desk-3
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa `plan_moves(records, occupied=None)`; los grupos contienen cada fuente que comparte un resumen de contenido.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py download-folder-sort-desk --stage 3 --path learning-artifacts/download-folder-sort-desk --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Pliega mayúsculas y minúsculas en los destinos para evitar las colisiones habituales de los sistemas de archivos insensibles a mayúsculas. Los bytes duplicados se informan, nunca se borran.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
