# Sirve modelos MoE con paralelismo de expertos

> El paralelismo de expertos reparte los expertos de un modelo MoE entre GPUs, y una sola GPU aún puede servir un modelo MoE pequeño.

Sirves un modelo mixture-of-experts. Al terminar esta sección puedes decidir cuándo ayuda el paralelismo de expertos.

**Nuestro resultado:** un DGX Spark sirvió Qwen3-30B-A3B sin paralelismo de expertos, a 239 tokens por segundo para 64 usuarios.

## Sepa qué cambia con un modelo MoE

Una capa mixture-of-experts tiene muchos expertos, y cada token usa solo unos pocos. `Qwen/Qwen3-30B-A3B-Instruct-2507` tiene 30 mil millones de parámetros, y unos 3 mil millones están activos para cada token. Así que el modelo necesita memoria para todos sus pesos, pero cada token cuesta cómputo solo de una parte pequeña.

## Empieza con un dispositivo si el modelo cabe

En nuestro DGX Spark, un GB10 contuvo el modelo completo en BF16. Los pesos tomaron 56.93 GiB, y el servidor dio 239.3 tok/s con 64 usuarios. Un dispositivo no necesita comunicación entre GPUs. Si el modelo y su caché KV caben, empieza ahí.

Nuestra lectura: un lote de muchos tokens usa muchos expertos distintos, así que un paso de decode lee más pesos conforme crece el lote. En un dispositivo con ancho de banda de memoria limitado, eso hace que el tiempo por token crezca con el lote. En nuestro GB10, el tiempo por token mediano pasó de 32 ms con un usuario a 244 ms con 64 usuarios.

## Agrega paralelismo de expertos para modelos grandes

En una máquina con ocho GPUs, reparte los expertos entre todas ellas:

```bash
vllm serve <model> --data-parallel-size 8 --enable-expert-parallel
```

Para un modelo que no cabe en una máquina, como los modelos DeepSeek grandes, corre un comando en cada máquina. Este ejemplo usa dos máquinas con ocho GPUs cada una. Primero instala DeepEP y DeepGEMM en ambas máquinas, como describe la guía de paralelismo de expertos en la documentación de vLLM. No forman parte de la instalación normal, y un servidor con un backend DeepEP se detiene en el arranque sin DeepEP. La primera máquina recibe las peticiones:

```bash
vllm serve <model> --enable-expert-parallel \
  --all2all-backend deepep_low_latency \
  --data-parallel-size 16 --data-parallel-size-local 8 \
  --data-parallel-address 192.168.1.100 --data-parallel-rpc-port 13345
```

La segunda máquina corre headless, sin API server. Su rank de inicio es el conteo de ranks en las máquinas antes de ella:

```bash
vllm serve <model> --enable-expert-parallel \
  --all2all-backend deepep_low_latency \
  --data-parallel-size 16 --data-parallel-size-local 8 \
  --data-parallel-start-rank 8 \
  --data-parallel-address 192.168.1.100 --data-parallel-rpc-port 13345 \
  --headless
```

Fija la dirección a la IP de la primera máquina, y usa el mismo puerto RPC en ambas. Entre máquinas, la documentación de vLLM usa los kernels de DeepEP para el intercambio de tokens.

Con paralelismo de expertos, cada GPU contiene algunos de los expertos, y los tokens viajan hacia la GPU que contiene su experto y de vuelta. Las capas de atención corren en paralelo de datos en cada GPU. El intercambio all-to-all de tokens necesita enlaces rápidos entre las GPUs.

Dos funciones más ayudan a gran escala:

- **Balanceo de carga de expertos.** `--enable-eplb` mueve expertos ocupados para repartir la carga, porque algunos expertos reciben muchos más tokens que otros.
- **Paralelismo de expertos elástico.** Agrega o quita GPUs de un despliegue en marcha. La versión 0.32 lo trajo a Model Runner V2.

Sin medir en nuestro hardware. Tenemos una GPU en cada máquina, así que no hemos corrido paralelismo de expertos.

## Comprueba la configuración

En un despliegue multi-GPU, observa el tiempo por token a medida que crece la carga, y compáralo con el mismo modelo en menos GPUs. Si el tiempo por token sube más rápido que la salida, el intercambio entre GPUs limita el paso.

```takeaways
- Un modelo MoE necesita memoria para todos sus expertos y cómputo solo para unos pocos.
- Empieza en un dispositivo si el modelo cabe, porque un dispositivo no necesita intercambio.
- Usa paralelismo de expertos con enlaces rápidos para modelos demasiado grandes para una máquina.
```

Sources: capture/gpu/summary/gb10.json (load.vllm), capture/gpu/out-gb10/server-load-vllm.log, vLLM documentation at v0.31.0 (docs/serving/expert_parallel_deployment.md), the vLLM source at v0.31.0 (vllm/config/parallel.py), the release notes for v0.32.0.