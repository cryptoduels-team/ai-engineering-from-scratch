# Descargador de corpus grandes

> Entrenar un modelo de lenguaje comienza mucho antes de la primera pasada hacia adelante. El corpus tiene que llegar al disco, descomprimido, deduplicado y direccionable, con la parte de la reanudación ya resuelta antes de que la red se caiga al 4 por ciento. Esta lección construye un descargador en streaming que obtiene fragmentos comprimidos, descomprime al vuelo con Zstandard, calcula huellas de casi-duplicados mediante MinHash más hashing sensible a la localidad, y escribe un manifiesto de fragmentos en el que el resto de la pipeline puede confiar.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 30-37
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Leer fragmentos remotos en streaming con `urllib` y descomprimir con `zstandard` sin almacenar en búfer el archivo completo en memoria.
- Reanudar descargas parciales emitiendo peticiones HTTP `Range` contra un desplazamiento de bytes verificado.
- Construir una firma MinHash por documento y agruparla en cubos con LSH para que los casi-duplicados colisionen.
- Emitir un manifiesto de fragmentos con hash de contenido, tamaño en bytes, número de documentos y veredicto de deduplicación.

## El problema

La primera vez que entrenas sobre un corpus de 200 GB la red se cae en el porcentaje 41 y el script termina con una excepción `urllib`. La segunda vez se cae en el porcentaje 78. Al llegar al porcentaje 99 ya has reescrito el bucle tres veces. Los dos fallos que hay que diseñar desde el primer minuto son la reanudación de descargas parciales y la eliminación de documentos duplicados. Ambos tienen soluciones bien conocidas; ambos se omiten rutinariamente porque la pipeline empieza como una llamada de una sola línea a `requests.get` a la que le crecieron dientes.

La reanudación es un problema HTTP. El servidor tiene que respetar `Range`, el cliente tiene que registrar el desplazamiento verificado contra un registro en disco, y el desplazamiento verificado tiene que sobrevivir a la muerte del proceso. Si el desplazamiento y el archivo divergen aunque sea un byte, la descarga reanudada escribe basura y el corpus queda corrompido de una forma que solo se manifiesta durante la tokenización.

La deduplicación es un problema de firmas. La deduplicación por hash exacto no detecta los casi-duplicados: el mismo artículo de Wikipedia aparece con tres pies de página boilerplate distintos, el mismo archivo de código con una cabecera de licencia diferente, la misma entrada de blog con un parámetro de seguimiento en cada enlace. MinHash más LSH los captura a coste sublineal. El coste es una firma por documento y una búsqueda en cubo por firma.

## El concepto

```mermaid
flowchart TD
  Source[URLs de fragmentos remotos] --> Plan[Planificar entradas del manifiesto]
  Plan --> Download[GET en streaming con Range]
  Download --> Verify[Hashear bytes parciales]
  Verify -->|discrepancia| Resume[Emitir solicitud Range]
  Verify -->|coincide| Decompress[Transmitir por zstd]
  Decompress --> Iterate[Iterar documentos JSONL]
  Iterate --> Sig[MinHash signature]
  Sig --> Bucket[Búsqueda de bucket LSH]
  Bucket -->|nuevo| Keep[Agregar al fragmento]
  Bucket -->|casi duplicado| Drop[Descartar con veredicto]
  Keep --> Manifest[Actualizar entrada del manifiesto]
  Drop --> Manifest
  Manifest --> Done[Manifiesto de fragmento emitido]
```

### Streaming con `urllib`

El `urllib.request.urlopen` de la biblioteca estándar devuelve un objeto tipo archivo. Envuélvelo en un `zstandard.ZstdDecompressor().stream_reader` y los bytes fluyen de la red a través del descompresor hacia el iterador de documentos sin materializar nunca el fragmento comprimido ni el descomprimido en memoria. El único coste de memoria son el búfer de línea, la firma MinHash del documento actual y el índice LSH.

### Reanudación con `Range`

