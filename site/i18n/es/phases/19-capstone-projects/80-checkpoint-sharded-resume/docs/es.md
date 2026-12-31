# Checkpoint fragmentado y reanudación atómica

> Un trabajo de entrenamiento con 70B de parámetros queda en pausa por un fallo de nodo cada pocas horas. El formato del checkpoint decide si pierdes 30 minutos o 30 horas. Un checkpoint fragmentado escribe el shard de cada rank en paralelo y registra la propiedad en un manifest. La reanudación carga el shard de cada rank desde su propio archivo, reconstruye el estado con el mismo world size, y el optimizador da los pasos como si nada hubiera pasado. La escritura atómica evita que un checkpoint a medio terminar envenene la siguiente reanudación.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19 Track C, lecciones 42-49
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Guardar un checkpoint multi-rank como un archivo de shard por rank más un manifest que registra qué rank posee qué.
- Usar el patrón de escritura atómica (escribir a una ruta temporal y luego renombrar) para que un fallo a mitad de escritura nunca produzca un checkpoint a medio terminar.
- Reanudar desde el manifest, verificando la igualdad byte a byte tanto de los parámetros fp16 como del estado del optimizador ZeRO en cada rank.
- Defender el esquema del manifest frente a los tres modos de fallo: cambio de world size, discrepancia en el número de shards y escritura parcial.

## El problema

Un checkpoint convencional lee todos los parámetros y el estado del optimizador en el rank 0, hace el gather y escribe un único archivo. Para un modelo de 70B eso son 1,1 TB de estado por el puerto de red de un solo rank. La escritura bloquea a todos los demás ranks porque quedan inactivos esperando el gather. El ancho de banda de IO es el enlace de red de la GPU individual más lenta, no el agregado. En un clúster real, la etapa de gather seguida de escritura puede tardar más que la hora de entrenamiento previa, lo que significa que el trabajo produce menos de un checkpoint por día de entrenamiento.

Los checkpoints fragmentados invierten el patrón: cada rank escribe su propio shard en su propio archivo en paralelo. El manifest registra qué rank poseía qué shard para que la reanudación pueda devolver cada shard a su lugar de origen. El ancho de banda de escritura agregado escala con el clúster. Un checkpoint de 1 TB que tardaba 4 horas por un solo rank tarda 4 minutos con 64 ranks. Además, el manifest te da un contrato para las reanudaciones incompatibles: el cambio de world size es detectable, las escrituras parciales son detectables, y la ruta de carga puede fallar de forma ruidosa en lugar de usar datos obsoletos en silencio.

## El concepto

```mermaid
flowchart TD
  S0[estado del proceso 0] --> W0[escribir rank0.bin.tmp]
  S1[estado del proceso 1] --> W1[escribir rank1.bin.tmp]
  S2[estado del proceso 2] --> W2[escribir rank2.bin.tmp]
  S3[estado del proceso 3] --> W3[escribir rank3.bin.tmp]
  W0 & W1 & W2 & W3 --> M[escribir manifest.json.tmp]
  M --> R[renombrar todos los .tmp a nombres finales]
  R --> Done[checkpoint completo]
```

### Esquema del manifest

```json
{
  "world_size": 4,
  "step": 1234,
  "wall_clock_seconds": 4521,
  "shards": [
    {"rank": 0, "path": "rank0.bin", "sha256": "...", "param_shard_offset": 0, "param_shard_numel": 65536},
    {"rank": 1, "path": "rank1.bin", "sha256": "...", "param_shard_offset": 65536, "param_shard_numel": 65536}
  ],
  "schema_version": 1
}
```

Tres campos son estructurales. `world_size` hace que una reanudación con un tamaño distinto falle de forma ruidosa en lugar de corromper en silencio. `sha256` por shard detecta escrituras parciales o corruptas. `param_shard_offset` y `param_shard_numel` por shard permiten al loader reconstruir el tensor plano de parámetros en la posición correcta.

### Escritura atómica

El patrón estándar: escribir cada shard en `<name>.tmp`, escribir el manifest en `manifest.json.tmp`, hacer fsync de cada uno, renombrar los shards y renombrar el manifest al final. Un único rename de POSIX dentro del mismo sistema de archivos es atómico: o el archivo nuevo está completamente presente o está el antiguo. Un conjunto de renombres no es una transacción, así que el rename del manifest es el punto de commit, y el loader comprueba cada shard contra los hashes del manifest. Escribe cada checkpoint en su propio directorio de step; así, un fallo antes del rename del manifest deja el checkpoint anterior como el vigente. Reutilizar un único directorio rompe esa garantía, porque los renombres de los shards sustituyen los shards antiguos antes de que el nuevo manifest quede en su lugar. Sin escritura atómica, un fallo puede dejar un shard parcial con un manifest presente que apunta a él, y la carga corrompe el estado del optimizador en la reanudación.

### Tres modos de fallo contra los que el esquema debe defenderse

| Fallo | Síntoma | Defensa |
|---------|---------|---------|
| Cambio de world size | reanudación con N=8 usando un manifest de N=4 | world_size no coincide en el manifest, fallar de forma ruidosa |
| Discrepancia en el número de shards | la reanudación ve menos archivos rank*.bin que shards en el manifest | enumerar los shards, verificar que cada uno existe |
| Escritura parcial | archivo de shard truncado a mitad de flush | verificación sha256 en la carga |

