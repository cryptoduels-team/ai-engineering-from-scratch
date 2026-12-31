# Fusiona solapamientos antes de buscar huecos

**Tipo:** Construcción
**Lenguaje:** TypeScript
**Etapa:** 2 de 4
**Tiempo:** ~2 horas, tras los requisitos previos enlazados
**Requisitos previos:** La etapa anterior y [entorno de desarrollo](../../../../../phases/00-setup-and-tooling/01-dev-environment/docs/en.md), [gestión de datos](../../../../../phases/00-setup-and-tooling/09-data-management/docs/en.md).

## Qué construyes

Esta etapa contribuye a Calendar Focus Planner: encontrar tiempo libre real en un calendario, colocar tareas priorizadas y explicar cuáles no caben.

Tu contrato público es `availableSlots(events, window, bufferMinutes=0)`. La CLI y los archivos de muestra provistos viven en tu espacio de trabajo; implementa las funciones de dominio en `main.ts`. Conserva sus firmas para que otra aplicación pueda llamar a la misma frontera.

## Recorre el mecanismo

Dos reuniones solapadas no consumen la suma de sus duraciones. Expande cada evento con la amortiguación elegida, recórtalo a la ventana de trabajo, ordena por inicio y fusiona los intervalos solapados o adyacentes. El complemento de esa unión da los huecos libres reales.

Un cursor empieza al inicio de la ventana de trabajo. Antes de cada intervalo ocupado, emite un hueco solo si el intervalo empieza después del cursor. Mueve el cursor al final del intervalo ocupado. Después del último evento, emite el resto final. Este método es explicable y maneja reuniones anidadas sin contar dos veces.

| Entrada con amortiguación de 10 minutos | Intervalo ocupado fusionado |
|---|---|
| 09:20–10:25 y 09:50–11:10 | 09:20–11:10 |
| 12:50–14:40 | 12:50–14:40 |
| Ventana de trabajo | 09:00–17:00 |

## Predice antes de ejecutar

Calcula cada hueco libre a mano. Verifica que la duración ocupada más la duración libre equivale a la duración de la ventana.

```figure
pj-calendar-focus-planner-2
```

Cambia la entrada de la figura y comprueba los valores calculados. Relaciona un resultado modificado con una línea de tu implementación; la figura es un modelo explicativo, no un reemplazo del programa real.

## Construye y verifica

Desde la raíz del repositorio, inicializa una sola vez. Esto copia los tipos públicos, los esqueletos de funciones, un envoltorio de comando real y la entrada de muestra original. Una ejecución nueva de la primera etapa debería fallar porque las funciones de dominio no están implementadas.

```bash
python3 scripts/project_test.py calendar-focus-planner --init my-calendar-focus-planner
python3 scripts/project_test.py calendar-focus-planner --stage 2 --path my-calendar-focus-planner --strict
```

Implementa el contrato con la biblioteca estándar. Traza primero el ejemplo resuelto a mano. Deja las entradas de quien llama sin cambios y rechaza los datos mal formados con un error accionable. Las pruebas importan tu espacio de trabajo, nunca la solución de referencia.

## Escalera de pistas

1. Recorta antes de descartar intervalos fuera de la ventana.
2. Compara cada inicio con el último final fusionado.
3. Devuelve objetos nuevos para que los eventos de quien llama queden sin cambios.

## Qué deberías ver

En esta etapa el calificador informa pruebas reales que aprueban para las etapas 1 a 2. Después de completar las cuatro etapas, ejecuta la herramienta entregada con la muestra provista y luego sustituye tu propia entrada:

```bash
cd my-calendar-focus-planner
node cli.ts sample.ics tasks.json 2026-10-14 output 10
```

El artefacto final es un plan HTML inspeccionable, un horario legible por máquina y propuestas ICS portables para importar a mano. Abre el HTML e inspecciona el JSON acompañante en lugar de confiar solo en el código de salida. Cambia una entrada y explica exactamente qué resultado debe cambiar.

## Extiéndelo

Varía la amortiguación e identifica el punto exacto en que una tarea de 75 minutos deja de caber.

Alcance: el analizador admite eventos UTC explícitos y fechas de día completo. Las recurrencias y las zonas horarias con nombre deben expandirse antes con un exportador de calendario y se rechazan si aparecen. La CLI planifica un día de 09:00 a 17:00 UTC. Crea propuestas locales y nunca modifica un calendario de cuenta.

Referencia principal: [iCalendar RFC 5545](https://www.rfc-editor.org/rfc/rfc5545). La implementación y los datos de ejercicio son ejemplos didácticos originales.
