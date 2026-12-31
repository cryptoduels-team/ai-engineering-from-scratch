# Calcula agregados y elige una gramática de gráfico

Etapa 2 de 4. Calcula los datos que se trazarán y expone los periodos ausentes.

## Construye el mecanismo

La semana 1 suma 18 personas y promedia 9. Si se indican las semanas 1 a 4, la semana 3 se añade como periodo ausente explícito.

```figure
pj-chart-storyboard-builder-2
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

Implementa aggregate(table,reducer="sum",periods=None,grammar="bar"). Los grupos vacíos devuelven null, nunca un cero inventado.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py chart-storyboard-builder --stage 2 --path learning-artifacts/chart-storyboard-builder --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

No aceptes una lista de periodos que descarte datos observados. Tanto los ejes de barras como los de líneas incluyen el cero.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
