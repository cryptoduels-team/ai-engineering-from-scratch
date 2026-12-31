# Modela participantes, materiales y unidades de inventario

Etapa 1 de 4. Valida cantidades, unidades y reglas explícitas de reparto.

## Construye el mecanismo

Ocho participantes necesitan papel por persona y tijeras por cada grupo de tres. Un frasco de pegamento no tiene cantidad en mililitros conocida salvo que suministres esa conversión.

```figure
pj-workshop-materials-planner-1
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa `validate(document)`. El factor de conversión describe una unidad de origen en unidades de destino.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py workshop-materials-planner --stage 1 --path learning-artifacts/workshop-materials-planner --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Rechaza cantidades negativas, ids de material duplicados, grupos de reparto en cero y ciclos de conversión incoherentes.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
