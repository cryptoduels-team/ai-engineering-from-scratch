# Maneja la reconexión y la cancelación

> Reanuda desde el último evento aceptado, no desde el último byte parcial.

**Tipo:** Construcción
**Lenguajes:** TypeScript, Go
**Etapa:** 3 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Go sirve un flujo SSE del proyecto en escrituras de tres bytes y cierra deliberadamente la primera petición a mitad de é. La función connect de TypeScript envía Last-Event-ID en la petición siguiente, crea un decodificador nuevo, conserva el estado de respuesta aceptado y maneja la cancelación con AbortSignal.

## Ejemplo resuelto

La primera conexión acepta el evento 1 y luego termina con un error de UTF-8 truncado: texto Caf, estado interrupted, lastID 1. La reconexión envía Last-Event-ID:1. Go emite a partir del evento 2 complete, lo que produce Café una sola vez, una cita y el estado completed.

```figure
pj-streaming-answer-recovery-3
```

## Implementa el contrato

TypeScript `connect(url,state,onState,signal?):Promise<Answer>` limitan cada conexión a 1 MiB y marcan los fallos como interrupted. Cancela y libera el lector de la respuesta después de datos malformados, de una cancelación o de la finalización de la aplicación, para que los flujos fallidos no queden abiertos. Go `Encode(StreamEvent)([]byte,error)`, `After(events,last)([]StreamEvent,error)`, `Handler(events)http.Handler`. No hay ningún bucle de reconexión automática oculto; quien llama elige cada conexión.

Rechaza la entrada malformada antes de producir un artefacto parcial. Las pruebas incluyen registros retenidos, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py streaming-answer-recovery --init /tmp/streaming-answer-recovery-work
python3 scripts/project_test.py streaming-answer-recovery --stage 3 --path /tmp/streaming-answer-recovery-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del arranque de la primera etapa; las notas de arranque de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo de aprendizaje. Cuando apruebes la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Aborta entre dos eventos. Una respuesta cancelada debe conservar su texto en borrador y no debe reconectarse cuando el usuario pulsa reanudar.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [Biblioteca estándar de Node](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
