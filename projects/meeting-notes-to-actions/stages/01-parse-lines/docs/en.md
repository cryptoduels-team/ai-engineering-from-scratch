# Analiza registros de acción explícitos con procedencia de línea

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

La prosa natural de una reunión contiene sugerencias, decisiones y compromisos. Empieza con un formato explícito: ACTION owner | YYYY-MM-DD | task. Este analizador conservador evita inventar un responsable a partir de nombres cercanos.

Conserva el número de línea original y el texto en cada registro analizado. Quien revise después debe poder rastrear una acción hasta exactamente lo que alguien escribió. Las líneas que no son acciones quedan fuera de la salida.

## Resuelve un caso concreto

La línea 1 es una decisión, la línea 2 es ACTION Mira |2026-10-01|Update guide y la línea 3 dice Maybe ask Ravi. Solo la línea 2 se convierte en candidata explícita. La gramática separada de propuestas puede reconocer "Priya will test login by2026-10-02" cuando se añaden los espacios normales.

```figure
pj-meeting-notes-to-actions-1
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de que la etapa está completa.

## Implementa el contrato

Implementa `parse_notes` según el contrato indicado.

Usa el [contrato público de la API](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Enumera las líneas originales antes de filtrar. Divide ACTION solo por los dos primeros separadores para que el cuerpo de la tarea pueda contener otra barra vertical sin desplazar al responsable y la fecha.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py meeting-notes-to-actions --init learning-artifacts/meeting-notes-to-actions`. Después califica de forma acumulada:

```bash
python3 scripts/project_test.py meeting-notes-to-actions --stage 1 --path learning-artifacts/meeting-notes-to-actions --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando termines todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/meeting-notes-to-actions
python3 cli.py samples/notes.txt --today 2026-09-29 --output actions.json --html actions.html --csv approved.csv
```

## Investiga en qué condiciones falla

Baja una acción dos líneas y vuelve a ejecutar. La cita guardada debe moverse también, mientras que la prosa sin relación sigue sin asignar.




## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/datetime.html)
