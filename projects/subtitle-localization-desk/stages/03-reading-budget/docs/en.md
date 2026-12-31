# Revisa la longitud, la terminología y el significado de las entradas

Etapa 3 de 4. Calcula la carga de lectura sin mover las marcas de tiempo.

## Construye el mecanismo

Una entrada de 3 segundos a 12 caracteres por segundo tiene un presupuesto de 36 caracteres sin espacios. Un subtítulo más largo se marca para revisión.

```figure
pj-subtitle-localization-desk-3
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; la evaluación ejecuta tus funciones de Python.

## Contrato exacto

Implementa inspect(proposals,cps=17), eliminando las etiquetas de entrada antes de contar los puntos de código visibles sin espacios.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto suministra la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén las funciones anteriores pasando, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py subtitle-localization-desk --stage 3 --path learning-artifacts/subtitle-localization-desk --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, límites, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

El recuento de puntos de código es una aproximación transparente, no una velocidad de lectura propia de cada idioma. Las comprobaciones de glosario no certifican el significado.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Sustituye la ruta de muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
