# Modela recursos, metas y relaciones de prerrequisito

Etapa 1 de 4. Modela el tiempo de cada recurso, las metas y las aristas de prerrequisito.

## Construye el mecanismo

El mapeo del vecindario empieza por lo básico de coordenadas, luego pasa a la recolección de campo y después a la publicación. El análisis avanzado exige además un prerrequisito externo de estadística.

```figure
pj-community-learning-path-finder-1
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

Implementa catalog(resources). Los ciclos conocidos son errores; los prerrequisitos desconocidos siguen siendo explícitos.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py community-learning-path-finder --stage 1 --path learning-artifacts/community-learning-path-finder --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Las duraciones son minutos enteros positivos. Esta herramienta didáctica de búsqueda exacta limita el catálogo a 18 recursos.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
