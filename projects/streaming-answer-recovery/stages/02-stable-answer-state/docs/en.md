# Muestra el texto y las citas mediante identificadores estables

> Haz inofensiva la entrega duplicada sin dejar de conservar el estado incompleto.

**Tipo:** Construcción
**Lenguajes:** TypeScript, Go
**Etapa:** 2 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

El protocolo de respuesta añade a SSE identificadores enteros positivos contiguos y cargas JSON. Texto añade contenido, citation añade una URL HTTP(S) con etiqueta y complete marca la respuesta como terminada. Los IDs duplicados iguales se ignoran; las cargas duplicadas en conflicto, los huecos y los eventos posteriores a la finalización fallan.

## Ejemplo resuelto

El evento 1 añade Caf. Repetir el evento 1 no cambia nada. El evento 2 añade é y más texto. Una cita no implica la finalización. La respuesta sigue en borrador hasta que llega un evento complete.

```figure
pj-streaming-answer-recovery-2
```

## Implementa el contrato

`initial():Answer`; `apply(state,event):Answer`. Answer contiene text, citations, status, lastID y los eventos aceptados. `interrupt(state)` conserva el texto y marca interrupted. `cancel(state)` marca la respuesta no completada como cancelada; las respuestas canceladas ignoran los eventos posteriores.

Rechaza la entrada malformada antes de producir un artefacto parcial. Las pruebas incluyen registros retenidos, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py streaming-answer-recovery --init /tmp/streaming-answer-recovery-work
python3 scripts/project_test.py streaming-answer-recovery --stage 2 --path /tmp/streaming-answer-recovery-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del arranque de la primera etapa; las notas de arranque de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo de aprendizaje. Cuando apruebes la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Inyecta una cita javascript: y recházala antes de renderizarla. El texto de la cita es contenido y se renderiza con textContent.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [Biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
