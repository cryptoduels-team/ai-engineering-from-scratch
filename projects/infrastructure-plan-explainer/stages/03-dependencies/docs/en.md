# Traza las dependencias declaradas y los resultados desconocidos

La etapa 3 de 4. Traza las referencias hasta direcciones concretas del plan.

## Construye el mecanismo

svc.app referencia svc.db.endpoint. El grafo conecta svc.app con svc.db aunque el valor del endpoint sea desconocido.

```figure
pj-infrastructure-plan-explainer-3
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. Lo visual explica esta etapa; la evaluación ejecuta tus funciones de Python.

## Contrato exacto

Implementa impact_graph(plan), conservando las referencias a recursos no resueltas y filtrando las raíces de expresiones variable/local.

Lee [API.md](../../../API.md), incluidos los campos devueltos y el comportamiento ante fallos. El primer esqueleto aporta la entrada y salida de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores, porque las etapas posteriores se componen de ellas.

## Comprueba el resultado

```bash
python3 scripts/project_test.py infrastructure-plan-explainer --stage 3 --path learning-artifacts/infrastructure-plan-explainer --strict
```

Las pruebas de la etapa incluyen entradas reservadas independientes de la demostración, fronteras, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Condiciones de fallo y posibles mejoras

Este grafo sigue las referencias declaradas a recursos. Las salidas dinámicas de módulos y el comportamiento del proveedor pueden requerir información que no está en el plan guardado.

Cuando hayas completado las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo del aprendiz. Sustituye la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor que describe el README del proyecto.
