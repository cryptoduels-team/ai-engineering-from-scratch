# Encuentra rutas viables e identifica los requisitos que faltan

Etapa 2 de 4. Expande una meta hasta su secuencia con los prerrequisitos primero.

## Construye el mecanismo

Publicar necesita recolección, y la recolección necesita lo básico. Con lo básico completado, la ruta contiene recolección y después publicación.

```figure
pj-community-learning-path-finder-2
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

Implementa path_for(index,target,completed=None), que devuelve los prerrequisitos faltantes separados de los pasos conocidos.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py community-learning-path-finder --stage 2 --path learning-artifacts/community-learning-path-finder --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Un prerrequisito faltante no se puede omitir en silencio. Los ID externos marcados explícitamente como completados pueden satisfacerlo.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
