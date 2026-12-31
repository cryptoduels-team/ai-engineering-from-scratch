# vLLM 101

vLLM 0.31.0, desde tu primer servidor hasta un despliegue que puedes dimensionar, ajustar y depurar, con una respuesta medida para cada decisión. La documentación te dice qué hace cada bandera. Este manual te dice qué banderas importan para tu GPU y tu tráfico, y qué pasó cuando las cambiamos. La edición web está en [aiengineeringfromscratch.com/manual-vllm-101.html](https://aiengineeringfromscratch.com/manual-vllm-101.html), y cada release del curso adjunta el PDF como `aiefs-manual-vllm-101.pdf`.

## Qué contiene

- 44 secciones en 8 partes, y luego ocho secciones de referencia. Las partes 1 a 7 siguen el orden de tu trabajo. Inicias un servidor, lo dimensionas, lo ajustas para tu tráfico y añades funciones de velocidad. Luego lo mides, lo repartes, lo operas y lo depuras. La parte 8 explica cómo funciona vLLM por dentro, para cuando un valor por defecto te sorprende.
- Cada página responde una pregunta y termina con una comprobación que demuestra que el cambio funcionó.
- Cada número medido nombra su máquina, su fecha, su reloj y su número de semillas. Las páginas que no pudimos medir lo dicen.
- Una lámina de portada y 26 figuras dibujadas con el kit de figuras, con gráficos trazados a partir de las ejecuciones de GPU.
- Una parte de referencia con la tabla de banderas, las métricas y un índice de los issues de GitHub que cita el manual. También tiene los pines de versión, un glosario, las fuentes y las notas de laboratorio con las tablas completas.

## Archivos

| Ruta | Contiene |
|---|---|
| `manual.json` | el manifiesto: el pin, las partes, la paleta, las fuentes, la lámina de portada |
| `front.md`, `sections/` | el texto, un archivo por sección |
| `figures/src/` | las fuentes de las figuras, convertidas en `figures/*.svg` |
| `capture/gpu/summary/` | los resúmenes de los barridos de GPU que leen las tablas y los gráficos: `l4.json`, `l4-gpu1.json`, `gb10.json` |
| `capture/gpu/out-l4/`, `capture/gpu/out-gb10/` | los registros del servidor y las comprobaciones en vivo de los que se cortan los listados |
| `capture/gpu/incidents/` | los registros de los fallos que muestran las páginas de resolución de problemas |

## El pin

| Elemento | Valor |
|---|---|
| vLLM | 0.31.0, commit `db9527a46873454610df6dbedf79a36d6bf1a7f6`, publicado el 2026-10-05 |
| PyTorch que exige la rueda CUDA | 2.13.0 |
| Verificado | 2026-10-22 |

## Los hosts de grabación

| Elemento | NVIDIA L4 | DGX Spark |
|---|---|---|
| GPU | NVIDIA L4, capacidad de cómputo 8.9, 24 GB | NVIDIA GB10, capacidad de cómputo 12.1, 128 GB de memoria unificada |
| Arquitectura de CPU | x86_64 | aarch64 |
| Driver | 615.71.09 | 580.159.03 |
| Cómo corrió vLLM | la rueda de pip en un entorno virtual | la imagen `vllm/vllm-openai:v0.31.0` |
| Modelo | `Qwen/Qwen3-8B`, su checkpoint FP8, y el borrador EAGLE3 `Tengyunw/qwen3_8b_eagle3` | `Qwen/Qwen3-30B-A3B-Instruct-2507` |

El reloj de la L4 cambió con su temperatura y con otro trabajo en el nodo, así que la apertura reparte las ejecuciones de L4 en cuatro sesiones. Compara dos números de L4 solo dentro de una misma sesión.

## Cómo leerlo

Empieza por la apertura, "Cómo leer este manual". Da cinco comandos que inician un servidor, y luego el orden de las partes y de las cuatro sesiones de L4. Lee la parte 1 una vez y por completo. Después, ve a la página que responde tu pregunta. Usa [las notas de laboratorio](https://aiengineeringfromscratch.com/manual-vllm-101.html#s-ref-lab-notes) para comprobar un número o repetir una ejecución.

## Ejecutar los barridos de nuevo

Las ejecuciones de GPU vienen de la herramienta de barrido de SGLang 101, `manuals/sglang-101/capture/gpu/sweep.py`. Tiene un perfil por máquina y una configuración de vLLM por tabla. Necesita una GPU NVIDIA, vLLM 0.31.0 y el cliente de benchmark de SGLang 0.5.22. [Las notas de laboratorio](https://aiengineeringfromscratch.com/manual-vllm-101.html#s-ref-lab-notes) dan las semillas, los ajustes del servidor, los tamaños de pool y la regla del reloj. [La página de benchmark](https://aiengineeringfromscratch.com/manual-vllm-101.html#s-benchmark-your-server-in-15-minutes) imprime el comando completo del cliente.

Este manual no tiene comprobación de captura sin conexión. Los registros y los resúmenes guardados en `capture/gpu/` son el registro, y la auditoría comprueba cada listado contra ellos.

## Compilar y comprobar

Desde la raíz del repositorio:

```bash
node manuals/_shared/figkit.js build manuals/vllm-101
node site/build-manuals.js
node scripts/audit_manuals.js --manual vllm-101
```

La auditoría debe informar `TOTAL 0`. Consulta [manuals/AUTHORING.md](../AUTHORING.md) para el contrato.
