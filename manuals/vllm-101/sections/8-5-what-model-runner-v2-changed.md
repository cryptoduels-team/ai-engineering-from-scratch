# Qué cambió Model Runner V2

> Esta página explica el nuevo model runner y por qué async scheduling lo necesita.

En 0.31.0, vLLM tiene dos model runners, y el que obtienes depende de tus flags. Al terminar esta sección puedes decir qué runner usa tu servidor, y por qué un método de especulación puede cambiarlo.

## Qué hace un model runner

El model runner vive en cada worker de GPU. Toma el lote que eligió el scheduler, construye los tensores de entrada, corre el forward pass, y muestrea los siguientes tokens. También carga los pesos, corre el perfil de arranque, y captura los CUDA graphs.

El primer runner del V1 engine creció a más de 7,500 líneas. Las notas de diseño del equipo de vLLM dicen que la primera versión tenía errores de diseño y deuda técnica. El equipo luego construyó Model Runner V2 desde primeros principios. El nuevo runner tiene alrededor de un tercio de ese tamaño.

## Dos ideas

**Una tabla fija de filas de petición.** Model Runner V2 mantiene un lote persistente con una fila por cada slot de `--max-num-seqs`, 256 en nuestras GPUs. Cada petición posee una fila durante toda su vida. Una petición interrumpida (preempted) abandona su fila, igual que una terminada. El runner actualiza solo lo que cambió en cada paso, en lugar de construir el lote de nuevo.

**Sin esperas para la CPU.** El runner mantiene su trabajo en un solo stream de CUDA y evita puntos donde la CPU debe esperar a la GPU. Eso le permite al scheduler planear el siguiente paso mientras la GPU aún corre el actual. El nombre de esto es async scheduling, y viene encendido por defecto para la mayoría de los modelos de generate.

## Cuándo obtienes el runner anterior

Model Runner V2 es el valor por defecto en CUDA cuando Triton está instalado. vLLM 0.31.0 usa el runner anterior en estos casos, entre otros:

- Los métodos n-gram, suffix, Medusa, o MLP speculator.
- El modo `all` de la caché Mamba, que la versión 0.32 eliminó.
- El modo torch.compile de serie, y algunas funciones de paralelismo como sequence parallelism con paralelismo de tensores.

`VLLM_USE_V2_MODEL_RUNNER=0` o `=1` fija la elección.

Esto importa más para la especulación. EAGLE3 conserva el runner nuevo y async scheduling. La especulación n-gram te mueve al runner anterior y apaga async scheduling. Una comparación de los dos métodos es entonces también una comparación de dos runners.

## Hacia dónde va

La roadmap de vLLM para el cuarto trimestre de 2026 lista la eliminación completa del runner anterior. Cada release desde 0.30 movió más funciones al nuevo. Si un flag te pone en el runner anterior, comprueba el siguiente release antes de construir sobre esa combinación.

```takeaways
- Model Runner V2 mantiene una fila fija por cada petición y evita esperas de la CPU.
- Es el valor por defecto en CUDA, y algunos métodos de especulación te devuelven al runner anterior.
- Fija el runner con VLLM_USE_V2_MODEL_RUNNER cuando compares dos métodos.
```

Sources: the vLLM source at v0.31.0 (vllm/config/vllm.py, vllm/v1/worker/gpu_model_runner.py, vllm/v1/worker/gpu/model_runner.py, vllm/envs.py), vLLM documentation at v0.31.0 (docs/design/model_runner_v2.md), the vLLM roadmap for Q4 2026 (issue 61024), the release notes for v0.30.0 and v0.32.0.