# Cómo leer este manual

> Este manual te ayuda a servir, dimensionar, ajustar, y depurar modelos abiertos con vLLM, y da una respuesta medida para cada decisión.

La documentación de vLLM te dice qué hace cada flag. Este manual te dice qué flags importan para tu GPU y tu tráfico, y qué pasó cuando los cambiamos.

## Empieza aquí

Estos comandos te dan un servidor:

```bash
uv venv --python 3.12 --seed
source .venv/bin/activate
uv pip install vllm==0.31.0 --torch-backend=auto
vllm serve Qwen/Qwen3-0.6B --reasoning-parser qwen3 2>&1 | tee server.log
curl http://localhost:8000/v1/models
```

Ejecuta el comando `curl` en una segunda terminal. [La parte 1](#s-install-vllm-and-serve-your-first-model) recorre cada comando y la salida que deberías ver.

## Lo que puedes hacer después de este manual

- Instala vLLM, sirve un modelo, y lee las líneas de arranque que deciden la mayoría de las respuestas.
- Predice cuántos usuarios caben en tu GPU, y arregla un fallo de memoria agotada al arranque.
- Elige el uno o dos flags que importan para tu tráfico, y deja el resto en el default.
- Decide desde una medición cuándo vale la pena speculative decoding, FP8, o un nivel de compilación.
- Depura un servidor lento o roto desde el síntoma que ves.

## Para quién es este manual

Has llamado a un modelo por una API, y ahora quieres servir tú mismo un modelo abierto. Sabes qué es un token y una GPU. No has leído el código de un engine de serving, y no lo necesitas.

## Cómo se ordenan las partes

Las partes 1 a 7 siguen el orden de tu trabajo. Inicias un servidor, lo dimensionas, lo ajustas para tu tráfico, agregas features de velocidad, lo mides, lo escalas, y lo operas. Cada página responde una pregunta y termina con una comprobación que prueba que el cambio funcionó.

La parte 8 explica cómo funciona vLLM por dentro. Léela cuando un default te sorprenda. Las páginas de referencia guardan la tabla de flags, las métricas, el índice de incidentes, y las notas del lab.

```parts
```

## Con qué probamos

Probamos en vLLM 0.31.0 con una NVIDIA L4 y un DGX Spark. La L4 sirvió Qwen3-8B, y el DGX Spark sirvió Qwen3-30B-A3B. Cada número medido en este manual nombra su máquina. [Las notas del lab](#s-ref-lab-notes) dan las seeds, los clocks, y las tablas completas.

### Cuatro sesiones de L4 {#l4-sessions}

La L4 no corría a una sola velocidad. Su SM clock cambiaba con su temperatura y con otro trabajo en el nodo. Así que la misma carga de Qwen3-8B dio tiempos diferentes en diferentes sesiones. Cada tabla de L4 en este manual nombra su sesión. Compara dos números solo dentro de una sesión.

| Sesión | Fechas | SM clock mediano | 1 usuario, TPOT mediano | 32 usuarios, output tok/s |
|---|---|---|---|---|
| clock completo, enfriada antes de cada run | 2026-10-17 a 2026-10-21 | 1,000 a 1,560 MHz | 60.4 ms | 273.9 a 275.1 |
| throttled | 2026-10-22 | 210 MHz en 1 usuario, 450 MHz en 32 usuarios | 104.1 ms | 186.7 |
| locked at 900 MHz | 2026-10-22 | 881 a 900 MHz, 210 MHz para la baseline de 1 usuario | 99.0 ms | 208.8 |
| GPU compartida, pool de 2,928 tokens | 2026-10-22 | 368 a 450 MHz | 241.7 ms | no se corrió |

Una GPU throttled corre por debajo de su clock completo porque está demasiado caliente o porque comparte poder con otro trabajo. Un lock con `nvidia-smi -lgc` fija el clock más alto. No puede evitar que una GPU caliente se ralentice por debajo del lock.

Sources: vLLM documentation at v0.31.0 (docs/getting_started/quickstart.md, docs/features/reasoning_outputs.md), capture/gpu/summary/l4.json, capture/gpu/summary/l4-gpu1.json, capture/gpu/summary/gb10.json.