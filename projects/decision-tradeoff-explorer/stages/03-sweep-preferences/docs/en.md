# Explora la sensibilidad y la dominancia

> Encuentra cuándo un cambio de preferencia invierte el orden.

**Tipo:** Construcción
**Lenguajes:** TypeScript
**Etapa:** 3 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Barre un peso de cero a uno. Distribuye el peso restante de forma proporcional entre los demás pesos de partida. Una opción elegible está dominada si otra no es peor en ningún criterio normalizado y es estrictamente mejor en al menos uno. La dominancia es independiente de los pesos de preferencia activos.

## Ejemplo resuelto

Con peso de accessibility .5, pods gana .68 frente a .67. Con .6, gana open gallery. El archivo sigue inelegible durante todo el barrido porque la evidencia faltante no se arregla cambiando las preferencias.

```figure
pj-decision-tradeoff-explorer-3
```

## Implementa el contrato

`dominated(data):string[]`; `sensitivity(data,id,steps=10)` devuelve steps+1 registros `{weight,weights,winner,scores}`. Exige un número entero de pasos entre 1 y 100 y otro criterio de partida con peso positivo.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py decision-tradeoff-explorer --init /tmp/decision-tradeoff-explorer-work
python3 scripts/project_test.py decision-tradeoff-explorer --stage 3 --path /tmp/decision-tradeoff-explorer-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de los esqueletos posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Ejecuta el comando del README con tu propia entrada después de superar la etapa.

## Revisa y amplía la solución

Inspecciona el límite exacto con un barrido más fino. El intervalo muestreado del cruce no es una prueba analítica de un único cruce.

[Go standard library](https://pkg.go.dev/std) y [Node standard library](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
