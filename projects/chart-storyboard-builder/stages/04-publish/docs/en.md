# Exporta un guion gráfico accesible y un comprobante de los datos

Etapa 4 de 4. Produce gráficos SVG portables y recibos legibles por máquina.

## Construye el mecanismo

El gráfico de líneas se corta entre las semanas 2 y 3. El hueco sigue siendo visible tanto en el SVG como en los valores null exportados.

```figure
pj-chart-storyboard-builder-4
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

El JSON de entrada contiene csv, roles, periods opcional y charts con [{grammar,reducer,annotations}]. Las salidas son chart-N.svg, chart-specs.json y storyboard.html. El consumidor carga chart-specs.json, selecciona cada entrada de charts y llama a render_svg(spec); así reproduce la visualización portable sin el CSV de entrada.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py chart-storyboard-builder --stage 4 --path learning-artifacts/chart-storyboard-builder --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Esta herramienta admite barras categóricas y líneas ordenadas con un orden de periodos explícito. No infiere fechas, causalidad ni intervalos de confianza; usa un análisis estadístico aparte para eso.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
