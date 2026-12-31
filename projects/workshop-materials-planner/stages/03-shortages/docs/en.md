# Calcula faltantes y revisa conversiones inciertas

Etapa 3 de 4. Concilia el inventario sin adivinar conversiones desconocidas.

## Construye el mecanismo

Doce participantes necesitan 24 hojas; con 20 a mano faltan 4. Para el pegamento, 0.1 litro pasa a 100 mililitros mediante un factor explícito de 1000.

```figure
pj-workshop-materials-planner-3
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa `shortages(model,participants=None)`. Una entrada de inventario no convertible deja `available` y `shortage` en nulo.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py workshop-materials-planner --stage 3 --path learning-artifacts/workshop-materials-planner --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Un frasco no es una unidad estándar de volumen. Agrega su tamaño declarado a las conversiones o deja la fila incierta para revisión.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
