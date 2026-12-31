# Carga capas de configuración con nombre

> Rechaza la configuración ambigua antes de comparar entornos.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 1 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Implementa `Load` para un objeto JSON de hasta un MiB con `layers` ordenadas, `observed` obligatorio y nombres exactos de clave `sensitive` opcionales. Los nombres de capa deben ser únicos. Esta herramienta usa claves planas y escalares; aplana explícitamente las configuraciones anidadas antes de usarla.

## Ejemplo resuelto

El fixture declara timeout 30 en defaults.json y luego timeout 5 en env:TIMEOUT. Ambos valores sobreviven al análisis de la entrada. Un objeto timeout anidado se rechaza porque este contrato no implica una política de fusión profunda.

```figure
pj-configuration-drift-explainer-1
```

## Implementa el contrato

`Load(data []byte) (Input, error)` devuelve registros tipados `Layer{Name, Values}`. Rechaza campos desconocidos en el nivel superior y en cada capa, JSON sobrante, mapas nulos, nombres duplicados y claves en blanco. Los escalares pueden ser null, cadena, booleano o número.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py configuration-drift-explainer --init /tmp/configuration-drift-explainer-work
python3 scripts/project_test.py configuration-drift-explainer --stage 1 --path /tmp/configuration-drift-explainer-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de los esqueletos posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Ejecuta el comando del README con tu propia entrada después de superar la etapa.

## Revisa y amplía la solución

Añade un adaptador separado para aplanar JSON y especifica si los arreglos deben ser valores atómicos.

[Go standard library](https://pkg.go.dev/std) y [Node standard library](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
