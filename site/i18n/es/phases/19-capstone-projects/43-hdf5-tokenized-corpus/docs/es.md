# Corpus tokenizado en HDF5

> El corpus descargado tiene que quedar en una estructura desde la que el trainer pueda hacer streaming a velocidad de línea. JSONL en disco no sobrevive a 16 workers del dataloader. HDF5 con un dataset de enteros redimensionable y chunked sí. Esta lección construye tokenización en streaming sobre un dataset HDF5 redimensionable, escritura por shards repartida entre varios archivos, lecturas por chunks en tiempo de entrenamiento y un dataloader de ventana deslizante que produce secuencias de longitud fija con el packing correcto.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lecciones 30-37 de la Fase 19
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Ingerir documentos en streaming en un dataset de enteros HDF5 redimensionable con chunking determinista.
- Repartir la escritura entre varios archivos HDF5 para que el fallo quede acotado y el paralelismo sea posible.
- Leer los tokens a través del layout chunked de HDF5 respaldado por la caché de páginas, de modo que el dataloader solo copie a los buffers de batch en el momento del batch.
- Implementar un dataloader de ventana deslizante que emita secuencias de entrenamiento de longitud fija con reglas de packing explícitas.

## El problema

Una pasada de entrenamiento de un modelo de lenguaje moderno lee tokens a cientos de miles de muestras por segundo repartidas entre decenas de workers. JSONL en disco muere en el primer page fault con la caché fría: el parser de JSON es lento, los límites de los documentos no son direccionables y posicionarse en "la muestra 4,217,884" exige escanear el archivo. Incluso Parquet, que comprime bien, encaja mal porque el trainer no quiere columnas; quiere un flujo plano de tokens con acceso aleatorio $O(1)$.

HDF5 encaja porque ofrece un dataset chunked, redimensionable y solo de enteros cuyos chunks son amigables con la caché de páginas en el momento de la lectura. El trainer pide un slice de `tokens[3_200_000 : 3_208_192]` y HDF5 copia el hyperslab solicitado desde la caché de páginas a un array NumPy recién asignado. El coste es un descriptor de archivo abierto y una huella en la caché de páginas del tamaño de un chunk por worker, despreciable comparado con el coste de decodificar JSONL.

El problema de construcción es hacer honesto el lado de escritura. Los datasets redimensionables son fáciles de usar mal: escribir documentos de uno en uno deja el archivo HDF5 fragmentado hasta quedar inutilizable; escribir todos los documentos en un único resize hace que la muerte del proceso pierda el shard entero. La disciplina correcta es buffer-then-extend, con un tamaño de buffer que coincida con el tamaño de chunk, y una escritura por shards que divida la carga entre archivos de modo que un crash pierda como máximo un shard.

## El concepto

```mermaid
flowchart TD
  JSONL[Documentos JSONL] --> Tokenize[Tokenizar incrementalmente]
  Tokenize --> Buffer[Agregar al búfer en memoria]
  Buffer --> Flush{¿búfer >= tamaño del fragmento?}
  Flush -- no --> Tokenize
  Flush -- sí --> Resize[Redimensionar conjunto HDF5]
  Resize --> Write[Escribir búfer en nuevo rango]
  Write --> Buffer
  Buffer --> Close[Vaciar final + cerrar]
  Close --> ShardDone[Archivo de fragmento finalizado]
  ShardDone --> MMapRead[Lectura por bloques]
  MMapRead --> Window[Cargador de datos de ventana deslizante]
  Window --> Train[Lote de entrenamiento]
```

### HDF5 redimensionable hecho bien

El dataset de tokens se crea con `maxshape=(None,)` y un `chunks=(chunk_size,)` fijo. La escritura procede acumulando tokens en un array NumPy de longitud `chunk_size`. Cuando el buffer se llena, el dataset se redimensiona exactamente en `chunk_size` y el buffer se escribe en el nuevo rango. Al final del shard, el buffer residual se escribe en un rango parcial final. Cada escritura es contigua y alineada al chunk excepto la última, para la que se le indica al reader que trunque en el `token_count` registrado en los atributos HDF5 del shard.

### Escritura por shards

