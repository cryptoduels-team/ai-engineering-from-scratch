# Exporta un plan de archivo revisado para un gestor de archivos

Etapa 4 de 4. Comprueba las identidades de origen antes de consumir los movimientos seleccionados.

## Construye el mecanismo

Seleccionar handout.txt produce `approved=true` para ese archivo. Si su contenido cambia después del inventario, la validación rechaza el plan.

```figure
pj-download-folder-sort-desk-4
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

La entrada JSON contiene la carpeta relativa al archivo JSON y cadenas opcionales de destinos ocupados. Salidas: moves.json, duplicates.json, review.html. Descarga y edita decisions.json con la huella retenida y un arreglo `approved` de rutas fuente; después vuelve a ejecutar con `--decisions decisions.json`. Un gestor de archivos importa `review_plan(folder, json.load(open("moves.json")), decisions)` y ejecuta solo sus movimientos aprobados tras comprobar la disponibilidad del destino.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py download-folder-sort-desk --stage 4 --path learning-artifacts/download-folder-sort-desk --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

En este proyecto no se mueve ningún archivo. Los gestores de archivos deben reservar los destinos y volver a comprobar la identidad justo antes de mover; esta puerta de planificación no es una transacción ni un sandbox del sistema operativo.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
