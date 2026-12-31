# Reconstruye eventos completos a partir de fragmentos de bytes

> Haz que el encuadre UTF-8 y SSE sobreviva a cualquier frontera del transporte.

**Tipo:** Construcción
**Lenguajes:** TypeScript, Go
**Etapa:** 1 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Construye un decodificador UTF-8 incremental y un analizador de líneas. Maneja LF, CRLF y CR, incluso cuando el separador o un carácter multibyte queda partido entre trozos. Una línea en blanco despacha los datos; EOF por sí solo no lo hace. Los comentarios se ignoran. Varios campos de datos se unen con un salto de línea.

## Ejemplo resuelto

Divide los dos bytes de é entre varias llamadas. No debe aparecer ningún carácter de reemplazo. `id: 1`, `data: Caf` y una línea en blanco despachan un evento. Un evento sin id nuevo hereda el id anterior; un id vacío lo reinicia.

```figure
pj-streaming-answer-recovery-1
```

## Implementa el contrato

`new SSEDecoder().push(bytes:Uint8Array,final=false):Event[]`, donde Event es `{id,event,data}`. El tipo de evento predeterminado es message. Ignora los valores de id que contienen NUL. El volcado final rechaza el UTF-8 truncado y descarta los datos sin despachar. Este subconjunto ignora los campos retry.

Rechaza la entrada malformada antes de producir un artefacto parcial. Las pruebas incluyen registros retenidos, separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py streaming-answer-recovery --init /tmp/streaming-answer-recovery-work
python3 scripts/project_test.py streaming-answer-recovery --stage 1 --path /tmp/streaming-answer-recovery-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del arranque de la primera etapa; las notas de arranque de las etapas posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo de aprendizaje. Cuando apruebes la etapa, ejecuta el comando del README con tu propia entrada.

## Revisa y amplía la solución

Prueba una línea de datos final sin línea en blanco. Explica por qué despacharla antes de tiempo puede mostrar JSON incompleto.

[Eventos enviados por el servidor de WHATWG](https://html.spec.whatwg.org/multipage/server-sent-events.html).
