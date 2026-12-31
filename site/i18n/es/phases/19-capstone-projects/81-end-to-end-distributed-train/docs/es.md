# Entrenamiento distribuido de extremo a extremo

> Las lecciones 76 a 80 construyeron una pieza cada una. Este es el ensamblaje: un GPT diminuto entrenado en 4 ranks simulados con DDP para la sincronización de gradientes, ZeRO-1 para el particionado del estado del optimizador, y un checkpoint particionado a mitad de la ejecución. La demo ejecuta 20 pasos, se autotermina, imprime una curva de pérdida junto con un perfil de memoria, y escribe un checkpoint reanudable.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19 Ruta C lecciones 42-49
**Tiempo:** ~90 min

## Objetivos de aprendizaje

- Componer DDP (lección 77), ZeRO-1 (lección 78) y checkpoints particionados (lección 80) en un solo bucle de entrenamiento.
- Entrenar un modelo de lenguaje transformer de 2 capas sobre un pequeño corpus sintético durante 20 pasos en 4 ranks simulados.
- Imprimir una tabla de pérdida por paso, un perfil de memoria por rank y un manifiesto de checkpoint que se reanuda idéntico byte a byte en el mismo world size.
- Defender la composición: cada pieza se puede probar de forma independiente en lecciones anteriores y esta lección demuestra que componen.

## El problema

Un proyecto final es la prueba de que las piezas encajan entre sí. La lección 76 implementó las operaciones colectivas. La lección 77 las envolvió en DDP. La lección 78 particionó el estado del optimizador con reduce_scatter. La lección 79 analizó el pipeline. La lección 80 guardó un checkpoint particionado. Cada lección se sostenía por sí sola con su propia prueba. Una ejecución de entrenamiento real usa todas las primitivas a la vez; si la composición está mal, la pérdida diverge, el checkpoint se niega a reanudarse, o la memoria por rank crece cuando debería reducirse.

Esta lección ejecuta la demo de extremo a extremo y verifica cuatro invariantes: (a) la pérdida disminuye de forma monótona a lo largo de los 20 pasos dentro del ruido de punto flotante, (b) cada rank mantiene la misma norma de parámetros en cada paso, (c) la memoria del optimizador por rank es igual a la fórmula de ZeRO-1, 12P/N bytes, y (d) el checkpoint del paso 10 se recarga idéntico byte a byte al reiniciar. La demo se autotermina: 20 pasos, un solo comando, exit 0.

## El concepto

```mermaid
flowchart TB
  A[lanzar 4 ranks] --> B[difundir parámetros GPT iniciales]
  B --> C[en cada uno de los 20 pasos: propagación y retropropagación con el lote local]
  C --> D[paso ZeRO-1: reduce_scatter de gradientes + Adam sobre fragmento + allgather de parámetros]
  D --> E[en el paso 10: guardar checkpoint fragmentado]
  E --> F[continuar hasta el paso 20]
  F --> G[perfil de memoria + verificar reanudación + salir 0]
```

### El mini GPT

El modelo es pequeño a propósito: 2 bloques transformer, dim de embedding 32, 4 cabezas de atención, vocabulario 64, longitud de secuencia 16, batch 4. Unos pocos miles de parámetros. Lo bastante grande para ejercitar cada decisión de cableado (la atención multi-cabeza ejecuta la ruta estándar enmascarada; LayerNorm tiene pesos que sincronizar; la cabeza LM es una proyección lineal separada de vuelta al vocabulario). Lo bastante pequeño para que 20 pasos en 4 ranks de CPU terminen en segundos.

### Las reglas de composición

| Pieza de la lección | De qué se encarga | Qué deja al bucle |
|--------------|--------------|----------------------------|
| Broadcast de DDP | Sincronización inicial de parámetros | Una llamada en el momento de la construcción |
| Paso de ZeRO-1 | Sincronización de gradientes, actualización de la copia maestra, broadcast de parámetros | Una llamada por paso que reemplaza a optimiser.step |
| Checkpoint particionado | Persistir el estado por rank, manifiesto con sha256 | Se llama en el rank 0 con el estado recopilado vía allgather |
| Bucle de entrenamiento | Forward, backward, registro de la pérdida | Llama a las tres anteriores en orden |

El bucle no sabe nada de reduce_scatter ni de los archivos de rendezvous. Los módulos de ZeRO y de checkpoint exponen interfaces estrechas que el bucle compone.

### Por qué un GPT diminuto y no solo un MLP

El MLP de la lección 77 bastaba para verificar la sincronización de gradientes. Un GPT diminuto añade tres cosas: una cabeza LM separada sobre el vocabulario (en esta lección, sin atarla, por claridad; un GPT completo normalmente ata la cabeza al embedding de tokens), softmax+entropía cruzada como pérdida (más casos límite numéricos que MSE), y un forward asimétrico (embeddings, luego atención, luego MLP por capa). Quedarse con un MLP para el proyecto final ocultaría si la composición maneja correctamente LayerNorm o la forma del gradiente de la capa de embedding.

### Autoterminación significa exit 0

