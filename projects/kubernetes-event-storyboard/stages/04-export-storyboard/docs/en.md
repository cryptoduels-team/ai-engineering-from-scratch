# Exporta el contexto para el asistente sin exponer datos sensibles

> Consume el paquete de Go en una línea de tiempo de TypeScript.

**Tipo:** Construcción
**Lenguajes:** Go, TypeScript
**Etapa:** 4 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Exporta un paquete de versión 1 con filas, observedAt y notas de censura explícitas. Descarta los mensajes crudos de los eventos y el spec/status de las cargas de trabajo, las etiquetas y las anotaciones no relacionadas. TypeScript valida el paquete y renderiza una línea de tiempo HTML con un filtro de Warning y un paquete JSON descargable.

## Ejemplo resuelto

El mensaje de la fixture contiene una credencial falsa. No debe aparecer en el JSON de Go ni en el HTML generado. La línea de tiempo sigue mostrando Warning/Failed, recuento 4, pod-old y revisión 7, de modo que la evidencia conservada se puede inspeccionar.

```figure
pj-kubernetes-event-storyboard-4
```

## Implementa el contrato

En Go, `Export(Bundle)(Pack,error)` compone el agrupado y la conexión. En TypeScript, `parsePack(text)` valida la versión, las filas, que los recuentos sean positivos y que las marcas de ocurrencia estén ordenadas; `timeline(pack)` devuelve HTML autónomo escapado.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados, separados de la fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py kubernetes-event-storyboard --init /tmp/kubernetes-event-storyboard-work
python3 scripts/project_test.py kubernetes-event-storyboard --stage 4 --path /tmp/kubernetes-event-storyboard-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del starter de la primera etapa; las notas de los starters posteriores describen el comportamiento nuevo. Las pruebas importan el espacio de trabajo del aprendiz. Cuando apruebes la etapa, ejecuta con tus propios datos el comando del README.

## Revisa y amplía la solución

Descarga el contexto filtrado de la página y vuelve a analizarlo. El filtro cambia lo que se ve, mientras que la descarga conserva el paquete censurado completo.

[Biblioteca estándar de Go](https://pkg.go.dev/std) y [biblioteca estándar de Node](https://nodejs.org/api/). Todas las fixtures y las implementaciones son originales.
