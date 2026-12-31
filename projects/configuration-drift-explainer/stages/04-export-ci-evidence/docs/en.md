# Exporta las pruebas de CI sin exponer datos sensibles

> Produce un informe que un asistente puede consumir sin recibir valores secretos.

**Tipo:** Construcción
**Lenguajes:** Go
**Etapa:** 4 de 4
**Requisitos previos:** Conocimientos básicos de funciones, colecciones y JSON. Completa las etapas anteriores si las hay.
**Tiempo:** ~2 horas

## Qué vas a construir

Compón las etapas en la CLI. Emite JSON por la salida estándar y, opcionalmente, un archivo con modo 0600. El informe es la única estructura de datos exportada. `--check` termina con 2 cuando hay deriva, con 0 cuando son iguales y con 1 ante entrada inválida o fallos de E/S.

## Ejemplo resuelto

Ejecuta el comando del README y carga el informe con Python: schemaVersion es 1 y las claves cambiadas son api_token y timeout. Buscar cualquiera de los tokens del fixture en los bytes serializados no debe encontrar nada.

```figure
pj-configuration-drift-explainer-4
```

## Implementa el contrato

`Export(in Input) ([]byte,error)` serializa solo `Compare(in)`. CLI: `go run . --input PATH --out PATH [--check]`. go run envuelve los códigos de salida del proceso hijo, así que compila un binario cuando compruebes el código de salida exacto 2.

Rechaza la entrada mal formada antes de producir un artefacto parcial. Las pruebas incluyen registros reservados separados del fixture de demostración.

## Ejecuta tu implementación

```bash
python3 scripts/project_test.py configuration-drift-explainer --init /tmp/configuration-drift-explainer-work
python3 scripts/project_test.py configuration-drift-explainer --stage 4 --path /tmp/configuration-drift-explainer-work --strict
```

La inicialización copia el andamiaje acumulado sin reemplazar tu trabajo. Implementa las funciones TODO del esqueleto de la primera etapa; las notas de los esqueletos posteriores describen el comportamiento nuevo. Las pruebas importan tu espacio de trabajo. Ejecuta el comando del README con tu propia entrada después de superar la etapa.

## Revisa y amplía la solución

Integra el binario compilado en CI y entrega el JSON redactado como adjunto de un asistente. Los nombres de origen y los valores no secretos siguen visibles; selecciona las claves sensibles a conciencia.

[Go standard library](https://pkg.go.dev/std) y [Node standard library](https://nodejs.org/api/). Todos los fixtures y las implementaciones son originales.
