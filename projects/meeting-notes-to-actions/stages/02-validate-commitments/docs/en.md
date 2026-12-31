# Valida responsables y fechas de calendario

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Una lista de acciones es dato operativo. Rechaza fechas de calendario imposibles en lugar de aceptar una forma que solo se parece a una fecha. Un responsable o una fecha ausentes no son un fallo del analizador; son una marca de revisión.

Usa el marcador literal ? para los campos desconocidos. Así la incertidumbre sigue visible en la salida estructurada. El análisis de fechas usa fechas de calendario ISO sin inventar una zona horaria para los compromisos de día completo.

Exige que las citas de origen sean una lista no vacía de enteros positivos. Rechaza los booleanos aunque Python los trate como enteros. Las citas inválidas o ausentes no pueden convertirse en evidencia fiable en la lista de verificación publicada.

## Resuelve un caso concreto

2026-02-30 tiene el patrón de dígitos correcto pero no es una fecha de calendario. El marcador ? significa un campo del compromiso ausente y produce needs_date o needs_owner en lugar de adivinar un valor.

```figure
pj-meeting-notes-to-actions-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de implementación de abajo siguen siendo la fuente de evidencia de que la etapa está completa.

## Implementa el contrato

Implementa `validate_action` según el contrato indicado.

Usa el [contrato público de la API](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el driver provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Analiza las fechas con date.fromisoformat después de exigir la forma ISO prevista. Valida las líneas de origen como enteros positivos y rechaza explícitamente bool, las listas vacías y los valores con forma de HTML.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una sola vez con `python3 scripts/project_test.py meeting-notes-to-actions --init learning-artifacts/meeting-notes-to-actions`. Después califica de forma acumulada:

```bash
python3 scripts/project_test.py meeting-notes-to-actions --stage 2 --path learning-artifacts/meeting-notes-to-actions --strict
```

Un espacio de trabajo nuevo debe fallar hasta que implementes el contrato. Cuando termines todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/meeting-notes-to-actions
python3 cli.py samples/notes.txt --today 2026-09-29 --output actions.json --html actions.html --csv approved.csv
```

## Investiga en qué condiciones falla

Intenta aprobar una acción cuyo responsable es?. La bandeja debe rechazar la aprobación y dejar el compromiso incompleto para revisión.




## Referencias

[Referencia técnica principal](https://docs.python.org/3/library/datetime.html)