Un único archivo HDF5 es un único punto de fallo. El pipeline escribe los shards en paralelo: cada shard de entrada de la lección 42 de la Fase 19 produce un shard de salida HDF5. Un índice `shards.json` registra, por shard, la ruta del archivo, el recuento de tokens, el recuento de documentos y un sha256 sobre los tokens. El trainer lee `shards.json` para calcular los offsets globales y validar el corpus.

### Lectura por chunks

En tiempo de entrenamiento, cada worker abre su parte de los archivos HDF5 en modo `swmr=True` y pide `tokens[start:stop]`. El layout de chunks de HDF5 convierte esto en una lectura barata una vez que el chunk está caliente: h5py no mapea el archivo en memoria, lee chunks completos a través de la caché de chunks de HDF5 y de la caché de páginas del SO, y luego copia hacia fuera el hyperslab solicitado. El worker nunca materializa el archivo completo: el slice se copia al buffer de batch del dataloader, que después lo copia en un tensor de entrenamiento en memoria fija (pinned memory) en el momento del batch. El hot path tiene una syscall por transición de chunk; todo lo demás es acceso a RAM.

### Dataloader de ventana deslizante

El dataloader es la única etapa que conoce la longitud de la secuencia de entrenamiento. Elige un índice de inicio aleatorio en el flujo global de tokens, lee `window_size + 1` tokens y devuelve `(input, target) = (tokens[:-1], tokens[1:])`. Los límites de documento no se respetan: una ventana puede abarcar dos documentos, con un `boundary_token_id` explícito entre ellos para que el modelo aprenda a usar el separador. Esta es la regla estándar de packing; también es la regla que el principiante olvida, y acaba con un corpus que es un 8 % de tokens de frontera de entrenamiento y un 92 % de texto natural.

```figure
cc-hdf5-corpus
```

## Constrúyelo

`code/main.py` implementa:

- `Tokenizer` - un tokenizador determinista a nivel de bytes, lo bastante bueno para la demo. La interfaz es `encode(text) -> list[int]` y `vocab_size`.
- `HDF5ShardWriter` - abre un dataset de enteros redimensionable, acumula tokens en un buffer hasta el tamaño de chunk, redimensiona y escribe en strides de tamaño fijo, y registra `token_count` y `sha256` como atributos HDF5 al cerrar.
- `ShardedTokenizationPipeline` - itera los documentos de entrada, los enruta a un writer y emite un índice `shards.json`.
- `MmapTokenStore` - abre los archivos shard para lecturas chunked (el nombre es una conveniencia; h5py lee chunks, no hace mmap del archivo), calcula los offsets globales y expone una única API `get_slice(start, stop)`.
- `SlidingWindowDataloader` - elige ventanas aleatorias del flujo global y produce arrays NumPy `(input_ids, target_ids)`.

Una demo al final del archivo construye un corpus minúsculo en memoria, tokeniza en dos shards, los abre para lecturas chunked, ejecuta el dataloader durante 10 batches e imprime el shape por batch y un checksum.

Ejecútalo:

```bash
python3 code/main.py
```

El script termina con código cero e imprime los checksums por batch.

## Patrones de producción

Cuatro patrones escalan esta lección a una pasada de entrenamiento real.

**El tamaño de chunk coincide con la lectura típica.** El trainer lee `window_size + 1` tokens por muestra. Configura el chunk de HDF5 como un múltiplo de `window_size` y las lecturas quedan alineadas con la caché de páginas. Si los chunks no coinciden, el rendimiento se reduce a la mitad porque cada muestra toca dos chunks.

**El recuento de tokens va en atributos, no en el dataset.** El slice final del dataset puede quedar parcialmente lleno porque el tamaño de chunk no divide la frontera del documento. Guarda el `token_count` real como atributo HDF5 del dataset y haz que el reader trunque en ese valor. Sin esto, el reader se sale por el final hacia tokens rellenados con ceros y el modelo aprende a predecir cero.

**Sha256 por shards con verificación en paralelo.** Cada shard tiene su propio sha256 sobre los bytes de los tokens. El trainer puede verificar todos los shards en paralelo antes de que empiece el entrenamiento. Un sha256 incorrecto hace fallar la pasada pronto, no en la tercera época tras dieciséis horas.

