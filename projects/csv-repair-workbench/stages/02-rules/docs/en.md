# Propón reglas explícitas de normalización

Etapa 2 de 4. Construye una receta explícita y ordenada a partir de la política suministrada.

## Construye el mecanismo

El recorte de espacios ocurre antes de la búsqueda de alias, así que " North Garden " puede mapearse al North Garden canónico. No se aplica ningún sinónimo adivinado.

```figure
pj-csv-repair-workbench-2
```

Cambia los controles, predice el resultado intermedio y compáralo con la evidencia calculada. La visual explica esta etapa; el calificador ejecuta tus funciones de Python.

## Contrato exacto

Implementa `propose(table, aliases=None, date_columns=None)`. Cada regla es una operación explícita de trim, alias o fecha.

Lee [API.md](../../../API.md), incluidos los campos de retorno y el comportamiento ante fallos. El primer espacio de trabajo inicial provee la E/S de archivos y la presentación HTML; implementa las funciones de dominio en `main.py`. Mantén pasando las funciones anteriores porque las etapas posteriores las componen.

## Verifícalo

```bash
python3 scripts/project_test.py csv-repair-workbench --stage 2 --path learning-artifacts/csv-repair-workbench --strict
```

Las pruebas de etapa incluyen entradas reservadas independientes de la demo, casos límite, datos mal formados y un caso adversario. Inspecciona la aserción que falla antes de cambiar una regla.

## Límite de fallo y extensión

Una columna desconocida es un error. Los valores faltantes siguen faltantes; una política de imputación es una posible extensión.

Después de las cuatro etapas, ejecuta `python3 cli.py samples/input.json --output my-output` dentro de tu espacio de trabajo de aprendizaje. Reemplaza la ruta de la muestra por tu propio documento JSON, inspecciona los archivos y entrega el artefacto exportado al consumidor descrito en el README del proyecto.
