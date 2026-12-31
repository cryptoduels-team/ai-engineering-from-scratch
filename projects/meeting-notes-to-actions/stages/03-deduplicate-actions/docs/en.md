# Deduplica compromisos exactos sin perder citas

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Las notas repetidas pueden duplicar una tarea. Agrupa por responsable normalizado, fecha de vencimiento y texto de tarea normalizado, y luego fusiona todos los números de línea de origen. Dos personas asignadas a la misma tarea siguen siendo dos compromisos.

Esta es una normalización exacta, no una deduplicación semántica. Evita fusionar paráfrasis automáticamente porque sus plazos o su alcance pueden diferir. La revisión humana es más segura que borrar en silencio una obligación distinta.

## Resuelve un caso concreto

Dos compromisos idénticos en las líneas 2 y 8 se colapsan en una fila con citations[2,8]. Cambiar el responsable o la fecha de vencimiento crea un segundo compromiso aunque el texto de la tarea siga siendo idéntico.

```figure
pj-meeting-notes-to-actions-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de que la etapa está completa.

## Implementa el contrato

Implementa `deduplicate` según el contrato indicado.

Usa el [contrato público de la API](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Construye la clave con el responsable, el vencimiento y la tarea normalizados, conservando el texto que se muestra. Fusiona los conjuntos de citas en orden ordenado para que las importaciones repetidas produzcan una salida determinista.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py meeting-notes-to-actions --init learning-artifacts/meeting-notes-to-actions`. Después califica de forma acumulada:

```bash
python3 scripts/project_test.py meeting-notes-to-actions --stage 3 --path learning-artifacts/meeting-notes-to-actions --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando termines todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/meeting-notes-to-actions
python3 cli.py samples/notes.txt --today 2026-09-29 --output actions.json --html actions.html --csv approved.csv
```

## Investiga en qué condiciones falla

Escribe una paráfrasis con un plazo posterior. Explica por qué una fusión semántica automática podría borrar una obligación real.




## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/datetime.html)