**`swmr=True` en ambos lados, con `libver="latest"` en el writer.** El modo Single-Writer-Multiple-Reader exige que el writer abra con `libver="latest"`, cree todos los datasets de antemano y después fije `file.swmr_mode = True`. A partir de ahí, el writer debe llamar a `dataset.flush()` tras cada resize para que los workers de lectura (abiertos con `swmr=True`) vean datos consistentes. Omitir `libver="latest"` o activar SWMR después de cambios estructurales es una fuente habitual de fallos de tipo "el archivo está bloqueado".

## Úsalo

Patrones de producción:

- **Un HDF5 por shard de origen.** El downloader (lección 42) emite un shard por URL; la tokenización (esta lección) emite un HDF5 por shard de origen. La correspondencia 1:1 hace triviales la reanudación y la recuperación ante fallos parciales.
- **Id del token de frontera.** El token de frontera forma parte del vocabulario del tokenizador y es el único token que el dataloader inyecta. La pérdida de entrenamiento enmascara el token de frontera si se espera que el modelo lo ignore; de lo contrario, aprende a usarlo como separador de secuencias.
- **`shards.json` como fuente de verdad.** Añadir un shard nuevo significa escribir el HDF5, calcular su sha256 y añadir una entrada. El trainer lee el archivo una vez al arrancar y nunca toca el listado del directorio.

## Entrégalo

`outputs/skill-hdf5-tokenized-corpus.md`, en un proyecto real, describiría qué tokenizador alimenta el pipeline, qué tamaño de chunk coincide con la ventana del trainer, dónde vive `shards.json` en el control de versiones y cómo se reparten entre archivos los workers del dataloader. Esta lección entrega el motor.

## Ejercicios

1. Añade un flag `--compression gzip` al writer de HDF5 y mide el coste en rendimiento sobre el corpus de la demo. Defiende el valor por defecto elegido.
2. Añade una semilla determinista al dataloader de ventana deslizante y verifica que dos ejecuciones con la misma semilla producen batches idénticos.
3. Añade un modo `--validate` que lea cada shard, recalcule el sha256 sobre sus tokens y lo compare con `shards.json`. El CI debería ejecutar esto antes de que empiece el entrenamiento.
4. Compara el rendimiento del dataloader con tamaños de chunk iguales, la mitad y el doble del tamaño de la ventana. Reporta el efecto de la caché de páginas.
5. Añade un flag `--max-document-tokens` que trunque los documentos demasiado largos en el momento de la escritura. Defiende el compromiso frente a tomar esa decisión en el momento de la lectura.

## Términos clave

| Término | Lo que la gente dice | Lo que en realidad significa |
|------|-----------------|------------------------|
| Dataset redimensionable | "Append-only" | Un dataset HDF5 con `maxshape=(None,)` que crece mediante llamadas `resize` en strides del tamaño de un chunk |
| Layout chunked | "Cómo lo guarda HDF5" | Bloques en disco de tamaño fijo que HDF5 lee y cachea como una unidad, de modo que el dataloader puede leer un rango contiguo de forma barata |
| Modo `swmr` | "Leer mientras se escribe" | Modo Single-Writer-Multiple-Reader que permite a los workers del dataloader compartir el archivo de forma segura |
| Índice de shards | "shards.json" | El índice duradero de todos los shards de tokens, con offsets y hashes de contenido |
| Ventana deslizante | "Muestra de entrenamiento" | Un slice de longitud fija del flujo global de tokens que el trainer empareja con su target desplazado en uno |

## Lecturas adicionales

- [Documentación de chunking de HDF5](https://support.hdfgroup.org/documentation/hdf5/latest/hdf5_chunking.html) - el layout de dataset chunked y redimensionable que usa esta lección
- [Guía de usuario de h5py](https://docs.h5py.org/en/stable/) - los bindings de Python para HDF5
- [Almacenamiento chunked de h5py](https://docs.h5py.org/en/stable/high/dataset.html#chunked-storage) - cómo h5py lee los datasets chunked y dimensiona la caché de chunks
- Fase 19 · 42 - el downloader cuya salida tokeniza esta lección
- Fase 19 · 44 - el schedule de coseno que consume este dataloader
- Fase 19 · 45 - el bucle AMP que envuelve el paso de entrenamiento