# Genera y reproduce ejemplos de llamadas que dejan de funcionar

Etapa 3 de 4. Lee la [etapa 2](../../02-classify-schema-changes/docs/en.md) antes de empezar; esta etapa convierte los cambios clasificados en casos de prueba concretos de llamadas que fallan.

## Qué cambia

Las diferencias estáticas de esquema muestran qué cambió en abstracto, pero quien desarrolla necesita contraejemplos concretos: una carga exacta que pasó el contrato antiguo y falla el nuevo. Además, ejecutar las llamadas de producción registradas por ambos validadores muestra si alguna vez se interrumpe algún uso histórico real.

El límite de esta etapa es `generate_counterexamples` y `replay_calls`.

## Resuelve un caso concreto

Cuando se introduce un nuevo campo obligatorio `session_id`:

```figure
pj-tool-contract-migration-checker-3
```

El sintetizador crea una carga mínima que omite `session_id` (cumple el contrato antiguo) y verifica que falla el nuevo contrato con un error `"missing required property: session_id"`.

## Implementa el contrato

Implementa `generate_counterexamples(old_contract, new_contract)` y `replay_calls(old_contract, new_contract, calls)` en el `main.py` de tu espacio de trabajo.

- `generate_counterexamples` intenta construir una carga mínima para cada cambio incompatible: campos obligatorios añadidos, propiedades eliminadas, enums estrechados e introducidos, tipos estrechados, límites endurecidos y esquemas cerrados. Conserva una carga solo después de comprobar que pasa el contrato antiguo y falla el nuevo. Cuando ningún candidato lo consigue, deja ese cambio sin contraejemplo en lugar de emitir uno incorrecto.
- `replay_calls` reparte las llamadas históricas guardadas en:
  - `preserved`: válidas con el contrato antiguo y con el nuevo.
  - `broken`: válidas con el contrato antiguo pero rechazadas por el nuevo.
  - `already_invalid`: rechazadas por el contrato antiguo.
  - `breaking_rate`: `len(broken) / (len(preserved) + len(broken))` (o 0.0 si está vacío).

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py tool-contract-migration-checker --stage 3 --path learning-artifacts/tool-contract-migration-checker --strict
```

## Referencias

[Pruebas basadas en propiedades y generativas](https://hypothesis.works/)
