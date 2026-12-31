# SGLang 101

SGLang 0.5.22, desde una petición en una laptop hasta una flota de GPU, con el criterio que la lista de banderas deja fuera. La documentación te dice qué hace cada una de las 535 opciones de `sglang serve`. Este manual te dice cuáles importan, por qué existe cada función, qué valores por defecto suponen una máquina que no tienes y qué medimos cuando los cambiamos. La edición web está en [aiengineeringfromscratch.com/manual-sglang-101.html](https://aiengineeringfromscratch.com/manual-sglang-101.html), y cada release del curso adjunta el PDF como `aiefs-manual-sglang-101.pdf`.

## Qué contiene

- 29 secciones en 7 partes, y luego siete secciones de referencia. La parte 1 instala SGLang, comprueba el servidor y sigue una petición a través de él. La parte 2 sigue una petición a través de los tres procesos y del planificador. La parte 3 es la caché KV. La parte 4 hace rápida cada pasada hacia adelante, y la parte 5 mide un servidor. La parte 6 reparte un modelo entre muchas GPU, y la parte 7 opera SGLang y cierra con SGLang como motor de rollout de Miles.
- Cada sección cuenta una historia: el costo, la solución obvia y por qué falla, qué hace SGLang, qué medir, nuestra postura sobre el valor por defecto, y un incidente real con su enlace.
- Cada número lleva una de cuatro etiquetas: lo medimos, el código, un informe de campo de ingenieros fuera del equipo de SGLang, o una afirmación del equipo o de un proveedor.
- Una lámina de portada, 63 figuras dibujadas con el kit de figuras a partir de las capturas y del código, y gráficos trazados a partir de las ejecuciones de GPU.
- Un kit de captura en `capture/` que inicia el servidor real en Apple silicon mediante MLX, envía peticiones, corre el benchmark oficial y escribe lo que ve en `capture/out/`.
- Un kit de GPU en `capture/gpu/` que corre ocho configuraciones de servidor y barridos de benchmark con tres semillas en una GPU NVIDIA, con el reloj y la temperatura de la GPU de cada ejecución.

## Archivos

| Ruta | Contiene |
|---|---|
| `manual.json` | el manifiesto: el pin, las partes, la paleta, las fuentes, la lámina de portada |
| `front.md`, `sections/` | el texto, un archivo por sección |
| `figures/src/` | las fuentes de las figuras, convertidas en `figures/*.svg` |
| `capture/` | el kit y su salida grabada en `capture/out/` |
| `capture/gpu/` | el kit de GPU, su salida en `capture/gpu/out-gb10/` y los datos de los gráficos en `capture/gpu/summary/` |

## El pin

| Elemento | Valor |
|---|---|
| SGLang | 0.5.22, tag `v0.5.22`, commit `baa9befa381511cd4d56f83980951e5a45fffc6d`, etiquetado el 2026-10-13 |
| Miles | v0.1.2, commit `a22fd824`, solo para la sección 7.2 |
| Verificado | 2026-10-16 |

## El host de grabación

| Elemento | Versión |
|---|---|
| Host | macOS 26.2 en Apple silicon, arm64 |
| SGLang | 0.5.22 del tag con el extra `srt_mps` |
| Marcos | PyTorch 2.13.0, MLX 0.32.4, Python 3.12.12 |
| Modelo | `mlx-community/Qwen3-0.6B-4bit` |

Las ejecuciones de GPU se grabaron en un NVIDIA DGX Spark con una GB10 (capacidad de cómputo 12.1, aarch64), SGLang 0.5.22 de PyPI, PyTorch 2.14.1+cu130 y CUDA 13.0, con `Qwen/Qwen3-30B-A3B-Instruct-2507` y su checkpoint FP8. `capture/README.md` describe cómo ejecutar el kit de GPU.

## Ejecutar el kit

```bash
cd manuals/sglang-101
python3 capture/run.py --check
```

Ejecútalo con el Python del entorno de SGLang. La comprobación inicia de nuevo los mismos cuatro servidores, graba en un directorio temporal y compara los hechos que no deben cambiar: el texto a temperature 0, los recuentos de tokens y de tokens en caché, los recuentos de peticiones, los bytes de KV por token, los nombres de las métricas y la lista de opciones. Sin SGLang 0.5.22 y MLX en Apple silicon, la comprobación imprime `skipped` con el motivo y sale con 0. Una ejecución completa tarda de 20 a 25 minutos, y `capture/README.md` enumera cada archivo que escribe.

## Compilar y comprobar

Desde la raíz del repositorio:

```bash
node manuals/_shared/figkit.js build manuals/sglang-101
node site/build-manuals.js
node scripts/audit_manuals.js --manual sglang-101
```

En un host con el kit instalado, la auditoría ejecuta la comprobación de captura, que tarda unos 25 minutos. Pasa `--skip-capture` para omitirla. La auditoría debe informar `TOTAL 0`. Consulta [manuals/AUTHORING.md](../AUTHORING.md) para el contrato.
