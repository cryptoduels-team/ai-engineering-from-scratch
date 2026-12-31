# Guardado y reanudación de checkpoints

> Las interrupciones del entrenamiento matan las ejecuciones; los checkpoints permiten continuarlas. Guarda modelo, optimizador, scheduler, historial de pérdida, contador de pasos y estado RNG de forma atómica, para que un kill en cualquier momento deje un archivo válido en disco.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones 42 a 45 de la Fase 19
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Capturar el estado de entrenamiento completo en un único payload que pueda recargarse en un proceso nuevo.
- Implementar el guardado atómico con escritura a un archivo temporal seguida de renombrado, de modo que un fallo nunca deje un archivo escrito a medias.
- Restaurar el estado RNG de Python, NumPy y PyTorch para que la pérdida tras la reanudación coincida con la línea base sin interrupciones.
- Construir un layout de checkpoints en shards para modelos que ya no caben en un solo archivo, con shards verificados por hash y un índice JSON.

## El problema

Lanzas un trabajo de entrenamiento de 18 horas. El scheduler limita cada asignación a 4 horas, así que la ejecución ya es una cadena de trabajos reanudados. Entonces el clúster se reinicia en la hora 11 de la ejecución porque alguien por encima de tu grado salarial aprobó una actualización del kernel. Sin checkpoints empiezas de cero. Sin reanudación también pierdes el estado del optimizador que tardó las primeras 11 horas en construirse, así que aunque los pesos del modelo sobrevivieran, los momentos de AdamW se han perdido y el siguiente paso se va en una dirección que la trayectoria de entrenamiento ya había dejado atrás.

El artefacto correcto es un único archivo que contenga todo lo necesario para continuar: parámetros del modelo, estado del optimizador, estado del scheduler, el historial de pérdida para las gráficas, los contadores de paso, de época y de lote dentro de la época, y el estado RNG de cada fuente de aleatoriedad. Sin el estado RNG, la curva de pérdida reanudada es una curva distinta. Mismo modelo, mismos datos, otro shuffle, otra máscara de dropout, otro número en el panel.

El guardado atómico es la otra mitad del contrato. Escribir directamente en el nombre final significa que un fallo a mitad de escritura deja un archivo corrupto; la reanudación lee basura. Escribir en un archivo temporal en el mismo directorio y luego renombrarlo significa que un fallo a mitad de escritura deja intacto el archivo bueno anterior. El renombrado es atómico en los sistemas de archivos POSIX.

## El concepto

```mermaid
flowchart TD
  ckpt[carga del checkpoint] --> m[state_dict del modelo]
  ckpt --> o[state_dict del optimizador]
  ckpt --> s[state_dict del planificador]
  ckpt --> tr[estado de entrenamiento: step, epoch, batch_in_epoch, losses]
  ckpt --> rng[estado rng: python, numpy, torch_cpu, torch_cuda]
  ckpt --> meta[wall_saved_at, schema]
  ckpt --> write[escritura atómica: archivo temporal y luego os.replace]
```

### Los cinco bloques de estado

| Bloque | Por qué importa |
|--------|----------------|
| Modelo | Pesos y buffers; qué es el modelo. |
| Optimizador | Momentum y momentos adaptativos; sin ellos el siguiente paso es un problema de optimización distinto. |
| Scheduler | Dónde está la tasa de aprendizaje en su curva; para los schedules de coseno en particular esto importa especialmente. |
| Contadores de entrenamiento | Paso, época, lote dentro de la época, además del historial de pérdida que dibuja el panel. |
| Estado RNG | Determinismo para el dropout, el shuffle de datos y cualquier muestreo dentro del modelo. |

### Guardado atómico

```mermaid
flowchart LR
  payload[carga] --> tmpf[escribir a .ckpt.pt.XXXX.tmp]
  tmpf --> rename[os.replace a ckpt.pt]
  rename --> done[ckpt.pt es válido]
  crash1[fallo antes del renombrado] --> orig[ckpt.pt sin cambios]
  crash2[fallo después del renombrado] --> done
```

Dos reglas. Primera: el archivo temporal vive en el mismo directorio que el destino, de modo que el renombrado se queda dentro del mismo sistema de archivos; los renombrados entre dispositivos no son atómicos. Segunda: el nombre temporal es único por intento, para que dos escritores no se pisen.

