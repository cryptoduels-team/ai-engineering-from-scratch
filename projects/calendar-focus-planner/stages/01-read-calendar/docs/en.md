# Lee intervalos explícitos de calendario

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 1 de 4
**Tiempo:** ~2 horas, tras los requisitos previos enlazados
**Requisitos previos:** [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué construyes

Esta etapa contribuye a Calendar Focus Planner: encontrar tiempo libre real en un calendario, colocar tareas priorizadas y explicar cuáles no caben.

Tu contrato público es `parseCalendar(text)`. La CLI y los archivos de muestra provistos viven en tu espacio de trabajo; implementa las funciones de dominio en `main.ts`. Conserva sus firmas para que otra aplicación pueda llamar a la misma frontera.

## Recorre el mecanismo

El texto de calendario es un protocolo, no una lista suelta de fechas. Despliega las líneas de continuación antes de leer las propiedades. Mantén juntas la identidad, el resumen, el inicio y el fin de cada evento. Rechaza extremos ausentes o invertidos e identidades duplicadas. Los eventos cancelados o transparentes no deben ocupar tiempo de enfoque.

Este analizador acotado acepta marcas de tiempo UTC y eventos de solo fecha con `DTSTART` y `DTEND` explícitos. Un evento de día completo `20261014` necesita `DTEND;VALUE=DATE:20261015` exclusivo; no infieras un final omitido ni sustituyas `DURATION`. Rechaza las reglas de recurrencia y de zona horaria porque tratarlas en silencio como un solo evento UTC crearía tiempo libre falso. Un evento usa un intervalo semiabierto: su fin es el primer instante que ya no está ocupado.

| Evento | Inicio | Fin |
|---|---|---|
| Sincronización del equipo | 09:30 | 10:15 |
| Horario de atención | 10:00 | 11:00 |
| Taller | 13:00 | 14:30 |

## Predice antes de ejecutar

Predice si una tarea que empieza exactamente a las 11:00 entra en conflicto con un evento que termina a las 11:00 cuando no se pide amortiguación.

```figure
pj-calendar-focus-planner-1
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un reemplazo del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una sola vez. Esto copia los tipos públicos, los esqueletos de funciones, un envoltorio de comando real y la entrada de muestra original. Una ejecución nueva de la primera etapa debería fallar porque las funciones de dominio no están implementadas.

```bash
python3 scripts/project_test.py calendar-focus-planner --init my-calendar-focus-planner
python3 scripts/project_test.py calendar-focus-planner --stage 1 --path my-calendar-focus-planner --strict
```

Implementa el contrato con la biblioteca estándar. Traza primero el ejemplo resuelto a mano. Deja las entradas de quien llama sin cambios y rechaza los datos mal formados con un error accionable. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Escalera de pistas

1. Despliega antes de dividir propiedades.
2. Valida las marcas de tiempo convirtiéndolas y comprobando el viaje de ida y vuelta.
3. Rechaza la semántica temporal no soportada en lugar de adivinarla.

## Qué deberías ver

En esta etapa el calificador informa pruebas reales que aprueban para las etapas 1 a 1. Después de completar las cuatro etapas, ejecuta la herramienta entregada con la muestra provista y luego sustituye tu propia entrada:

```bash
cd my-calendar-focus-planner
node cli.ts sample.ics tasks.json 2026-10-14 output 10
```

El artefacto final es un plan HTML inspeccionable, un horario legible por máquina y propuestas ICS portables para importar a mano. Abre el HTML e inspecciona el JSON acompañante en lugar de confiar solo en el código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Extiéndelo

Importa un evento de día completo y explica por qué no queda ningún hueco diurno.

Alcance: el analizador admite eventos UTC explícitos y fechas de día completo. Las recurrencias y las zonas horarias con nombre deben expandirse antes con un exportador de calendario y se rechazan si aparecen. La CLI planifica un día de 09:00 a 17:00 UTC. Crea propuestas locales y nunca modifica un calendario de cuenta.

Referencia principal: [iCalendar RFC 5545](https://www.rfc-editor.org/rfc/rfc5545). La implementación y los datos de ejercicio son ejemplos didácticos originales.
