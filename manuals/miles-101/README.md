# Miles 101

Aprendizaje por refuerzo sobre modelos de lenguaje con Miles, desde una ejecución de GRPO en una GPU hasta una ejecución en la que puedes confiar. El manual primero pone una ejecución en marcha, y luego muestra cómo dimensionarla, comprobar que es correcta y encontrar la causa cuando falla. La edición web está en [aiengineeringfromscratch.com/manual-miles-101.html](https://aiengineeringfromscratch.com/manual-miles-101.html), y cada release del curso adjunta el PDF como `aiefs-manual-miles-101.pdf`.

## Qué contiene

- 34 secciones en 8 partes, y luego cinco secciones de referencia. La parte 1 ejecuta GRPO en una GPU, añade un watchdog y lee los primeros diez pasos. La parte 2 dimensiona la ejecución, la parte 3 da recetas y la parte 4 cubre velocidad y estabilidad. La parte 5 comprueba una ejecución, la parte 6 la reparte, la parte 7 la depura y la parte 8 explica cómo funciona Miles por dentro.
- Cada línea medida proviene de ejecuciones grabadas en un DGX Spark, y cada página dice hasta dónde llega el resultado. Las páginas que una GPU no puede mostrar dicen lo que solo pudimos leer en el código.
- Una lámina de portada y 18 figuras dibujadas con el kit de figuras a partir de las ejecuciones y del código.
- Un kit de captura en `capture/` que comprueba las salidas guardadas sin GPU.
- Un kit de GPU en `capture/gpu/` que inicia las ejecuciones en el DGX Spark.

## Archivos

| Ruta | Contiene |
|---|---|
| `manual.json` | el manifiesto: el pin, las partes, la paleta, las fuentes, la lámina de portada |
| `front.md`, `sections/` | el texto, un archivo por sección |
| `figures/src/` | las fuentes de las figuras, convertidas en `figures/*.svg` |
| `capture/run.py` | el kit de captura: `--check` compara las salidas guardadas, y una ejecución normal reconstruye el resumen a partir de los registros crudos |
| `capture/gpu/` | el kit de GPU: `miles_grpo.py` inicia una ejecución, `watchdog.sh` detiene una ejecución cuyo motor murió, `heat-guard.sh` pausa el contenedor cuando la GPU está demasiado caliente, `summarize_miles.py` escribe el resumen |
| `capture/gpu/out-gb10/`, `capture/gpu/out-l4/` | los registros y las comprobaciones de los que se cortan los listados |
| `capture/gpu/summary/miles-gb10-lab.json` | los datos por paso y las medianas que leen las tablas y los gráficos |

## El pin

| Elemento | Valor |
|---|---|
| Imagen | `radixark/miles@sha256:c64fa344e3a86715f03c0a1b6a422c474e0035355591a2f6da87bf52a74c52da`, arm64 |
| Miles en la imagen | main `08752a1283`, 2026-10-15 |
| SGLang en la imagen | `0.5.22.dev46+g7b6993a` |
| Verificado | 2026-10-22 |

## El host de grabación

| Elemento | Valor |
|---|---|
| Máquina | NVIDIA DGX Spark, una GPU GB10, 128 GB de memoria que comparten la CPU y la GPU |
| Modelo | `Qwen/Qwen3-0.6B`, salvo que el nombre de la ejecución indique otro tamaño |
| Datos | prompts de GSM8K con una recompensa matemática binaria |
| Entrenador | FSDP en una GPU, junto al motor de SGLang |

La GB10 se calentó bajo horas de carga, así que un guardia de calor pausó el contenedor a 84 C. Los tiempos provienen de pasos limpios que ninguna pausa tocó, o de ejecuciones hechas antes del guardia. Dos comprobaciones de logprob corrieron en una NVIDIA L4 con SGLang 0.5.22 fuera de la imagen de Miles, y sus archivos lo dicen.

## Cómo leerlo

Empieza por la apertura, "Cómo leer este manual". Da los cinco comandos de una primera ejecución y los cinco resultados que cambian lo que haces. También define tres términos: guardia de calor, pausa y paso limpio. Ejecuta la sección 1.1 con el watchdog de la sección 1.2 en una segunda terminal, porque una ejecución cuyo motor muere no se detiene por sí misma. Usa [las notas de laboratorio](https://aiengineeringfromscratch.com/manual-miles-101.html#s-ref-lab-notes) para comprobar un número o repetir una ejecución.

## Ejecutar el kit

```bash
cd manuals/miles-101
python3 capture/run.py --check
```

La comprobación no necesita GPU ni red. Reproduce la regla del watchdog sobre los tiempos de error guardados de la ejecución de 16 respuestas. Marca las pausas a partir del registro de pausas y calcula cada mediana a partir de los pasos guardados. Luego comprueba que cada valor citado sigue en su archivo. Los registros crudos de las ejecuciones quedan en el DGX Spark. Sin ellos, la comprobación imprime `skipped` para el resumen nuevo y compara solo las salidas guardadas. Define `MILES_LAB_RUNS` a una carpeta de ejecuciones que contenga `status.txt` para construir también el resumen de nuevo y compararlo. `python3 capture/run.py` con esa carpeta reemplaza el resumen guardado y el registro de pausas.

## Compilar y comprobar

Desde la raíz del repositorio:

```bash
node manuals/_shared/figkit.js build manuals/miles-101
node site/build-manuals.js
node scripts/audit_manuals.js --manual miles-101
```

La auditoría ejecuta la comprobación de captura. Debe informar `TOTAL 0`. Consulta [manuals/AUTHORING.md](../AUTHORING.md) para el contrato.
