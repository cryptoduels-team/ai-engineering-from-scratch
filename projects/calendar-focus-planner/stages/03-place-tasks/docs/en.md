# Planifica según las prioridades y el tiempo disponible

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 3 de 4
**Tiempo:** ~2 horas, tras los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué construyes

Esta etapa contribuye a Calendar Focus Planner: encontrar tiempo libre real en un calendario, colocar tareas priorizadas y explicar cuáles no caben.

Tu contrato público es `schedule(tasks, events, window, bufferMinutes=0)`. La CLI y los archivos de muestra provistos viven en tu espacio de trabajo; implementa las funciones de dominio en `main.ts`. Conserva sus firmas para que otra aplicación pueda llamar a la misma frontera.

## Recorre el mecanismo

Ordena las tareas por prioridad descendente con un desempate estable por id. Coloca cada tarea en el hueco más temprano que sea lo bastante largo y después avanza el inicio de ese hueco. Mantén las tareas contiguas; dividir una tarea sería otra política que exige un contrato explícito.

La política es una heurística determinista, no un planificador óptimo. Una tarea grande de baja prioridad puede quedar sin programar aunque varios fragmentos pequeños sumen su duración. Informa ese resultado con un motivo en lugar de inventar tiempo libre o acortar la tarea.

| Tarea | Minutos | Resultado en la muestra |
|---|---|---|
| Ejemplo de lección | 75 | 11:10–12:25 |
| Revisar entregas | 45 | 14:40–15:25 |
| Grabar recorrido | 90 | 15:25–16:55 |
| Diseño de evaluación | 120 | Sin hueco contiguo |

## Predice antes de ejecutar

Sube la tarea de 120 minutos a prioridad cinco y predice qué otro trabajo queda sin programar.

```figure
pj-calendar-focus-planner-3
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un reemplazo del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una sola vez. Esto copia los tipos públicos, los esqueletos de funciones, un envoltorio de comando real y la entrada de muestra original. Una ejecución nueva de la primera etapa debería fallar porque las funciones de dominio no están implementadas.

```bash
python3 scripts/project_test.py calendar-focus-planner --init my-calendar-focus-planner
python3 scripts/project_test.py calendar-focus-planner --stage 3 --path my-calendar-focus-planner --strict
```

Implementa el contrato con la biblioteca estándar. Traza primero el ejemplo resuelto a mano. Deja las entradas de quien llama sin cambios y rechaza los datos mal formados con un error accionable. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Escalera de pistas

1. Copia las tareas antes de ordenarlas.
2. Exige que un solo hueco acomode la duración completa.
3. Conserva cada tarea rechazada con su duración original solicitada.

## Qué deberías ver

En esta etapa el calificador informa pruebas reales que aprueban para las etapas 1 a 3. Después de completar las cuatro etapas, ejecuta la herramienta entregada con la muestra provista y luego sustituye tu propia entrada:

```bash
cd my-calendar-focus-planner
node cli.ts sample.ics tasks.json 2026-10-14 output 10
```

El artefacto final es un plan HTML inspeccionable, un horario legible por máquina y propuestas ICS portables para importar a mano. Abre el HTML e inspecciona el JSON acompañante en lugar de confiar solo en el código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Extiéndelo

Compara el ajuste más temprano con el de tarea más corta primero en un conjunto de tareas original y explica el compromiso.

Alcance: el analizador admite eventos UTC explícitos y fechas de día completo. Las recurrencias y las zonas horarias con nombre deben expandirse antes con un exportador de calendario y se rechazan si aparecen. La CLI planifica un día de 09:00 a 17:00 UTC. Crea propuestas locales y nunca modifica un calendario de cuenta.

Referencia principal: [iCalendar RFC 5545](https://www.rfc-editor.org/rfc/rfc5545). La implementación y los datos de ejercicio son ejemplos didácticos originales.
