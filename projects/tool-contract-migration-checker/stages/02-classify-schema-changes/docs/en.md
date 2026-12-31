# Clasifica los cambios de esquema admitidos

Etapa 2 de 4. Lee la [etapa 1](../../01-load-contracts-and-calls/docs/en.md) antes de empezar; esta etapa compara dos contratos ya cargados.

## Qué cambia

Al modificar la interfaz de herramientas de un agente de IA, no todos los cambios tienen el mismo impacto. Añadir un argumento opcional permite que las aplicaciones llamadoras sigan funcionando sin cambios. En cambio, añadir un campo obligatorio, quitar un campo, endurecer los límites permitidos o estrechar las variantes de un enum rompe de inmediato a los agentes desplegados.

El límite de esta etapa es `classify_changes`.

## Resuelve un caso concreto

Considera cómo evoluciona una herramienta de búsqueda en una base de datos:

```figure
pj-tool-contract-migration-checker-2
```

Si la versión 2 introduce un `auth_token` obligatorio o restringe `max_results` de 100 a 50, todos los planes históricos del agente que se apoyaban en el contrato más amplio serán rechazados.

## Implementa el contrato

Implementa `classify_changes(old_contract, new_contract)` en el `main.py` de tu espacio de trabajo.

Clasifica cada cambio detectado en:
- `breaking`: propiedad obligatoria añadida, propiedad eliminada, tipo estrechado, enum estrechado, mínimo/máximo/minLength/maxLength endurecido, o `additionalProperties` cambiado de `True` a `False`.
- `compatible`: propiedad opcional añadida, tipo ampliado, enum ampliado, límites relajados, o `additionalProperties` habilitado.
- `unresolved`: una palabra clave fuera del subconjunto admitido, como `$ref`, `oneOf`, `pattern` o `format`, cuyo valor difiere entre las dos versiones, o un cambio en `properties`, `required`, `additionalProperties` o `items` anidado dentro de una propiedad. Las anotaciones (`title`, `description`, `default`, `examples`) se ignoran, y una palabra clave no admitida que no cambió no se informa.

Cada objeto de cambio debe incluir:
```python
{
    "type": "breaking" | "compatible" | "unresolved",
    "category": str,
    "property": str,
    "description": str
}
```

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py tool-contract-migration-checker --stage 2 --path learning-artifacts/tool-contract-migration-checker --strict
```

## Referencias

[Versionado semántico 2.0.0](https://semver.org/)
