# Carga contratos de herramientas versionados y llamadas guardadas

Etapa 1 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa construye la base para comparar esquemas.

## Qué cambia

Cuando un contrato de herramienta de IA evoluciona, debemos analizar tanto el esquema antiguo como el esquema propuesto en una representación interna normalizada, y validar las invocaciones históricas del agente registradas contra esos contratos.

El límite de esta etapa es `load_contract`, `load_calls` y `validate_call`.

## Resuelve un caso concreto

Un contrato de herramienta especifica parámetros obligatorios, tipos de propiedad y palabras clave de validación como `enum`, `minimum` y `maximum`.

```figure
pj-tool-contract-migration-checker-1
```

Una llamada válida aporta los parámetros obligatorios con el tipo declarado. Si una invocación histórica omite una propiedad obligatoria o incumple una restricción, `validate_call` detecta la discrepancia y devuelve mensajes de problema estructurados.

## Implementa el contrato

Implementa `load_contract`, `load_calls` y `validate_call` en el `main.py` de tu espacio de trabajo.

- `load_contract(raw)` verifica que `raw` sea un diccionario con `type: "object"` y devuelve un diccionario normalizado.
- `load_calls(raw)` recibe una lista de objetos, cada uno con un diccionario `arguments`.
- `validate_call(contract, args)` evalúa la llamada contra las propiedades declaradas y comprueba los campos obligatorios, los tipos de propiedad, los límites y la pertenencia al enum.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez:

```bash
python3 scripts/project_test.py tool-contract-migration-checker --init learning-artifacts/tool-contract-migration-checker
python3 scripts/project_test.py tool-contract-migration-checker --stage 1 --path learning-artifacts/tool-contract-migration-checker --strict
```

## Referencias

[Validación de JSON Schema 2020-12](https://json-schema.org/draft/2020-12/json-schema-validation)
