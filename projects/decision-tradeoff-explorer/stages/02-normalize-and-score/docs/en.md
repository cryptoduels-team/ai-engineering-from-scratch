# Calcula puntuaciones comparables

> Normaliza las unidades sin ocultar valores faltantes ni restricciones duras.

**Tipo:** Construcción
**Lenguajes:** TypeScript
**Etapa:** 2 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

La normalización de beneficio es (value-min)/(max-min); la de costo es (max-value)/(max-min). Normaliza los pesos activos para que sumen uno. Un límite de costo es un máximo; un límite de beneficio es un mínimo. Cualquier valor faltante o violación de límite deja la puntuación agregada en null.

## Ejemplo resuelto

Open gallery normaliza a access .9, setup .2, flow .8. Con pesos .5,.3,.2 la puntuación es .67. Pods obtiene .68 y ocupa el primer lugar. Un flow desconocido en el archivo produce null en lugar de una puntuación renormalizada.

```figure
pj-decision-tradeoff-explorer-2
```

## Implementa el contrato

`normalize(c:Criterion,v:number):number`; `score(data,weights={}):Row[]` ordenado por puntuación descendente y luego por ID. Cada fila tiene `{id,label,score,missing,violations,normalized}`. Las sobrescrituras de peso son magnitudes no negativas sin normalizar; los pesos inválidos, desbordados o todos en cero lanzan error. Lee las sobrescrituras de peso solo de propiedades propias; los ID de criterio como constructor son datos válidos.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py decision-tradeoff-explorer --init /tmp/decision-tradeoff-explorer-work
python3 scripts/project_test.py decision-tradeoff-explorer --stage 2 --path /tmp/decision-tradeoff-explorer-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de los esqueletos posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Ejecuta el comando del README con tu propia entrada después de superar la etapa.

## Revisa y amplía la solución

¿Por qué reescalar cada criterio a partir de las opciones actuales cambiaría la respuesta al añadir una opción irrelevante?

[Go standard library](https://pkg.go.dev/std) y [Node standard library](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
