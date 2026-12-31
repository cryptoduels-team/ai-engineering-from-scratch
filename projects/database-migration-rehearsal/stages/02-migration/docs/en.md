# Aplica las migraciones solo a la copia desechable

Etapa 2 de 4. Ejecuta el SQL suministrado sobre una copia desechable en memoria.

## Construye el mecanismo

ALTER TABLE attendees ADD COLUMN city TEXT modifica la copia. Leer el archivo original después sigue devolviendo su esquema y sus filas originales.

```figure
pj-database-migration-rehearsal-2
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

Implementa rehearse(source,migration), conservando la evidencia incluso cuando un script de varias sentencias acierta en parte y luego falla.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py database-migration-rehearsal --stage 2 --path learning-artifacts/database-migration-rehearsal --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

ATTACH y las PRAGMA peligrosas pueden minar el comportamiento de solo copia. Deniégalos, junto con las funciones de extensión y de archivo. La política no es un aislamiento del sistema operativo.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
