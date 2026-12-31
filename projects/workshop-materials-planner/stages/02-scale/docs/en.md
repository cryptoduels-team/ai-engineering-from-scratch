# Escala los consumibles y el equipo compartido por separado

Etapa 2 de 4. Escala los consumibles y las herramientas reutilizables con ecuaciones distintas.

## Construye el mecanismo

Con ocho participantes, dos hojas por persona son 16 hojas. Un par de tijeras por cada tres participantes son ceil(8/3)=3 pares.

```figure
pj-workshop-materials-planner-2
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa `scale(model,participants=None)`; conserva las cantidades decimales exactas como cadenas.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py workshop-materials-planner --stage 2 --path learning-artifacts/workshop-materials-planner --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversarial. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Nueve participantes siguen necesitando tres pares, pero diez necesitan cuatro. Prueba la discontinuidad en lugar de multiplicar linealmente cada material.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
