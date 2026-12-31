# Publica una lista de verificación en HTML y un resumen sin interpretar las entradas como código

Etapa 4 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Una lista de verificación resulta útil cuando se puede leer y revisar fuera del analizador. Valida las citas de línea de origen antes de renderizar responsables, fechas, tareas y líneas de origen en HTML, escapando cada campo renderizado. Marca los elementos vencidos solo en relación con una fecha explícita suministrada.

El HTML es un artefacto de revisión estático. No envía mensajes ni crea tareas en otros sistemas. Sus contadores separan las acciones listas, las incompletas y las vencidas para que quien lee pueda priorizar la revisión.

## Resuelve un caso concreto

La primera ejecución de la bandeja exporta cero filas porque ready no es aprobado. El HTML selecciona decisiones explícitas, descarga un archivo JSON de decisiones y la siguiente ejecución de la CLI exporta a CSV solo las filas aprobadas completas.

```figure
pj-meeting-notes-to-actions-4
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de que la etapa está completa.

## Implementa el contrato

Implementa `publish` según el contrato indicado.

Usa el [contrato público de la API](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Los ids estables vinculan las opciones de revisión con el responsable, el vencimiento, la tarea y las líneas de origen. El driver provisto asigna cada id actual antes de validar las decisiones y luego rechaza cualquier id desconocido u obsoleto antes de escribir la salida. Un archivo de decisiones cuyas líneas de origen hayan cambiado debe revisarse de nuevo. Los selectores conservan las opciones aprobadas y rechazadas actuales al descargar las decisiones. Escapa cada campo importado; el único script ejecutable del HTML es el descargador de archivo de decisiones incluido.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py meeting-notes-to-actions --init learning-artifacts/meeting-notes-to-actions`. Después califica de forma acumulada:

```bash
python3 scripts/project_test.py meeting-notes-to-actions --stage 4 --path learning-artifacts/meeting-notes-to-actions --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando termines todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/meeting-notes-to-actions
python3 cli.py samples/notes.txt --today 2026-09-29 --output actions.json --html actions.html --csv approved.csv
```

## Investiga en qué condiciones falla

Pega una etiqueta script en una tarea. Debe renderizarse como texto de origen y la descarga de decisiones debe contener solo ids de acción y valores de decisión permitidos.

Las líneas ACTION son candidatas autoritativas; NAME will TASK by YYYY-MM-DD es una gramática de propuestas conservadora. Las sugerencias sin estructura fuera de esas gramáticas quedan sin asignar. La revisión HTML no publica tareas ni envía mensajes.


## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/datetime.html)
