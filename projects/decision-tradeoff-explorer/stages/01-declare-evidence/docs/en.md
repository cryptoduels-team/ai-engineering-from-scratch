# Declara opciones y evidencia

> Explicita rangos, restricciones e incertidumbre.

**Tipo:** Construcción
**Lenguajes:** TypeScript
**Etapa:** 1 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Crea una tabla de criterios y opciones. Cada criterio declara un rango fijo min/max, una dirección de costo o beneficio y un peso no negativo. Cada opción aporta un valor numérico o null más una nota de origen para cada criterio. null significa no medido, nunca cero.

## Ejemplo resuelto

Open gallery tiene access 9, setup 8 y flow 8. Exhibition pods tiene 6,2,7. La disposición del archivo tiene flow desconocido y permanece visible pero inelegible. Los tres fixtures son datos didácticos propios.

```figure
pj-decision-tradeoff-explorer-1
```

## Implementa el contrato

`parse(text:string):Decision`. Criterios: `{id,label,weight,direction,min,max,limit?}`. Opciones: `{id,label,values:{criterion:number|null},notes:{criterion:string}}`. Rechaza ID duplicados, notas faltantes, números fuera de rango, claves de criterio desconocidas, peso total cero o no finito y anchos de rango no finitos. Como máximo 30 criterios, 200 opciones y un MiB.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py decision-tradeoff-explorer --init /tmp/decision-tradeoff-explorer-work
python3 scripts/project_test.py decision-tradeoff-explorer --stage 1 --path /tmp/decision-tradeoff-explorer-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de los esqueletos posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Ejecuta el comando del README con tu propia entrada después de superar la etapa.

## Revisa y amplía la solución

Sustituye la tabla de la exposición por una decisión de tu trabajo. Registra qué valores están medidos y cuáles son estimaciones.

[Go standard library](https://pkg.go.dev/std) y [Node standard library](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
