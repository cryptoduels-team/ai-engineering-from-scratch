# Exporta una propuesta de calendario revisable

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 4 de 4
**Tiempo:** ~2 horas, tras los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué construyes

Esta etapa contribuye a Calendar Focus Planner: encontrar tiempo libre real en un calendario, colocar tareas priorizadas y explicar cuáles no caben.

Tu contrato público es `exportCalendar(plan, createdAt); renderPlan(plan)`. La CLI y los archivos de muestra provistos viven en tu espacio de trabajo; implementa las funciones de dominio en `main.ts`. Conserva sus firmas para que otra aplicación pueda llamar a la misma frontera.

## Recorre el mecanismo

Un bloque de enfoque exportado es una propuesta. Dale una identidad estable derivada de la identidad de la tarea y del inicio programado, extremos UTC explícitos y una marca de tiempo de creación suministrada por quien llama. Escapa las propiedades de texto y pliega las líneas largas sin partir un carácter UTF-8.

El HTML explica el mismo horario en términos humanos, incluido el trabajo sin programar. El JSON permite que otro programa inspeccione la decisión. La importación manual del ICS mantiene la edición final del calendario bajo el control del aprendiz y evita credenciales de cuenta en este proyecto.

| Salida | Propósito |
|---|---|
| focus.ics | Eventos propuestos portables |
| plan.json | Resultado de programación inspeccionable |
| plan.html | Revisión humana y tareas rechazadas |

## Predice antes de ejecutar

Usa un título de tarea que contenga una coma y un salto de línea. Exporta, vuelve a analizar y verifica que el título y el intervalo sobreviven.

```figure
pj-calendar-focus-planner-4
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un reemplazo del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una sola vez. Esto copia los tipos públicos, los esqueletos de funciones, un envoltorio de comando real y la entrada de muestra original. Una ejecución nueva de la primera etapa debería fallar porque las funciones de dominio no están implementadas.

```bash
python3 scripts/project_test.py calendar-focus-planner --init my-calendar-focus-planner
python3 scripts/project_test.py calendar-focus-planner --stage 4 --path my-calendar-focus-planner --strict
```

Implementa el contrato con la biblioteca estándar. Traza primero el ejemplo resuelto a mano. Deja las entradas de quien llama sin cambios y rechaza los datos mal formados con un error accionable. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Escalera de pistas

1. Escapa los valores antes de plegar líneas.
2. Cuenta bytes UTF-8 en lugar de la longitud de cadena de JavaScript para el plegado.
3. Usa una marca de tiempo de creación fija en las pruebas.

## Qué deberías ver

En esta etapa el calificador informa pruebas reales que aprueban para las etapas 1 a 4. Después de completar las cuatro etapas, ejecuta la herramienta entregada con la muestra provista y luego sustituye tu propia entrada:

```bash
cd my-calendar-focus-planner
node cli.ts sample.ics tasks.json 2026-10-14 output 10
```

El artefacto final es un plan HTML inspeccionable, un horario legible por máquina y propuestas ICS portables para importar a mano. Abre el HTML e inspecciona el JSON acompañante en lugar de confiar solo en el código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Extiéndelo

Construye un adaptador aparte que convierta las propuestas de un planificador externo en registros `Task` validados, manteniendo este planificador como la frontera determinista.

Alcance: el analizador admite eventos UTC explícitos y fechas de día completo. Las recurrencias y las zonas horarias con nombre deben expandirse antes con un exportador de calendario y se rechazan si aparecen. La CLI planifica un día de 09:00 a 17:00 UTC. Crea propuestas locales y nunca modifica un calendario de cuenta.

Referencia principal: [iCalendar RFC 5545](https://www.rfc-editor.org/rfc/rfc5545). La implementación y los datos de ejercicio son ejemplos didácticos originales.
