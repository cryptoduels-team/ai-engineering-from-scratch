# Ordena las alternativas según el tiempo disponible

Etapa 3 de 4. Maximiza la cobertura de metas dentro de un presupuesto de tiempo declarado.

## Construye el mecanismo

Un mapa rápido de 45 minutos puede superar a una ruta completa de 90 minutos cuando ambos cubren la misma meta declarada. Las metas distintas cubiertas pesan más que el ahorro de tiempo.

```figure
pj-community-learning-path-finder-3
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visualización explica esta etapa; la calificación ejecuta tus funciones de Python.

## Contrato exacto

Implementa rank_paths(index,goals,budget,completed=None). Combina las rutas cerradas, deduplica la unión de prerrequisitos compartidos y luego ordena por cobertura, minutos e ID.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores las componen.

## Comprueba el resultado

```bash
python3 scripts/project_test.py community-learning-path-finder --stage 3 --path learning-artifacts/community-learning-path-finder --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

El orden refleja metas explícitas y minutos estimados, no la calidad didáctica ni garantiza el dominio del tema.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo. Sustituye la ruta de ejemplo por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