### Checkpoints en shards

Cuando el modelo se hace grande, el payload de archivo único se vuelve demasiado pesado para cargarlo rápido, demasiado grande para inspeccionarlo y demasiado doloroso cuando un recurso compartido de red falla a mitad de lectura. La solución es dividir el estado de los parámetros en shards y escribir un índice pequeño que los vincule.

```mermaid
flowchart LR
  state[state_dict] --> split[dividir claves round robin en N fragmentos]
  split --> s0[model.shard-000.pt]
  split --> s1[model.shard-001.pt]
  split --> sN[model.shard-NNN.pt]
  s0 --> idx[index.json]
  s1 --> idx
  sN --> idx
  meta[meta.pt: optimizer + scheduler + train_state + rng] --> idx
```

El índice registra el número de shards, el sha256 de cada shard y el sha256 del archivo meta. El loader falla de forma evidente cuando algún hash no coincide. Los shards pueden quedar en discos físicos distintos; el meta es pequeño y se lee primero.

### La reanudación continúa a mitad de época

Una reanudación que salta al inicio de la siguiente época desperdicia desde minutos hasta un día. La solución es `(epoch, batch_in_epoch)` más el estado RNG. Tras la carga, el bucle de entrenamiento adelanta el generador de números aleatorios más allá de los lotes ya consumidos en la época actual y continúa desde `batch_in_epoch`. El código de la lección hace exactamente esto; la aserción es que la trayectoria de pérdida tras la reanudación coincide con la línea base sin interrupción con una tolerancia de 1e-4.

```figure
cc-atomic-checkpoint
```

## Constrúyelo

`code/main.py` proporciona cuatro primitivas y un driver de demostración.

### Paso 1: capturar y restaurar el estado RNG

`capture_rng_state` devuelve un dict con `random.getstate` de Python, `np.random.get_state` de NumPy y los bytes RNG de PyTorch para CPU y CUDA. Cada pieza se guarda como números, tuplas y listas de Python sencillos (el array de la clave de NumPy pasa por `tolist()`), de modo que el loader del Paso 3 pueda leerlo de vuelta sin hacer unpickle de objetos arbitrarios. `restore_rng_state` lo revierte. El tensor de CPU es un buffer de bytes uint8 que el RNG de PyTorch sabe cómo consumir.

### Paso 2: guardado atómico

`atomic_save` escribe el payload en un archivo temporal del directorio de destino y luego `os.replace` lo coloca bajo el nombre final. `atomic_write_json` hace lo mismo para el índice de shards.

### Paso 3: ida y vuelta completa del checkpoint

`save_checkpoint` empaqueta el modelo, el optimizador, el scheduler, el estado de entrenamiento y el RNG en un solo dict. `load_checkpoint` lo revierte y devuelve un `TrainState`. El campo schema es el gancho para las actualizaciones: los cambios futuros de formato incrementan la cadena de versión y el loader se ramifica según ella.

`load_checkpoint` llama a `torch.load(..., weights_only=True)`. Un archivo `.pt` es un pickle, y hacer unpickle de un archivo no confiable con `weights_only=False` ejecuta el código que ese archivo indique. El loader de solo pesos acepta tensores y contenedores primitivos y rechaza todo lo demás; por eso el Paso 1 guarda el estado RNG en listas simples. Las comprobaciones de integridad lanzan `ValueError` en lugar de usar `assert`, porque `python -O` elimina los asserts. Usa torch 2.6 o más reciente: antes de esa versión, `weights_only=True` tenía un bypass conocido (CVE-2025-32434), así que la garantía en la que se apoya esta lección solo se sostiene a partir de 2.6.

### Paso 4: variante en shards

`save_sharded_checkpoint` reparte las claves de los parámetros en round-robin entre N shards, escribe cada shard con su propio guardado atómico, escribe un archivo meta con el optimizador, el scheduler y el estado de entrenamiento, y escribe el índice JSON con los sha256 de los shards. `load_sharded_checkpoint` verifica cada shard antes de fusionarlos y rechaza cualquier ruta de shard que resuelva fuera del directorio del checkpoint.

### Paso 5: demostración de reanudación

