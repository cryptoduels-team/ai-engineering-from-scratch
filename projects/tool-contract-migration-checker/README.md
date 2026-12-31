# Comprobador de migración de contratos de herramientas

Encuentra las llamadas a herramientas guardadas que un cambio propuesto de esquema rompería.

Python 3.10+; diccionarios, análisis de esquemas y pruebas generativas. El núcleo usa la biblioteca estándar de Python sin dependencias externas.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez:

```bash
python3 scripts/project_test.py tool-contract-migration-checker --init learning-artifacts/tool-contract-migration-checker
python3 scripts/project_test.py tool-contract-migration-checker --stage 1 --path learning-artifacts/tool-contract-migration-checker --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de CLI:

```bash
python3 scripts/project_test.py tool-contract-migration-checker --all --path learning-artifacts/tool-contract-migration-checker --strict
cd learning-artifacts/tool-contract-migration-checker
python3 cli.py --old samples/catalog_v1.json --new samples/catalog_v2.json --calls samples/saved_calls.json --output report.json
```

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py tool-contract-migration-checker --all --solution --strict
cd projects/tool-contract-migration-checker/solution
python3 cli.py --old samples/catalog_v1.json --new samples/catalog_v2.json --calls samples/saved_calls.json --output report.json
```

## Observa el cambio

La demostración compara `catalog_v1.json` con `catalog_v2.json`. El esquema propuesto añade un `api_key` obligatorio, estrecha el enum permitido de `category`, baja el máximo de `limit` a 50 y rechaza las propiedades no declaradas. Reproducir cinco llamadas históricas revela cuatro fallos de ruptura y sintetiza cargas concretas de contraejemplo.

## Integración y límites

La línea base admite `properties`, `required`, `additionalProperties`, `type`, `enum`, `minimum`, `maximum`, `minLength`, `maxLength`, `minItems` y `maxItems` sobre un objeto plano. Las anotaciones como `title`, `description`, `default` y `examples` no cambian la validez y se ignoran. Cualquier otra palabra clave, como `$ref`, `oneOf`, `pattern` o `format`, se informa como sin resolver cuando su valor cambia entre las dos versiones. Un cambio dentro de un esquema de objeto o arreglo anidado también se informa como sin resolver. Un cambio sin resolver vuelve el informe incompatible, así que `--strict` falla en lugar de aprobar un cambio que no puede comprobar.

## Etapas

1. [Carga contratos versionados de herramientas y llamadas guardadas](stages/01-load-contracts-and-calls/docs/en.md)
2. [Clasifica los cambios de esquema admitidos](stages/02-classify-schema-changes/docs/en.md)
3. [Genera y reproduce contraejemplos de llamadas que rompen](stages/03-generate-and-replay-counterexamples/docs/en.md)
4. [Exporta fixtures de migración y una puerta de compatibilidad](stages/04-export-fixtures-and-ci-gate/docs/en.md)

## Referencias principales

[JSON Schema 2020-12](https://json-schema.org/draft/2020-12/json-schema-validation)
[Semantic Versioning 2.0.0](https://semver.org/)
