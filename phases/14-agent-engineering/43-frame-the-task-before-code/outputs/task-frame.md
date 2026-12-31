# Marco de tarea: evitar direcciones de correo duplicadas durante el registro

Estado: READY

## Hechos del repositorio
- Las escrituras de cuentas usan AccountStore (`app/accounts.py:18`)
- Los errores de duplicado usan el estado 409 (`tests/test_accounts.py:44`)

## Rutas permitidas
- `app/accounts.py`
- `tests/test_accounts.py`

## Rutas prohibidas
- `migrations/**`
- `deploy/**`

## Evidencia de aceptación
- `python3 -m unittest tests.test_accounts`

## Incógnitas
- Si la comparación de correos distingue mayúsculas de minúsculas
