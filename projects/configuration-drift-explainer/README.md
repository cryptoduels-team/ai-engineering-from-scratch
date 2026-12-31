# Explicador de deriva de configuración

Ayuda a un desarrollador a comparar valores predeterminados declarados, sobrescrituras de entorno y configuración JSON observada. Preserva la precedencia y las reglas de redacción, expone los valores tapados y ata cada explicación a su archivo o nombre de variable de origen. Exporta un informe de deriva que un asistente puede consumir sin recibir valores secretos.

Solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Las implementaciones en Go son ejercitadas por el calificador.

## Constrúyelo

1. [Carga capas de configuración con nombre](stages/01-load-layers/docs/en.md)
2. [Resuelve la precedencia con procedencia](stages/02-resolve-provenance/docs/en.md)
3. [Compara los valores efectivos](stages/03-compare-effective-values/docs/en.md)
4. [Exporta evidencia de CI redactada](stages/04-export-ci-evidence/docs/en.md)

```bash
python3 scripts/project_test.py configuration-drift-explainer --init /tmp/configuration-drift-explainer-work
python3 scripts/project_test.py configuration-drift-explainer --stage 1 --path /tmp/configuration-drift-explainer-work --strict
python3 scripts/project_test.py configuration-drift-explainer --all --solution --strict
```

El espacio de trabajo nuevo falla hasta que lo implementes. Las ejecuciones de la solución de referencia nunca otorgan certificados de finalización al aprendiz.

## Ejecuta tu propia configuración

```bash
cd projects/configuration-drift-explainer/solution
go run . --input fixtures/config.json --out /tmp/drift.json
python3 -c 'import json; r=json.load(open("/tmp/drift.json")); print([c["key"] for c in r["changes"] if c["kind"] != "equal"])'
go build -o /tmp/drift-explainer .
/tmp/drift-explainer --input fixtures/config.json --check
```

Esquema de entrada: `layers:[{name,values:{key:scalar}}]`, `observed:{key:scalar}` y `sensitive:[key]` opcional. Las capas posteriores tienen prioridad. Este contrato plano y explícito no fusiona objetos anidados ni expande variables de shell. Usa identificadores de origen con nombre, nunca valores secretos, en los nombres de capa.

El informe de versión 1 registra valores iguales, cambiados, faltantes e inesperados, más el historial de precedencia ordenado. La redacción automática reconoce los nombres de clave password, secret, token, api-key y credential; `sensitive` añade claves exactas adicionales. La redacción cubre los valores actuales e históricos, incluidas las claves observadas inesperadas. La clasificación ocurre antes de la redacción. Esta heurística de nombres no puede detectar secretos escondidos en un valor de nombre inocente; la clasificación explícita corresponde al llamador.

El binario compilado devuelve 2 para `--check` cuando hay deriva. Las exportaciones a archivo usan permisos solo para el propietario al crearse. Consulta [Go JSON](https://pkg.go.dev/encoding/json) para el comportamiento de codificación.

## Evidencia de finalización

```bash
python3 scripts/project_test.py configuration-drift-explainer --all --path /tmp/configuration-drift-explainer-work --strict --report /tmp/configuration-drift-explainer-result.json
```

Los informes locales son evidencia autoinformada sin firma. Las figuras editables calculan valores ilustrativos; la CLI ejecuta la implementación real.