El descargador escribe dos archivos por fragmento: el fragmento en sí y un punto de control `.partial.json`. El punto de control registra `verified_bytes`, `expected_size`, `sha256_prefix` (calculado sobre los primeros `verified_bytes` bytes) y la URL de origen. Al arrancar, el descargador lee el punto de control, recalcula `sha256_prefix` sobre los bytes en disco y solo reanuda si el hash recalculado coincide. Si el hash es incorrecto, el parcial se descarta y la descarga se reinicia desde el byte cero. La corrupción silenciosa es imposible porque los bytes verificados se comprueban, no se suponen.

### MinHash más LSH

MinHash estima la similitud de Jaccard de dos conjuntos en un espacio fijo. Para un documento, el conjunto son los shingles (n-gramas solapados) de su texto. La firma son `k` valores mínimos de hash, uno por función de hash independiente. Dos documentos con similitud de Jaccard `s` tienen una probabilidad `s` de coincidir en cualquier componente individual de la firma.

LSH agrupa después los `k` componentes en `b` bandas de `r` filas cada una, donde `k = b * r`. Dos documentos colisionan en al menos una banda con probabilidad `1 - (1 - s^r)^b`, que es un umbral muy marcado alrededor del valor de `s` al que ajustas `(b, r)`. El umbral para la deduplicación típica de corpus es `s = 0.8`, que la literatura de investigación en LSH alcanza con `k = 128`, `b = 32`, `r = 4`.

### El manifiesto de fragmentos como contrato

La única salida duradera del descargador es el manifiesto. El manifiesto contiene, por fragmento, la URL, el número de bytes descomprimidos, el número de documentos, el número de documentos únicos tras la deduplicación y el sha256 del archivo final del fragmento. La tokenización aguas abajo lee el manifiesto, no el listado del directorio. Si falta un fragmento o su sha256 es incorrecto, el manifiesto indica a la siguiente etapa que se niegue a arrancar. El manifiesto es la frontera decisiva entre "los datos están descargados" y "los datos están descargados y son verificables".

```figure
cap-corpus-downloader
```

## Constrúyelo

`code/main.py` implementa:

- `ShardPlanner` - lee una lista de URLs de fragmentos y produce entradas de manifiesto planificadas.
- `StreamingDownloader` - abre un flujo `urllib` con `Range` opcional, escribe en un archivo temporal, actualiza el punto de control `.partial.json` en cada chunk y verifica el prefijo sha256 al reanudar.
- `ZstdDocIterator` - envuelve el flujo tipo archivo en `zstandard.ZstdDecompressor` y produce un documento por línea.
- `MinHasher` - produce una firma de `k` componentes para una cadena usando una familia fija de semillas de hash.
- `LSHIndex` - agrupa en cubos las firmas por banda e informa de las colisiones.
- `Dedup` - combina el hasher y el índice para etiquetar cada documento como `keep` o `near_duplicate` junto con el id del fragmento correspondiente.
- `ManifestWriter` - recopila estadísticas por fragmento y escribe `manifest.json`.

Una demo al final del archivo construye un pequeño corpus sintético en disco, lo comprime con `zstandard`, lo descarga a través de una URL `file://`, deduplica e imprime el manifiesto.

Ejecútalo:

```bash
python3 code/main.py
```

El script termina con código de salida cero e imprime un resumen del manifiesto.

## Patrones de producción

Cuatro patrones escalan esta lección a corpus reales.

**Punto de control antes de escribir.** El `.partial.json` debe someterse a `fsync` antes de que los bytes se añadan al fragmento. De lo contrario, un corte de energía invierte el orden: bytes del fragmento en disco, punto de control sin ellos, la siguiente reanudación cree tener menos bytes verificados de los que en realidad tiene, y los bytes duplicados del sufijo corrompen el archivo. Primero el punto de control, después la escritura. Es la misma disciplina que la de un write-ahead log.

**Índice LSH particionado.** Un único índice LSH sobre todo el corpus no cabe en RAM a la escala de 200 GB. Particiona el índice LSH por el primer hash de banda, almacena las particiones en disco y consulta solo la partición en la que caería una firma nueva. El coste es una lectura de disco extra por documento; el beneficio es que el índice LSH deja de ser un techo duro de memoria.

