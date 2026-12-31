# Previsualiza cambios y revisa valores ambiguos

Etapa 3 de 4. Muestra cada celda modificada y pon en cuarentena las fechas inciertas.

## Construye el mecanismo

14/03/2026 pasa a 2026-03-14. Tanto 03/04/2026 como 04/03/2026 quedan pendientes porque ambos órdenes son plausibles.

```figure
pj-csv-repair-workbench-3
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa `preview(table, recipe)`, que devuelve `rows`, `changes`, `pending` y una huella de revisión SHA-256.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py csv-repair-workbench --stage 3 --path learning-artifacts/csv-repair-workbench --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Una fecha como 31/02/2026 es inválida, no solo ambigua. Déjala visible en lugar de forzarla.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
