# Agente SQL sobre una base SQLite local

Un agente `create_agent` que responde preguntas sobre el libro de pedidos de una panadería pequeña. Lee a través de una conexión de solo lectura, y cambia datos solo mediante una herramienta que una persona aprueba primero.

## La base de datos

`sql_agent.py` construye la base en cada ejecución, en una carpeta temporal. Tiene cuatro tablas: `customers`, `products`, `orders` y `order_items`. Los nombres de la tienda y los productos son nuestros, y los pedidos provienen de `random.Random(2026)`, así que cada ejecución obtiene las mismas filas. El script imprime los primeros 16 dígitos hexadecimales de un digest SHA-256 del volcado SQL, así se pueden comparar dos ejecuciones. No se descarga nada.

## El diseño

- Las herramientas reciben la ruta de la base desde `context`, tipado por `context_schema=Shop`, a través de `ToolRuntime`. El modelo nunca ve la ruta.
- `describe_database` devuelve cada tabla con su recuento de filas, sus columnas y sus claves foráneas, en una sola llamada.
- `run_select` comprueba el SQL con `guard` y luego lo ejecuta en una conexión abierta con `mode=ro`, `PRAGMA query_only = ON` y un autorizador que solo permite lecturas. Devuelve como máximo 25 filas en JSON, y dice cuándo recortó el resultado.
- `guard` acepta una sola sentencia `SELECT` o `WITH`. Rechaza comentarios, una segunda sentencia y una palabra clave de escritura fuera de una cadena literal. `REPLACE` cuenta como escritura salvo que sea la función `replace()`. Añade `LIMIT 26` cuando la consulta no tiene al final `LIMIT n`, `LIMIT n, m` o `LIMIT n OFFSET m`.
- `request_change` corre bajo `HumanInTheLoopMiddleware` en modo `per_call`. Un revisor guionizado aprueba un `INSERT` en `products` y rechaza cualquier otro cambio.
- Antes de que el agente corra, el script envía casos fijos por `guard` y por la conexión de solo lectura, e imprime cada resultado.

## Archivos

- `sql_agent.py`: la base, las herramientas, los casos de guard, el revisor y las cinco preguntas.
- `run.sh`: ejecuta el agente una vez con cada modelo, en una carpeta temporal nueva cada vez.

## Ejecutar

```bash
./run.sh
```

`run.sh` usa `capture/.venv` (ver `capture/README.md`) y Ollama en `127.0.0.1:11434` con `qwen3:4b-instruct-2507-q4_K_M` y `qwen3:8b`. Define `MODELS` para usar otros modelos.

La ejecución grabada está en `capture/lab/sql-agent/`: `run-4b.log` y `run-8b.log`, con los casos de guard y una fila JSON por pregunta en los archivos `.jsonl`.
