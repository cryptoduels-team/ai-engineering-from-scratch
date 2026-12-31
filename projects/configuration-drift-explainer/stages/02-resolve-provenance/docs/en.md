# Determina qué configuración prevalece y de dónde procede

> Conserva cada ajuste ensombrecido mientras eliges el último valor declarado.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 2 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Implementa `Resolve` sobre capas ya validadas. Una capa posterior sustituye a una anterior. Conserva todos los nombres de origen y sus valores en orden para cada clave. La resolución es una operación interna y puede contener secretos; solo el informe es seguro de exportar.

## Ejemplo resuelto

timeout tiene el historial [(defaults.json,30),(env:TIMEOUT,5)] y valor efectivo 5. Un valor region no relacionado permanece local. Un null explícito sustituye un valor anterior en lugar de borrar la clave.

```figure
pj-configuration-drift-explainer-2
```

## Implementa el contrato

`Resolve(layers []Layer) map[string]Effective`, con `Effective{Value any, History []Source}` y `Source{Layer string, Value any}`. Unas capas vacías producen un mapa vacío.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py configuration-drift-explainer --init /tmp/configuration-drift-explainer-work
python3 scripts/project_test.py configuration-drift-explainer --stage 2 --path /tmp/configuration-drift-explainer-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de los esqueletos posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Ejecuta el comando del README con tu propia entrada después de superar la etapa.

## Revisa y amplía la solución

Compara el null explícito, la clave ausente y la cadena vacía. Representan tres configuraciones efectivas distintas.

[Go standard library](https://pkg.go.dev/std) y [Node standard library](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
