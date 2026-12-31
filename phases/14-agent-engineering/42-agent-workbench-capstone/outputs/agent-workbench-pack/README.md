# Paquete de Agent Workbench

Workbench listo para usar en cualquier repo que quiera trabajo de agente fiable.

## Qué incluye

- `AGENTS.md`: router corto hacia el resto del paquete.
- `docs/`: reglas, política de fiabilidad, protocolo de handoff y rúbrica del revisor.
- `schemas/`: JSON Schemas para estado, tablero y contrato de alcance.
- `scripts/`: inicialización, runner de feedback, puerta de verificación y generador de handoffs.
- `bin/install.sh`: instalador idempotente.

## Inicio rápido

```bash
bin/install.sh
$EDITOR task_board.json
python3 scripts/init_agent.py
```

## Versionado

El archivo `VERSION` es el contrato. Las subidas mayores requieren una migración de estado.
