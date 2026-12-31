# Agrupa repeticiones sin perder marcas de tiempo

> Deduplica las instantáneas de eventos antes de sumar las series distintas.

**Tipo:** Construcción
**Lenguajes:** Go, TypeScript
**Etapa:** 2 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Las exportaciones repetidas de un mismo UID de evento son instantáneas de una sola serie. Conserva su recuento máximo y la unión de sus rangos de tiempo. Después agrupa los UID de evento distintos por UID de objeto, motivo y tipo, sumando esos recuentos. Ordena por momento de ocurrencia e identidad. La referencia representativa al objeto sale del primer UID de evento en orden léxico, mientras que eventUIDs conserva todas las identidades que contribuyen.

## Ejemplo resuelto

Dos instantáneas de event-fail con recuentos 2 y 4 aportan 4, no 6. Un UID de evento distinto con el mismo motivo y recuento 1 lleva el recuento agrupado a 5. Un nombre de pod reutilizado con un UID nuevo forma una fila diferente.

```figure
pj-kubernetes-event-storyboard-2
```

## Implementa el contrato

`Group(Bundle)([]Row,error)`. Las filas conservan object, reason, type, count, firstOccurrence, lastOccurrence, observedAt y eventUIDs ordenados. Rechaza un UID de evento reutilizado para otro objeto, motivo o tipo.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados de la fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py kubernetes-event-storyboard --init /tmp/kubernetes-event-storyboard-work
python3 scripts/project_test.py kubernetes-event-storyboard --stage 2 --path /tmp/kubernetes-event-storyboard-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del starter de la primera etapa; las notas de los starters posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Cuando apruebes la etapa, ejecuta con tus propios datos el comando del README.

## Revisa y amplía la solución

¿Qué evidencia se pierde cuando dos mensajes de evento tienen el mismo motivo? Explica por qué este informe compacto no reemplaza a la exportación original de eventos.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todas las fixtures y las implementaciones son originales.
