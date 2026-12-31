# Toma una instantánea de una base de datos local y define invariantes

Etapa 1 de 4. Captura el esquema, los recuentos de filas y las identidades de contenido de una fuente de solo lectura.

## Construye el mecanismo

Dos asistentes ocupan la tabla de origen. Una instantánea registra la sentencia CREATE TABLE, el recuento 2 y un hash de las representaciones de fila ordenadas.

```figure
pj-database-migration-rehearsal-1
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

Implementa snapshot(source). Usa la copia de seguridad de SQLite en memoria para incluir el estado confirmado visible en el WAL sin abrir la fuente en modo escritura.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py database-migration-rehearsal --stage 1 --path learning-artifacts/database-migration-rehearsal --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Un recuento de filas por sí solo no detecta que se sustituya a Ada por otra persona. Los hashes de contenido detectan cambios en los datos con el mismo recuento.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