Cada defensa rechaza la carga defectuosa pronto; la alternativa es una corrupción silenciosa que se manifiesta 100 steps después, cuando el loss va a NaN.

### Por qué archivos por rank y no un único archivo grande

La escritura concurrente en un único archivo vía `O_APPEND` funciona en POSIX para escrituras alineadas a bytes, pero en la práctica los offsets dentro de un shard abarcan regiones de varios MB y el locking domina. Los archivos por rank no tienen contención y se benefician del striping cuando el sistema de archivos subyacente es paralelo (Lustre, GPFS). Las pilas de producción (DeepSpeed, FSDP, NeMo) usan archivos por rank por esa razón.

```figure
ci-sharded-checkpoint
```

## Constrúyelo

`code/main.py` implementa:

- La dataclass `ShardManifest` con el esquema de arriba más `to_json`/`from_json`.
- `save_sharded(state_dict_per_rank, dir, step)`, que escribe el estado binario de cada rank en su propio archivo usando el patrón atómico temp-then-rename, y luego escribe el manifest.
- `load_sharded(dir, expected_world_size)`, que lee el manifest, verifica el sha256 de cada shard y devuelve los state dicts por rank.
- Una prueba de round-trip: construir el estado por rank, guardar, cargar y verificar (assert) la igualdad byte a byte.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: se escriben 4 archivos de shard más el manifest; luego se recargan con verificación de igualdad byte a byte.

## Patrones de producción en el mundo real

Tres patrones endurecen el checkpoint lo suficiente como para llevarlo a producción.

**Escritura asíncrona.** Las pilas de producción realizan la escritura del checkpoint en un hilo o proceso aparte para que el entrenamiento continúe. La barrera está en el siguiente checkpoint: no empezar el siguiente guardado hasta que el anterior esté completo. El flag `async_io` de DeepSpeed hace exactamente esto. La lección mantiene la escritura síncrona para que los pasos queden visibles.

**Disco local rápido primero, luego subida asíncrona.** Escribe en NVMe local (rápido) y luego sube de forma asíncrona a S3 o GCS. El patrón de dos niveles mantiene el checkpoint dentro del clúster rápido para la reanudación, mientras envía una copia duradera fuera del clúster para su archivado. El manifest lleva la ruta local; un manifest de subida lleva la ruta remota.

**La rotación importa.** Las ejecuciones de producción conservan los últimos K checkpoints (típicamente 3-5) y rotan el más antiguo. Sin rotación, el disco se llena a mitad de la ejecución y el siguiente checkpoint falla. Con rotación, el siguiente guardado borra primero el más antiguo, liberando el presupuesto.

## Úsalo

Patrones de producción:

- **Checkpointing de DeepSpeed.** `deepspeed.save_checkpoint(tag=step)` escribe archivos por rank y un archivo `latest` que apunta al tag activo.
- **Checkpointing de PyTorch FSDP.** `torch.distributed.checkpoint` guarda el estado en shards con un `Planner` que decide la disposición por rank.
- **NeMo.** Envuelve DeepSpeed y FSDP con una API uniforme `save_to_checkpoint` que añade metadatos.

## Envíalo a producción

La lección 81 guarda un checkpoint fragmentado de la ejecución DDP+ZeRO de extremo a extremo y lo recarga con el mismo world size para demostrar que el contrato de reanudación se cumple.

## Ejercicios

1. Añade escritura asíncrona: lanza el guardado en un hilo y deja que el entrenamiento continúe. Bloquea el siguiente guardado hasta que el anterior se complete.
2. Añade una rotación `last_5_steps`: conserva los 5 checkpoints más recientes y borra el más antiguo antes de guardar uno nuevo.
3. Añade una ruta de verificación rápida solo con CRC para la recarga del bucle interno (la rotación convierte un checkpoint en el nuevo activo sin el sha256 completo).
4. Añade una carga entre world sizes distintos: reequilibrio de shards de N=4 a N=8 leyendo el manifest, concatenando y volviendo a dividir en shards.
5. Añade una subida a un S3 simulado (un segundo directorio) y escribe el manifest de subida. Defiende la política de almacenamiento en dos niveles.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|------------------------|------------------------|
| Sharded checkpoint | "Guardado por rank" | Cada rank escribe su propio archivo de shard en paralelo |
| Manifest | "Índice" | Archivo JSON que registra rutas de shards, offsets y sha256 |
| Escritura atómica | "tmp y luego rename" | Escribir a .tmp y luego rename de POSIX, de modo que un fallo deja el archivo anterior como el vigente |
| Escritura parcial | "Shard truncado" | Un fallo durante la escritura produce un shard corrupto; el sha256 lo detecta |
| Rotación | "Conservar los últimos K" | Borrar el checkpoint más antiguo antes de escribir el nuevo para acotar el uso del disco |

## Lecturas adicionales

- [Checkpointing en DeepSpeed](https://deepspeed.readthedocs.io/en/latest/model-checkpointing.html)
- [PyTorch torch.distributed.checkpoint](https://pytorch.org/docs/stable/distributed.checkpoint.html)
- [Atomicidad del rename de POSIX](https://pubs.opengroup.org/onlinepubs/9699919799/functions/rename.html)
- Phase 19, lección 78 - el estado ZeRO que este checkpoint está diseñado para guardar
- Phase 19, lección 81 - la demo de extremo a extremo hace el round-trip del estado guardado