El bucle ejecuta 20 pasos fijos y sale. Sin `while True`, sin intervención humana, sin reanudarse desde un estado externo. Un proyecto final que puedes dejar corriendo sin supervisión y del que encuentras un registro completo cuando termina es un proyecto final que demuestra que el sistema está bien cableado. Si alguna pieza entra en deadlock, la demo nunca regresa y el banco de pruebas lo detecta.

```figure
ci-distributed-assembly
```

## Constrúyelo

`code/main.py` implementa:

- `MiniGPT`: transformer de 2 capas con autoatención enmascarada y una cabeza LM separada.
- `make_corpus(seed, total_tokens)`: datos deterministas de predicción del siguiente token.
- `_train_worker`: lanzado por rank; hace broadcast de los parámetros de inicialización, ejecuta el bucle, llama al paso de ZeRO y escribe el checkpoint particionado en el paso 10.
- `verify_resume`: tras la ejecución principal, recarga el checkpoint del paso 10 en el mismo proceso y verifica que los shards maestros guardados coinciden con la instantánea en memoria byte a byte.
- `main`: orquesta toda la demo, imprime la tabla de pérdida, el perfil de memoria y el resultado de la verificación.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: una tabla de pérdida de 20 filas, un perfil de memoria por rank de 4 filas, un manifiesto de checkpoint y una línea "RESUME VERIFIED" en caso de éxito.

## Patrones de producción en el mundo real

Tres patrones completan la composición en ejecuciones reales.

**Checkpoint cada K minutos, no cada K pasos.** El tiempo de paso varía con la longitud de secuencia y el número de microbatches. Una cadencia de checkpoint de 10 minutos captura el mismo cómputo sin importar el tamaño del modelo. La lección usa uno basado en pasos por simplicidad; la producción usa uno basado en tiempo de reloj (wall-clock).

**Detecta la divergencia a tiempo.** Las ejecuciones en producción añaden una guarda de NaN después del backward y un detector de picos de pérdida; si la pérdida salta más de 2x en un paso, se retrocede al checkpoint anterior en lugar de dejar que el optimizador marche hacia un estado degenerado. La curva de pérdida de la lección es suave, así que la guarda no se usa, pero el hook permanece.

**Agrega el perfil de memoria entre ranks.** En ejecuciones reales la memoria por rank varía según el rank (el rank con la etapa de pipeline más grande retiene más activaciones). La producción registra el máximo entre ranks más la media; la lección imprime por rank para mostrar que la fórmula coincide.

## Úsalo

Patrones de producción:

- **DeepSpeed.** Combina DDP + ZeRO + pipeline + activation checkpointing bajo una sola configuración. La composición de la lección es la forma de DeepSpeed en miniatura.
- **PyTorch FSDP.** El equivalente nativo. `FullyShardedDataParallel` con `ShardingStrategy.SHARD_GRAD_OP` es ZeRO-2.
- **NeMo y Megatron-LM.** Añaden paralelismo de tensores para los modelos muy grandes; por lo demás, la composición tiene la misma forma.

## Lánzalo

La ruta completa termina aquí. Las 6 lecciones juntas constituyen el subsistema de entrenamiento distribuido que un equipo real construiría antes de adoptar DeepSpeed; la abstracción ha sido probada contra gloo y se han ejercitado los modos de fallo. La Fase 17 (infraestructura y producción) es el lugar para llevar esto a un clúster real.

## Ejercicios

1. Añade una división de la cabeza de atención con paralelismo de tensores y verifica que la pérdida coincide con la línea base de un solo rank. Dos ranks: la mitad de las cabezas por rank, allreduce de la salida de atención.
2. Añade acumulación de gradientes sobre 4 microbatches y demuestra que el gradiente es igual al de un solo batch grande.
3. Añade una ruta de reanudación desde el paso 10 que realmente continúe el entrenamiento hasta el paso 20 y produzca la misma pérdida final que la ejecución original.
4. Añade una exportación de métricas (pérdida, norma del gradiente, tiempo de paso) a JSONL para poder visualizar la ejecución a posteriori.
5. Añade una guarda de NaN que revierta al checkpoint anterior ante un pico de pérdida, y fuerza un pico con un multiplicador de LR de un paso para ejercitar la reversión.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|------------------------|------------------------|
| Extremo a extremo | "Cablear todo" | Una ejecución compone todas las piezas, no una prueba unitaria por pieza |
| Perfil de memoria | "GB por rank" | Bytes retenidos en cada rank para parámetros, gradientes y estado del optimizador |
| Contrato de reanudación | "Guardar y cargar" | Estado por rank idéntico byte a byte tras una ida y vuelta del checkpoint |
| Autoterminante | "Ejecución acotada" | Número de pasos fijo, exit 0 al completar, sin humanos en el bucle |

## Lecturas adicionales

- [Tutorial de entrenamiento de extremo a extremo de DeepSpeed](https://www.deepspeed.ai/getting-started/)
- [Tutorial avanzado de PyTorch FSDP](https://pytorch.org/tutorials/intermediate/FSDP_advanced_tutorial.html)
- [Referencia del script de entrenamiento de Megatron-LM](https://github.com/NVIDIA/Megatron-LM)
- Fase 19 Lecciones 76-80 - cada pieza que esta lección compone
- Fase 17 - llevar la composición a un clúster real