`run_resume_demo` entrena un modelo pequeño durante `total_steps`, guarda un checkpoint en `interrupt_at` y luego continúa. Un segundo proceso restaura el checkpoint y ejecuta los pasos restantes. La función devuelve la diferencia absoluta máxima entre las dos trayectorias de pérdida tras el punto de interrupción. Con el RNG restaurado, la diferencia es cero o ruido de punto flotante.

Ejecútalo:

```bash
python3 code/main.py
```

Las demos de archivo único y en shards incluyen ambas un assert de diferencia máxima menor que 1e-4. El resumen queda en `outputs/resume-demo.json`.

## Utilízalo

Los stacks de entrenamiento en producción incluyen el checkpointing como parte del trainer. La forma es la misma: modelo + optimizador + scheduler + contadores + RNG, escritos de forma atómica y nombrados por paso, para que el más reciente sea fácil de encontrar. Los layouts en shards permiten la carga de modelos grandes con lecturas paralelas; el index.json es lo que hace que eso funcione.

Cuatro patrones que imponer:

- **Carga con `weights_only=True`.** Un checkpoint tomado de una unidad compartida o de una descarga es entrada no confiable. El loader de solo pesos evita que un archivo malicioso ejecute código en la máquina que reanuda.
- **El schema es una cadena dentro del payload.** Las migraciones se ramifican según él. Sin él no puedes evolucionar el formato sin romper ejecuciones antiguas.
- **Sha256 en cada shard.** Una descarga truncada en silencio es el peor tipo de bug; el loader falla pronto o falla tarde.
- **Mantén honesta la cadencia de checkpoints.** Guarda cada N pasos y cada minuto de reloj, lo que ocurra primero. De lo contrario, el paso largo que falle desperdicia una ventana completa de trabajo.

## Envíalo a producción

`outputs/skill-checkpoint-save-resume.md` es la receta para cualquier script de entrenamiento nuevo: forma del payload, escritura atómica, captura del RNG, índice de shards. Añade la skill a un repositorio, conecta `save_checkpoint` en el punto de guardado periódico, conecta `load_checkpoint` al arrancar, y la ejecución sobrevive a los kills.

## Ejercicios

1. Reemplaza el sharding por round-robin con un sharding por grupo de parámetros (capas que terminan en `.weight` frente a `.bias`). ¿Cuándo es preferible cada layout?
2. Extiende el bucle de guardado para conservar los últimos K checkpoints y eliminar los más antiguos. ¿Cuál es la K correcta cuando el disco es pequeño?
3. Añade un flag `--ckpt-every-seconds` que dispare un guardado por intervalo de reloj, no solo por número de pasos.
4. Añade una ruta de verificación de checksums que se ejecute al arrancar, escanee todos los checkpoints del directorio e informe cuáles están corruptos.
5. Implementa una función `migrate_v1_to_v2` que añada un campo nuevo al payload e incremente la cadena de schema. Haz que la carga tolere ambas versiones.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Guardado atómico | "Escribir y rezar" | Escribir a un archivo temporal en el mismo directorio y luego hacer os.replace al nombre de destino |
| State dict | "Los pesos" | Parámetros y buffers del modelo, indexados por nombre de parámetro |
| Checkpoint en shards | "El archivo grande del modelo" | Varios archivos, uno por shard, más un archivo meta y un índice JSON con los sha256 |
| Estado RNG | "La semilla aleatoria" | Estado capturado para el random de Python, numpy, torch CPU y torch CUDA; no solo la semilla |
| Reanudación a mitad de época | "Reiniciar" | Adelantar el RNG y continuar desde el siguiente lote en la misma época |

## Lecturas adicionales

- Semántica POSIX de `rename` para la afirmación de atomicidad de la que depende `os.replace`.
- Documentación de PyTorch sobre `torch.save` y `torch.load`, incluyendo `map_location` para restauraciones entre dispositivos y `weights_only` para cargar archivos no confiables.
- La lección 46 de la Fase 19 cubre la acumulación de gradientes a través de la cual sobrevive el payload de checkpoint de esta lección.
- La lección 48 de la Fase 19 cubre los wrappers distribuidos cuyo formato de state dict admite este esquema.
- La documentación de `fsync` del kernel de Linux para la garantía de durabilidad detrás del renombrado atómico.