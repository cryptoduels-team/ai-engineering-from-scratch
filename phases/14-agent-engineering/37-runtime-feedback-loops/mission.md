# Misión - Bucles de retroalimentación en tiempo de ejecución

## Objetivo
Construye `run_with_feedback`, que envuelve `subprocess.run`, captura la salida estándar, la salida de error, el código de salida y la duración, trunca la salida de forma determinista y añade un registro JSONL que leen tanto el siguiente turno como la compuerta de verificación.

## Entradas
- Tres comandos de demostración para ejercitar el ejecutor: uno que acierta, uno que falla y uno lento
- Presupuesto de tokens: encabezado y cola deterministas con un marcador `...truncated N lines...`

## Entregables
- `run_with_feedback(command, agent_note)` que escribe en `feedback_record.jsonl`
- Un cargador que transmite el JSONL a una lista de Python
- Una impresora que muestra el último registro de cada comando

## Criterios de aceptación
- `python3 code/main.py` termina con código cero
- `feedback_record.jsonl` acumula un registro por comando a lo largo de las reejecuciones
- Un comando con `exit_code: null` no puede marcarse como exitoso por el bucle

## Fuera de alcance
- Pipelines de telemetría (OTel, Langfuse). La retroalimentación es para el siguiente turno; la telemetría es para quien opera.
- Pasadas de redacción y política de rotación. Los ejercicios de la lección cubren eso.

## Referencias
- `docs/en.md` - lección completa
- `code/main.py` - implementación de referencia
- `outputs/skill-feedback-runner.md` - skill extraída
