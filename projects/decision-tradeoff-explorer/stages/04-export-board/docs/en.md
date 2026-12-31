# Exporta el escenario elegido

> Haz que el tablero produzca un registro de decisión reutilizable.

**Tipo:** Construcción
**Lenguajes:** TypeScript
**Etapa:** 4 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Exporta criteria.csv, decision-record.json y un tablero HTML interactivo. Los deslizadores recalculan las puntuaciones. El usuario elige una opción elegible y descarga los pesos actuales, las notas de origen y las filas puntuadas. Elegir la opción mejor clasificada es un valor por defecto, no un requisito.

## Ejemplo resuelto

Aumenta accessibility hasta que gane open gallery, selecciónala y descarga. Los pesos del JSON deben coincidir con los valores visibles de los deslizadores. Su campo chosen puede diferir de winner cuando un usuario elige a propósito otra opción elegible.

```figure
pj-decision-tradeoff-explorer-4
```

## Implementa el contrato

`record(data,weights={},chosen?):object`; `csv(data):string`; `html(data):string`. Los registros de versión 1 conservan criteria, options, weights, scores, chosen, winner, dominated y assumptions. Las cargas HTML escapan las etiquetas de cierre de script; el CSV entrecomilla las celdas y antepone texto a las fórmulas iniciales.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py decision-tradeoff-explorer --init /tmp/decision-tradeoff-explorer-work
python3 scripts/project_test.py decision-tradeoff-explorer --stage 4 --path /tmp/decision-tradeoff-explorer-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de los esqueletos posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Ejecuta el comando del README con tu propia entrada después de superar la etapa.

## Revisa y amplía la solución

Vuelve a alimentar score con el registro descargado, usando sus opciones, criterios y pesos, y compara cada puntuación antes de aceptarlo como evidencia de revisión.

[Go standard library](https://pkg.go.dev/std) y [Node standard library](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
