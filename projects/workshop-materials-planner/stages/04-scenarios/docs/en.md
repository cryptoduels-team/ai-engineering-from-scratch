# Exporta listas de empaque y escenarios de conteo de participantes

Etapa 4 de 4. Compara conteos de participantes y exporta un recibo de empaque.

## Construye el mecanismo

Mueve el control deslizante de participantes del HTML de 8 a 12. Los requisitos y faltantes se calculan a partir del mismo modelo de materiales para cada conteo.

```figure
pj-workshop-materials-planner-4
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

La entrada JSON contiene `participants`, `materials`, `inventory`, `conversions` y conteos `compare` opcionales. Salidas: packing-list.csv, shortages.json, planner.html. El control deslizante admite de 0 a 100 participantes; la CLI admite enteros no negativos arbitrarios. Descarga decisions.json para guardar el conteo elegido, vuelve a ejecutar con `--decisions decisions.json` e importa packing-list.csv a una hoja de cálculo con `csv.DictReader`.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py workshop-materials-planner --stage 4 --path learning-artifacts/workshop-materials-planner --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

El reparto supone una sesión concurrente y reutilización ilimitada dentro de cada grupo. No programa talleres secuenciales, plazos de adquisición ni sustituciones de material.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
