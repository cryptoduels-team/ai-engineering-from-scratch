# Exporta casos de prueba y un control de compatibilidad para la migración

Etapa 4 de 4. Lee la [etapa 3](../../03-generate-and-replay-counterexamples/docs/en.md) antes de empezar; esta etapa integra la comprobación de contratos en una puerta de CI reutilizable.

## Qué cambia

En los despliegues modernos de agentes de IA, los cambios de esquema deben validarse automáticamente en la integración continua. Esta etapa construye un generador de informes completo, exporta casos de prueba de regresión reproducibles y expone una puerta de CLI que hace fallar las compilaciones de CI siempre que se detecten cambios de esquema incompatibles o fallos en las llamadas reproducidas.

El límite de esta etapa es `build_report`, `export_fixtures` y el punto de entrada `cli.py`.

## Resuelve un caso concreto

Una solicitud de extracción de CI propone endurecer los argumentos de la herramienta:

```figure
pj-tool-contract-migration-checker-4
```

Ejecutar `cli.py --old schema_v1.json --new schema_v2.json --strict` termina con estado `1` y bloquea la fusión hasta que quien desarrolla relaja el contrato para restablecer la compatibilidad hacia atrás.

## Implementa el contrato

Implementa `build_report` y `export_fixtures` en el `main.py` de tu espacio de trabajo.

- `build_report(old_contract, new_contract, changes, counterexamples, replay_result)` produce un resumen estructurado con la versión del esquema, el nombre de la herramienta, el estado de compatibilidad y los recuentos.
- `export_fixtures(output_path, counterexamples, broken_calls)` escribe un archivo JSON limpio con los contraejemplos y las llamadas rotas para pruebas de regresión.
- El controlador `cli.py` suministrado conecta tus funciones acumulativas con las opciones de línea de comandos.

## Verifica y examina el resultado

```bash
python3 scripts/project_test.py tool-contract-migration-checker --all --path learning-artifacts/tool-contract-migration-checker --strict
cd learning-artifacts/tool-contract-migration-checker
python3 cli.py --old samples/catalog_v1.json --new samples/catalog_v2.json --calls samples/saved_calls.json --output report.json
```

## Referencias

[Integración continua y evolución de esquemas](https://martinfowler.com/articles/evodb.html)
