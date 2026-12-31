# Un asistente con memoria y aprobaciones que sobrevive a un reinicio

Un asistente `create_agent` que guarda una conversación en `SqliteSaver`, guarda hechos sobre su usuario en `SqliteStore`, pide a una persona antes de enviar un correo y resume su hilo cuando el hilo crece. Cada paso corre en un proceso Python nuevo, así que cada reanudación es un reinicio.

## Qué usa

- `SqliteSaver` para los hilos, y `SqliteStore` para la memoria a largo plazo bajo `("users", "reader-1", "memories")`.
- `HumanInTheLoopMiddleware` con `interrupt_mode="per_call"` en `send_email`, que permite `approve` y `reject`.
- `SummarizationMiddleware` con `trigger=("messages", 10)` y `keep=("messages", 4)`.
- `context_schema`, así el id de usuario viene de tu código y nunca del modelo.
- Una clave de idempotencia en `send_email`: el `tool_call_id` de `ToolRuntime`, la clave primaria de la tabla `sent` en `outbox.sqlite`. La herramienta registra cada intento en `attempts`.

## La ejecución

`run.sh` corre siete pasos sobre una carpeta de trabajo:

1. Decirle al asistente dos hechos. Los guarda con `remember`.
2. Pedirle que envíe un correo al gerente. Llama a `recall`, luego a `send_email`, y la ejecución se detiene en la aprobación.
3. Aprobar en un proceso nuevo. El correo se envía, y el proceso se mata con SIGKILL antes de que el paso se guarde.
4. Reanudar en un proceso nuevo con `invoke(None)`.
5. Aprobar otra vez en un proceso nuevo.
6. Hacer una tercera pregunta en el mismo hilo.
7. Preguntar por las preferencias del usuario en un hilo nuevo.

El script imprime luego las filas del outbox, los recuentos de checkpoints y el almacén.

## Archivos

- `assistant.py`: el asistente. Sus argumentos son un nombre de paso, un id de hilo y `say`, `approve` o `resume`.
- `run.sh`: los siete pasos. `DURABILITY=sync ./run.sh` los ejecuta con `durability="sync"`.

## Ejecutar

```bash
./run.sh
DURABILITY=sync ./run.sh
```

`run.sh` usa `capture/.venv` y Ollama en `127.0.0.1:11434` con `qwen3:4b-instruct-2507-q4_K_M`, y `sqlite3` para el último listado. Las ejecuciones grabadas son `capture/lab/assistant/run.log` y `run-sync.log`, con una fila JSON por paso terminado en los archivos `.jsonl`. El paso que se mata no escribe fila.
