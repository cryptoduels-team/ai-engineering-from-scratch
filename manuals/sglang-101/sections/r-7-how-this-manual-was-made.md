# Cómo se hizo este manual

> Esta página registra la versión, las fuentes, las máquinas, y los kits de captura detrás de cada hecho y cada número del manual.

## La versión

El manual fija SGLang 0.5.22, taggeado el 2026-10-13 en el commit `baa9befa381511cd4d56f83980951e5a45fffc6d`. Los hechos fueron verificados el 2026-10-16. SGLang lanza versiones cada unas tres semanas, y varios valores por defecto cambiaron entre 0.5.20 y 0.5.22. Una receta escrita para una versión más vieja puede estar incorrecta en esta, y las secciones dicen dónde.

## Las fuentes, ordenadas

Los hechos vienen de siete fuentes, ordenadas por autoridad. Cuando dos de ellas discrepan, gana la de rango más alto y el texto lo dice.

| Rango | Fuente | Qué toma el manual de ella | Citada como |
|---|---|---|---|
| 1 | el código de SGLang en el tag, `baa9befa` | cada valor por defecto y cada mecanismo | la lista de archivos en la línea Sources de cada sección |
| 2 | las ejecuciones capturadas [en el Mac](manuals/sglang-101/capture/out) y [en las GPUs](manuals/sglang-101/capture/gpu) | cada listado y cada número marcado como medido | el nombre del archivo de captura |
| 3 | issues y pull requests de SGLang | los incidentes y la historia de diseño de cada feature | `issue` y su número |
| 4 | papers | el diseño original de RadixAttention y los métodos que SGLang implementa | `paper` y un título |
| 5 | la documentación de SGLang en el tag | comportamiento documentado, contrastado con el código | `docs` y un encabezado |
| 6 | reportes de campo independientes | setups de GPU que no pudimos correr, como muchas GPUs en un servidor | `field`, el autor, y el mes |
| 7 | reportes del equipo de SGLang y de proveedores | afirmaciones, siempre etiquetadas como la afirmación del autor | `team` o el proveedor, y el mes |

La documentación queda deliberadamente por debajo del código. En 0.5.22 la documentación todavía lista dos backends de atención que el código eliminó. También da otros timeouts de prefetch de HiCache de los que usa el código. Cuando decimos el valor por defecto, nos referimos al valor que fija el código.

## Cuatro tipos de evidencia

Cada número de este manual lleva una de cuatro etiquetas en el texto.

**Medimos:** el número viene de nuestras ejecuciones [en el Mac](manuals/sglang-101/capture/out) o [en las GPUs](manuals/sglang-101/capture/gpu), registrados en las máquinas de las tablas de abajo. Puedes correr el kit y obtener los mismos hechos.

**El código:** el valor por defecto o el mecanismo viene del código de SGLang en el tag. La línea Sources nombra los archivos.

**Un reporte de campo:** un ingeniero o una empresa fuera del equipo de SGLang corrió SGLang y publicó el resultado. El texto los nombra, el mes, la versión cuando lo declararon, y lo que ajustaron.

**Los reportes del equipo** o **los reportes del proveedor:** el equipo de SGLang, RadixArk, o un proveedor de hardware publicó el número. Lo repetimos como su afirmación y lo contrastamos con resultados independientes donde existen.

DeepEP y la disaggregation prefill-decode a través de muchas GPUs necesitan hardware que no teníamos. Para esas secciones, el código y los reportes de campo cargan el argumento, y la etiqueta lo dice.

## El kit de captura

[El kit de captura](manuals/sglang-101/capture) inicia el servidor SGLang real en Apple silicon a través de su backend MLX. Envía peticiones, corre el benchmark oficial, y escribe lo que ve en [su carpeta de salida](manuals/sglang-101/capture/out). `python3 capture/run.py` registra todo. `python3 capture/run.py --check` registra de nuevo en un directorio temporal y compara los hechos que no deben cambiar. Esos hechos son el texto generado a temperatura 0, los conteos de tokens y de cached-token, y los conteos de peticiones. Los bytes de KV por token y los nombres de las métricas también son hechos.

Los tiempos cambian en cada ejecución, así que la comprobación no los compara.

El kit necesita SGLang 0.5.22 con su extra de MLX en Apple silicon, así que no puede correr en la CI del repositorio. Sin ese setup, `--check` imprime `skipped` con la razón y sale con 0. Cada archivo de las ejecuciones del Mac fue registrado en una sola máquina:

| Elemento | Valor |
|---|---|
| Host | una laptop con Apple silicon, macOS 26.2, build 25C56, arm64 |
| SGLang | 0.5.22, instalado desde el tag con el extra `srt_mps` |
| Frameworks | PyTorch 2.13.0, MLX 0.32.4, Python 3.12.12 |
| Modelo | `mlx-community/Qwen3-0.6B-4bit` |
| Flags del servidor | `SGLANG_USE_MLX=1`, `--disable-cuda-graph`, `--enable-cache-report`, `--enable-metrics`, `--mem-fraction-static 0.4` |
| Registrado el | 2026-10-16 |

