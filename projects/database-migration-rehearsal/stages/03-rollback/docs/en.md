# Ensaya la reversión y detecta pérdidas de datos

Etapa 3 de 4. Practica la operación inversa declarada y compara todo el estado capturado.

## Construye el mecanismo

Borrar al asistente 2 y luego eliminar una columna añadida no restaura al asistente. Una reversión sintácticamente correcta sigue fallando la reversibilidad.

```figure
pj-database-migration-rehearsal-3
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

Implementa test_rollback(source,migration,rollback). Compara el esquema, los hashes de contenido, los recuentos y los valores de secuencia con la instantánea original.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py database-migration-rehearsal --stage 3 --path learning-artifacts/database-migration-rehearsal --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Esto comprueba la reversión suministrada contra esta instantánea de entrada. No demuestra la recuperación para cualquier conjunto de datos de producción ni conserva la configuración a nivel de conexión.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
