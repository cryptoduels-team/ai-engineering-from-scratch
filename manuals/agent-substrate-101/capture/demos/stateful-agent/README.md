# Actor de agente con estado

Un actor con forma de agente en un solo archivo Python. Guarda una conversación en la memoria del proceso y en SQLite sobre un directorio durable, y llama a un modelo mediante una regla de salida que inyecta la clave de API.

El modelo es un mock (`mock_llm.py`) que corre en el clúster. Responde con los mensajes que recibe y dice si la pasarela envió la clave real.

## Archivos

- `agent.py`: `POST /chat`, `POST /note`, `GET /history`.
- `mock_llm.py`: el modelo mock, en formato de chat de OpenAI.
- `cluster.yaml`: dos namespaces, el Secret, el modelo mock y un pool de un worker.
- `template.yaml`: una plantilla, creada dos veces: fidelidad de memoria y fidelidad de volúmenes.
- `egress-policy.yaml`: una regla `http` para el host del modelo, con la sustitución de cabecera.
- `provider-policy.yaml`: permite al atespace `demo-agent` leer Secrets en `demo-agent-secrets`.
- `run.sh`: `setup` despliega, `record` ejecuta una sesión por cada fidelidad.

## Ejecutar

```bash
export REGISTRY=localhost:5001
./run.sh setup
OUT=./out ./run.sh record
```

`setup` reemplaza la política de namespace del proveedor de credenciales incluido. Se detiene cuando esa política ya concede acceso a otro atespace, para no quitar ninguna concesión. En ese caso añade a mano la entrada de `provider-policy.yaml`.

## Qué mirar

- `out/session-memory.tsv` y `out/session-volumes.tsv`: cada turno, su tiempo y lo que conserva el agente.
- `note` y `scratch_file`: estado que vive solo en memoria y en `/tmp`.
- `process_age_s`: sigue creciendo con fidelidad de memoria y empieza de nuevo con fidelidad de volúmenes.
- `rehydrated_from_db`: los turnos que el agente cargó de SQLite al iniciar su proceso.

Nuestra ejecución grabada está en `capture/lab/N-demos/stateful-agent/`. El agente ahora maneja un turno de chat a la vez. La grabación envió un turno a la vez, así que es lo mismo. El agente ahora añade un turno a su memoria después de que SQLite lo guardó, y `setup` se detiene en el primer paso que falla.

## Necesita

`kubectl`, `kubectl-ate`, `docker`, `curl` y Agent Substrate v1.0.0 con el proveedor de credenciales `k8s.io` incluido.
