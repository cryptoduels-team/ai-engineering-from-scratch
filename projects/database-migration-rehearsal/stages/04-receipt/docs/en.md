# Exporta las pruebas necesarias para decidir si desplegar

Etapa 4 de 4. Combina las diferencias de esquema, los invariantes y la reversión en evidencia de despliegue.

## Construye el mecanismo

El ejemplo añade una columna y luego borra a un asistente. same_rows falla y la reversión no puede restaurar a la persona faltante, así que release_ready sigue en false.

```figure
pj-database-migration-rehearsal-4
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

El JSON de entrada contiene database (ruta relativa al JSON), el SQL de la migración, el SQL de la reversión y invariants. Si falta database, la demo crea un fixture SQLite propio dentro de la carpeta de salida. Las salidas son rehearsal.json, schema-diff.json y review.html. Una puerta de despliegue consume rehearsal.json y exige release_ready=true, conservando la evidencia individual de invariantes y reversión para revisión humana.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py database-migration-rehearsal --stage 4 --path learning-artifacts/database-migration-rehearsal --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

La herramienta no aplica migraciones a la base de datos original ni aprueba un despliegue. El ensayo puede consumir mucha memoria con tablas grandes; usa instantáneas locales pequeñas. El plazo de dos segundos para el progreso del SQL acota las sentencias, no todo el trabajo de copia de seguridad ni de hashing.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
