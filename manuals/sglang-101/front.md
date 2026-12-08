# Cómo leer este manual

> Instala SGLang, sirve tu modelo, y luego aprende qué pocos ajustes importan para tu tráfico, con los números que medimos cuando los cambiamos.

Este manual es para quien quiere un modelo abierto en su propia GPU esta semana. Empieza con un servidor que responde, y termina con una flota que puedes medir y operar.

Estos comandos crean un environment, instalan SGLang, inician un servidor, y le envían una petición:

```bash
uv venv --python 3.12
source .venv/bin/activate
uv pip install --prerelease=allow "sglang==0.5.22"
sglang serve --model-path Qwen/Qwen3-8B --host 127.0.0.1 --port 30000 \
  --enable-cache-report --enable-metrics --mem-fraction-static 0.85
curl -s http://127.0.0.1:30000/generate -H 'Content-Type: application/json' \
  -d '{"text": "The capital of France is", "sampling_params": {"max_new_tokens": 12, "temperature": 0}}'
```

[La sección 1.1](#s-install-sglang-and-serve-your-first-model) los ejecuta paso a paso, con la salida esperada y la solución para cada error común. Ejecutamos la instalación con uv y el comando del servidor en una NVIDIA L4 con SGLang 0.5.22. Los pasos de Apple silicon vienen de nuestros runs en la Mac. El comando de Docker sigue la página de instalación de SGLang. Cada número medido en este manual nombra la máquina de la que viene: una NVIDIA L4, un NVIDIA DGX Spark, o la Mac.

## Lo que puedes hacer después de este manual

- Instala SGLang, sirve un modelo, y obtén la primera respuesta desde ambas de sus APIs en unos diez minutos.
- Dimensiona el pool KV para tu GPU, y arregla un servidor que se queda sin memoria.
- Ajusta el servidor para tu tráfico: prompts compartidos, documentos largos, muchos usuarios, o FP8.
- Corre un benchmark de tu propio servidor, y obsérvalo en producción con sus métricas.
- Elige cómo escalar a muchas GPUs, y juzga un benchmark publicado antes de confiar en él.

## Para quién es este manual

Has llamado a un modelo por una API, y ahora quieres servir tú mismo un modelo abierto. Sabes qué es un token y una GPU. No has ajustado un engine de serving antes, y quieres saber qué ajustes importan antes de pagar por ellos.

`sglang serve --help` lista 535 opciones en la versión 0.5.22. La documentación de SGLang describe cada una. Este manual te dice cuáles cambiar en tu primer día, y qué defaults asumen una máquina que tú no tienes. También muestra qué hizo cada cambio en nuestras GPUs.

## Cómo se ordenan las partes

La parte 1 inicia un servidor y lo comprueba. La parte 2 sigue una petición por los procesos y el scheduler. La parte 3 es el KV cache, que decide cuántos usuarios sirve una GPU.

La parte 4 hace rápido cada forward pass, y la parte 5 mide un servidor. La parte 6 reparte un modelo sobre muchas GPUs. La parte 7 opera SGLang y cierra con reinforcement learning. La referencia guarda las tablas de consulta y [cómo se hizo este manual](#s-ref-how-this-manual-was-made):

```parts
```

Cada sección termina con una parte "Our position" que dice qué hacer, y una lista corta de acciones. Léelas primero cuando necesites una respuesta hoy. Lee el resto cuando quieras el motivo.

Siete lecciones van más a fondo sobre las ideas que este manual aplica. [La lección de internals de serving](phases/17-infrastructure-and-production/04-vllm-serving-internals) construye paged attention y continuous batching. [La lección de goodput](phases/17-infrastructure-and-production/08-inference-metrics-goodput) define las métricas. [La lección de speculative decoding](phases/17-infrastructure-and-production/05-eagle3-speculative-decoding) construye EAGLE-3, y [la lección de cuantización](phases/17-infrastructure-and-production/09-production-quantization) cubre los formatos. [La lección de selección de serving](phases/17-infrastructure-and-production/28-self-hosted-serving-selection), [la de optimización de inference](phases/10-llms-from-scratch/12-inference-optimization), y [la de prompt caching](phases/11-llm-engineering/15-prompt-caching) completan el set. Este manual se queda con SGLang.

## El color en las figuras

Cada tono mantiene un significado en todas las figuras:

```palette
```

[La figura 0.1](#fig-0-1) enseña los estilos de flecha con intercambios de nuestra captura.

```figure
id: fig-0-1
kind: sequence
title: cómo leer una figura de secuencia en este manual
claim: Cada estilo de flecha marca un tipo de intercambio, y cada etiqueta es un nombre, mensaje, o número real de nuestros runs grabados.
caption: Lee cada fila numerada desde la cola de la flecha hasta su cabeza, y la nota bajo cada etiqueta nombra el estilo. Las filas provienen de capture/out/cache-experiment.txt, server-default.log, y el run de out-of-memory en la sección 3.2.
```

Sources: manual.json; capture/gpu/out-l4/server-default.command.txt, capture/gpu/out-l4/generate.txt; capture/out/serve-help.txt, cache-experiment.txt, server-default.log; docs/docs/get-started/install.mdx at v0.5.22.