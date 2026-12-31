# Analiza las entradas de subtítulo y conserva su sincronización

Etapa 1 de 4. Analiza las identidades de las entradas y conserva exactas las cadenas de tiempo.

## Construye el mecanismo

El mapa de entradas abre en 00:00.000 y cierra en 00:03.000. Su ventana de tres segundos se conserva en todas las traducciones.

```figure
pj-subtitle-localization-desk-1
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; la evaluación ejecuta tus funciones de Python.

## Contrato exacto

Implementa parse_vtt(text). El subconjunto admitido conserva los ids de entrada, los ajustes y el texto en varias líneas; omite los bloques NOTE y rechaza STYLE/REGION.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto suministra la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén las funciones anteriores pasando, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py subtitle-localization-desk --stage 1 --path learning-artifacts/subtitle-localization-desk --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, límites, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Las entradas solapadas son legales; los tiempos de inicio decrecientes y los intervalos de duración cero no se aceptan.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Sustituye la ruta de muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