**Tumba, no borrado.** Los duplicados descartados se registran en el manifiesto con el veredicto `near_duplicate` y el id del fragmento del documento con el que colisionaron. Eliminarlos hace perder el vínculo entre el duplicado y el documento que se conservó. Marcar como tumba preserva la pista de auditoría y permite que una pasada aguas abajo cambie de opinión sobre el umbral.

**sha256 por fragmento en el manifiesto, más un sha256 del manifiesto.** El propio manifiesto recibe un hash de contenido. Las etapas aguas abajo verifican el hash del manifiesto antes de confiar en las entradas por fragmento. Sin esto, el manifiesto es la superficie de ataque silenciosa: un atacante que pueda editar un solo archivo puede corromper toda la pipeline.

## Úsalo

Patrones de producción:

- **Reanudar en cada ejecución de CI.** Los runners de CI son efímeros. El descargador tiene que asumir un disco nuevo en cada ejecución y recuperarse desde la caché o desde el remoto. `--cache-dir` es un flag de primera clase.
- **Deduplicar antes de la tokenización.** La tokenización es costosa. Ejecutarla dos veces sobre el mismo documento es el doble de coste para la misma curva de pérdida. La deduplicación va aguas arriba de la tokenización, no aguas abajo.
- **El manifiesto como compuerta de merge.** La ejecución de entrenamiento lee el sha256 del manifiesto desde un commit fijado. Una nueva versión del conjunto de datos exige un nuevo commit del manifiesto. El vínculo entre código y datos es git, no folclore.

## Ponlo en producción

`outputs/skill-corpus-downloader.md` describiría, en un proyecto real, qué URLs alimentan el descargador, cómo se organiza el directorio de puntos de control, qué anchura de shingle y qué triple `(k, b, r)` usa la deduplicación, y dónde vive el manifiesto en el control de versiones. Esta lección entrega el motor.

## Ejercicios

1. Añade un flag `--shingle-width` y mide cómo cambia el veredicto de deduplicación con anchuras 3, 5, 9. Defiende el valor por defecto elegido.
2. Añade soporte de gzip junto a zstd detectando los magic bytes. El descargador no debe exigir a quien llama que especifique el códec.
3. Añade un modo `--resume-only` que se niegue a iniciar una descarga desde cero si no se encuentra ningún punto de control. Útil en CI para evitar que una ejecución vuelva a descargar accidentalmente 200 GB.
4. Mueve el índice LSH a un archivo shelf o sqlite y mide el rendimiento frente a la variante en memoria.
5. Añade una comprobación del sha256 del manifiesto al arrancar. El descargador debe fallar cerrado si el manifiesto en disco no coincide con el hash del manifiesto en `manifest.lock`.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Fragmento (shard) | "Un archivo" | Una porción autocontenida del corpus con su propio sha256, usada como unidad de reanudación y deduplicación |
| Firma MinHash | "Huella" | Un sketch de `k` componentes de un conjunto, donde cada componente es el mínimo de un hash independiente sobre el conjunto |
| Banda LSH | "Cubo" | Un grupo de `r` componentes de la firma usado como una única clave de cubo para la detección de colisiones |
| Bytes verificados | "Desplazamiento de reanudación" | Bytes en disco cuyo prefijo sha256 coincide con el punto de control; el único desplazamiento seguro desde el que reanudar |
| Manifiesto | "El índice" | El único registro duradero de lo que produjo el descargador, incluidos los hashes de contenido |

## Lecturas adicionales

- [RFC 7233](https://datatracker.ietf.org/doc/html/rfc7233) - Peticiones de rango HTTP, el protocolo de reanudación
- [Especificación del formato Zstandard](https://datatracker.ietf.org/doc/html/rfc8478) - formato de trama que hace segura la descompresión en streaming
- [MinHash](https://en.wikipedia.org/wiki/MinHash) - la familia de firmas que usa esta lección
- [Hashing sensible a la localidad](https://en.wikipedia.org/wiki/Locality-sensitive_hashing) - el esquema de bandas detrás del umbral de deduplicación
- Fase 19 · 43 - el corpus tokenizado en HDF5 que alimenta el descargador
- Fase 19 · 44 - la programación coseno que entrena sobre el corpus
- Fase 19 · 45 - el bucle AMP que consume la programación