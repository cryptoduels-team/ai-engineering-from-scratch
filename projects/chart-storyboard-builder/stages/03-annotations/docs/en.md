# Vincula las anotaciones a los valores del gráfico

Etapa 3 de 4. Ancla cada anotación a un punto calculado.

## Construye el mecanismo

La anotación "Opening event" de la semana 1 pasa a ser "Opening event (18 people)" en el gráfico de suma.

```figure
pj-chart-storyboard-builder-3
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

Implementa annotate(spec,requests). Solo se pueden anotar puntos únicos y no ausentes.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py chart-storyboard-builder --stage 3 --path learning-artifacts/chart-storyboard-builder --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Una anotación es una etiqueta, no una afirmación de significancia estadística. El lenguaje causal necesita evidencia independiente.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
