# Simulacro de fallos

Un solo script que provoca siete fallos de las partes 2 a 7 con un modelo real e imprime, para cada uno, el síntoma, el estado, la solución, el resultado tras la solución y el tiempo.

Qwen3 4B (`qwen3:4b-instruct-2507-q4_K_M`) en un Ollama local hace de modelo, con temperature 0 y seed 42. Un relé en `127.0.0.1` delante de Ollama corta cada conexión para el caso de reintentos. Dos casos inician procesos hijos: el caso de caída mata uno con SIGKILL, y el caso de trazas apunta `LANGSMITH_ENDPOINT` a un puerto donde nada escucha. Ninguna petición sale de la máquina.

## Los siete casos

1. Las capas de reintento se apilan: `ChatOpenAI` en la ruta `/v1` de Ollama y `ModelRetryMiddleware`, a través de un relé que corta cada conexión.
2. Una caída entre un efecto secundario y su checkpoint, en `SqliteSaver`, y luego una reanudación en un proceso nuevo.
3. Una aprobación saltada en modo agrupado por un middleware que salta a `tools`.
4. Ejecuciones con herramientas y `ToolStrategy` que terminan sin respuesta estructurada.
5. Un endpoint de trazado caído.
6. Dos herramientas con el mismo nombre.
7. Un modelo que llama a una herramienta sin fin, y el límite de recursión.

## Archivos

- `drill.py`: los siete casos. `crash-child` y `trace-child` son los procesos hijos que inicia.
- `real.py`: las fábricas de modelos para `ChatOllama` y `ChatOpenAI` sobre Ollama, el relé y un ayudante de puerto libre.
- `run.sh`: tres ejecuciones.

## Ejecutar

```bash
./run.sh
```

`run.sh` usa `capture/.venv` y necesita Ollama en `127.0.0.1:11434` con el modelo descargado. Las ejecuciones grabadas son `capture/lab/failure-drill-x86/drill-run1.log` a `drill-run3.log`, con una fila JSON por caso en cada `drill-run<n>.jsonl`. Corrieron en la invitada de servidor x86, en CPU.