El kit inicia cuatro servidores. Son la configuración por defecto, uno sin la caché radix, uno sin el overlap scheduler, y uno con un pool de 4,096 tokens. El servidor sin el overlap scheduler cayó en su primer lote real en 0.5.22, y el kit registra esa falla a propósito. [La sección 2.4](#s-the-overlap-scheduler) la lee.

## El kit de GPU

[El kit de GPU](manuals/sglang-101/capture/gpu) corre la misma idea en una GPU NVIDIA. [Su script de ejecución](manuals/sglang-101/capture/gpu/run.py) inicia ocho configuraciones de servidor y escribe [los logs de ejecución del GB10](manuals/sglang-101/capture/gpu/out-gb10). [El script de barrido](manuals/sglang-101/capture/gpu/sweep.py) repite cada punto de benchmark con tres seeds. Registra la frecuencia de reloj y la temperatura de GPU de cada ejecución.

[El script de resumen](manuals/sglang-101/capture/gpu/summarize.py) escribe un resumen para cada máquina. Incluye [los datos de resumen del GB10](manuals/sglang-101/capture/gpu/summary/gb10.json) y [los datos de resumen de la L4](manuals/sglang-101/capture/gpu/summary/l4.json). También incluye [los datos de resumen de la L4 con throttling](manuals/sglang-101/capture/gpu/summary/l4-throttled.json). [El script de resumen de Miles](manuals/sglang-101/capture/gpu/summarize_miles.py) escribe [los datos de resumen de Miles](manuals/sglang-101/capture/gpu/summary/miles-gb10.json). Las gráficas leen esos cuatro archivos.

Cada fila de abajo es un barrido del kit de GPU. El enlace abre su archivo de resumen, y cada sección da la fecha y las frecuencias de reloj de las ejecuciones que usa.

```lab-runs
```

Cada log de ejecución del GB10 y los datos de resumen del GB10 fueron registrados en una sola máquina:

| Elemento | Valor |
|---|---|
| Host | un NVIDIA DGX Spark, Ubuntu 24.04, aarch64 |
| GPU | NVIDIA GB10, compute capability 12.1, 121.7 GiB de memoria compartida con la CPU |
| SGLang | 0.5.22 desde PyPI, sglang-kernel 0.4.9, flashinfer 0.7.1 |
| Frameworks | PyTorch 2.14.1+cu130, CUDA 13.0, driver 580.159.03, Python 3.12.3 |
| Modelos | `Qwen/Qwen3-30B-A3B-Instruct-2507`, su checkpoint FP8, y el draft EAGLE-3 `lmsys/SGLang-EAGLE3-Qwen3-30B-A3B-Instruct-2507-SpecForge-Nex` |
| Flags del servidor | `--enable-cache-report`, `--enable-metrics`, `--mem-fraction-static 0.7` |
| Registrado el | 2026-10-16 |

El kit también tiene un profile `l4` para Qwen3-8B en una NVIDIA L4. Ese profile escribió [los logs de ejecución de la L4](manuals/sglang-101/capture/gpu/out-l4) y [los datos de resumen de la L4](manuals/sglang-101/capture/gpu/summary/l4.json). La parte 1 usa ese servidor L4 para sus listados. Nuestro primer barrido en la L4 corrió caliente y con throttling, y [la sección 5.1](#s-sglang-benchmark-serving) lo cuenta como un incidente. Luego corrimos la L4 de nuevo con un enfriamiento hasta 72°C antes de cada ejecución.

[La sección 4.3](#s-quantization), [la sección 4.4](#s-speculative-decoding) y la sección 5.1 usan esas ejecuciones. La sección 5.1 muestra que la tarjeta enfriada aun bajó su reloj bajo carga larga.

## Convenciones

`sglang serve` inicia el servidor en cada comando. El comando más viejo `python -m sglang.launch_server` todavía funciona en 0.5.22 e imprime una advertencia de deprecación. Los puertos son el `30000` por defecto. `~` representa el directorio home en la salida registrada.

Las citas nombran un lugar. `{{issue #35129}}` nombra un issue en el repositorio de SGLang. `{{field Jarvislabs 2026-05}}` nombra un reporte de campo por su autor y mes, y el texto lo enlaza. Los archivos fuente de SGLang de los que se escribió una sección se listan una vez, en la línea Sources de su final. Un listado copia líneas de un archivo de captura sin cambios, y un `…` marca un recorte que la nota explica.

Las figuras se animan en la web, donde un botón Replay corre los pasos de nuevo. La impresión y el movimiento reducido muestran el frame final.

Sources: manual.json; capture/README.md; capture/run.py; capture/gpu/run.py, capture/gpu/sweep.py, capture/gpu/summarize.py, capture/gpu/summarize_miles.py, capture/gpu/out-gb10/environment.json, capture/gpu/out-l4/environment.json; capture/out/environment.json, server-no-overlap.log.