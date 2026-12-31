# Perfila columnas y declara sus roles y unidades

Etapa 1 de 4. Declara el significado de las columnas y mantén los valores vacíos separados del cero.

## Construye el mecanismo

La tabla de asistencia tiene 8 y 10 en la semana 1, un valor vacío en la semana 2 y 12 en la semana 4. Un valor vacío no tiene valor numérico.

```figure
pj-chart-storyboard-builder-1
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

Implementa parse_table(csv_text, roles), que exige group,value y unit.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py chart-storyboard-builder --stage 1 --path learning-artifacts/chart-storyboard-builder --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

NaN e infinito no pertenecen a un eje. Recházalos antes de agregar.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
