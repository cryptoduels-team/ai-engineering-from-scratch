# Recorrido por la arquitectura de DeepSeek-V3

> La lección 14 de la fase 10 nombró los seis controles arquitectónicos que ajusta todo modelo abierto. DeepSeek-V3 (diciembre de 2024, 671B de parámetros en total, 37B activos) ajusta los seis y añade cuatro más: Multi-Head Latent Attention, balanceo de carga sin pérdida auxiliar, Multi-Token Prediction y entrenamiento DualPipe. Esta lección recorre la arquitectura de DeepSeek-V3 de arriba a abajo y deriva cada conteo de parámetros a partir de la config publicada. Al final podrás explicar por qué la relación 671B/37B es la apuesta correcta y por qué MLA + MoE juntas superan a cada una por separado en la frontera.

**Tipo:** Aprendizaje
**Lenguajes:** Python (stdlib, calculadora de parámetros), Rust
**Prerrequisitos:** Fase 10 · 14 (recorridos de modelos abiertos), Fase 10 · 17 (NSA), Fase 10 · 18 (MTP), Fase 10 · 19 (DualPipe)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Leer la config de DeepSeek-V3 de arriba a abajo y explicar cada campo en términos de los seis controles de GPT-2 más las cuatro adiciones específicas de DeepSeek.
- Derivar el conteo total de parámetros (671B), el conteo de parámetros activos (37B) y los componentes que contribuyen a cada uno.
- Calcular la huella de caché KV de MLA con contexto de 128k y compararla con lo que pagaría un modelo denso con GQA de los mismos parámetros activos.
- Enunciar las cuatro innovaciones específicas de DeepSeek (MLA, MTP, enrutamiento sin pérdida auxiliar, DualPipe) e indicar a qué parte del stack de arquitectura/entrenamiento apunta cada una.

## El problema

DeepSeek-V3 es el primer modelo abierto de frontera cuya arquitectura difiere de forma significativa de la familia Llama. Llama 3 405B es "GPT-2 con seis controles ajustados". DeepSeek-V3 es GPT-2 con los seis controles más cuatro adicionales. Leer la config de Llama 3 es un calentamiento para leer la config de DeepSeek, pero la estructura profunda — la forma del bloque de atención, la lógica de enrutamiento, el objetivo durante el entrenamiento — es lo bastante distinta como para necesitar un recorrido aparte.

Lo que se gana al aprenderlo: el lanzamiento de pesos abiertos de DeepSeek-V3 desplazó lo que significa "capacidad de frontera" en los modelos abiertos. La arquitectura es el plano que muchas de las ejecuciones de entrenamiento de 2026 están copiando. Entenderla es el requisito mínimo para cualquier rol que toque el entrenamiento o la inferencia de LLMs de frontera.

## El concepto

### El núcleo invariante, otra vez

DeepSeek-V3 sigue siendo autorregresivo. Sigue apilando bloques decoder. Cada bloque sigue teniendo atención más MLP más dos RMSNorm. Sigue usando SwiGLU en el MLP. Sigue usando RoPE. Pre-norm. Embeddings con pesos compartidos. La misma base que cualquier Llama o Mistral.

### El giro: MLA en lugar de GQA

De la fase 10 · 14 sabes que GQA reduce la caché KV al compartir K y V entre grupos de cabezas Q. Multi-Head Latent Attention (MLA) va más allá: K y V se comprimen en una representación latente compartida de bajo rango (el `kv_lora_rank`) y luego se descomprimen por cabeza sobre la marcha. La caché KV almacena solo el latente — típicamente 512 flotantes por token por capa, no 8 x 128 = 1024 flotantes.

Con contexto de 128k, DeepSeek-V3 con MLA (un latente compartido `c^{KV}` por token por capa; tanto K como V se derivan de ese latente mediante proyecciones ascendentes que pueden absorberse en el matmul posterior):

```
kv_cache = num_layers * kv_lora_rank * max_seq_len * bytes_per_element
         = 61 * 512 * 131072 * 2
         = 7.6 GB
```

Una línea base GQA hipotética (forma de Llama 3 70B, 8 cabezas KV, dimensión de cabeza 128) pagaría:

```
kv_cache = 2 * 61 * 8 * 128 * 131072 * 2
         = 30.5 GB
```

MLA es 4x más pequeño que una caché GQA al estilo Llama-3-70B con contexto de 128k.

La contrapartida: MLA añade un paso de descompresión por cada cómputo de atención (por cabeza). El cómputo adicional es pequeño frente al ancho de banda ahorrado. Ganancia neta para la inferencia con contexto largo.

### El enrutamiento: balanceo de carga sin pérdida auxiliar

Los routers MoE deciden qué expertos top-k procesan cada token. Un router ingenuo concentra demasiado trabajo en unos pocos expertos, dejando a otros ociosos. La solución estándar: añadir un término de pérdida auxiliar que penaliza el desequilibrio de carga. Funciona, pero degrada ligeramente el rendimiento en la tarea principal.

DeepSeek-V3 introduce un esquema sin pérdida auxiliar. Se añaden términos de sesgo por experto a los logits del router, ajustados durante el entrenamiento con una regla simple: si el experto `e` está sobrecargado, se disminuye `bias_e`; si está infrautilizado, se aumenta. Sin término de pérdida extra. El entrenamiento queda limpio. La carga de los expertos se mantiene equilibrada.

Efecto sobre la pérdida principal: ninguno medible. Efecto sobre la arquitectura MoE: más limpia, sin hiperparámetro de pérdida auxiliar que ajustar.

### El MTP: entrenamiento más denso + borrador gratuito

De la fase 10 · 18 sabes que DeepSeek-V3 añade un módulo MTP con D=1 que predice el token dos posiciones por delante. En inferencia, el módulo entrenado se reutiliza como borrador de decodificación especulativa con más del 80% de aceptación. En entrenamiento, cada estado oculto se supervisa contra D+1 = 2 objetivos, lo que aporta una señal más densa.

Parámetros: 14B sobre los 671B principales. Sobrecarga: 2.1%.

### El entrenamiento: DualPipe

De la fase 10 · 19 sabes que DualPipe es un pipeline bidireccional que solapa los fragmentos forward y backward con las comunicaciones all-to-all entre nodos. A la escala de 2048 H800 de DeepSeek-V3, recupera aproximadamente 245k horas de GPU que 1F1B habría perdido en burbujas de pipeline.

### La config, campo por campo

Aquí está la config de DeepSeek-V3 (simplificada):

```
hidden_size: 7168
intermediate_size: 18432   (tamaño oculto del MLP denso, usado en las primeras capas)
moe_intermediate_size: 2048 (tamaño oculto del MLP experto)
num_hidden_layers: 61
first_k_dense_layers: 3    (las primeras 3 capas usan MLP denso)
num_attention_heads: 128
num_key_value_heads: 128   (formalmente igual a num_heads bajo MLA, pero
                           la compresión real está en kv_lora_rank)
kv_lora_rank: 512          (MLA latent dimension)
num_experts: 256            (cantidad de expertos MoE por bloque)
num_experts_per_tok: 8      (top-8 routing)
shared_experts: 1           (el shared expert siempre activo por bloque)
max_position_embeddings: 163840
rope_theta: 10000.0
vocab_size: 129280
mtp_module: 1               (1 módulo MTP en la profundidad 1)
```

Analízala:

- `hidden_size=7168`: dimensión de embedding.
- `num_hidden_layers=61`: profundidad total de bloques.
- `first_k_dense_layers=3`: los primeros 3 bloques usan un MLP denso de tamaño 18432. Los 58 restantes usan MoE.
- `num_attention_heads=128`: 128 cabezas de consulta.
- `kv_lora_rank=512`: K y V se comprimen a esta dimensión latente y se descomprimen por cabeza.
- `num_experts=256, num_experts_per_tok=8`: cada bloque MoE tiene 256 expertos y enruta top-8.
- `shared_experts=1`: además de los 256 expertos enrutados, 1 experto siempre activo contribuye a cada token. Piénsalo como un "suelo denso" que garantiza que cada token reciba algo confiable.
- `moe_intermediate_size=2048`: tamaño oculto del MLP de cada experto. Más pequeño que el MLP denso porque hay 256.

### Contabilidad de parámetros

El cálculo completo está en `code/main.py`. Los números clave:

- Embedding: `vocab * hidden = 129280 * 7168 = ~0.93B`.
- Primeros 3 bloques densos: atención con MLA (~84M por bloque en el conteo simplificado de la calculadora) + MLP SwiGLU denso (`3 * 7168 * 18432 = ~396M` por bloque) + normas. Unos 1.4B en total.
- 58 bloques MoE: atención con MLA (~84M) + 256 expertos enrutados (`3 * 7168 * 2048 = ~44M` cada uno) + 1 experto compartido (~44M) + router + normas. Unos 11.4B por bloque, incluyendo todos los expertos. Unos 661B para los 58 bloques MoE.
- Módulo MTP: el módulo publicado tiene 14B. La calculadora usa un sustituto denso de ~0.8B.

Total general: la calculadora llega a ~664B frente a los 671B publicados del modelo principal. El checkpoint de Hugging Face es de 685B porque añade el módulo MTP de 14B sobre los 671B. El ~1% restante de la diferencia proviene de las simplificaciones: la calculadora omite las dimensiones RoPE desacopladas de MLA, la cabeza de salida no compartida (untied) y algunos tensores pequeños.

Parámetros activos por forward:

- Atención: 84M por capa * 61 = ~5.1B (se activan todas las capas).
- MLP activo: las primeras 3 capas densas (`3 * 396M = ~1.2B`), las 58 capas MoE activas cada una con 8 expertos enrutados + 1 compartido (`9 * 44M = ~396M` por capa, ~23B en total). Unos 24B en total.
- Embedding + normas: ~0.9B.
- Total activo: ~30B según la calculadora frente a los 37B publicados. La mayor parte de la diferencia está en la atención: MLA completo, con sus dimensiones RoPE y sus cabezas de consulta y clave más anchas, es mayor que el conteo simplificado. El módulo MTP no cuenta dentro de los 37B.

### La relación 671B / 37B

Una relación de dispersión de 18x (los parámetros activos son el 5.5% del total). DeepSeek-V3 es el modelo MoE de frontera más disperso que ha publicado pesos abiertos. Mixtral 8x7B, con una relación de 13/47 (28%), es mucho más denso. Llama 4 Maverick, con una relación de 17B/400B (4.25%), es comparable. La apuesta de DeepSeek: a escala de frontera, más expertos con una tasa de activación menor produce mejor calidad por FLOP activo.

### Dónde se sitúa DeepSeek-V3

| Modelo | Total | Activo | Relación | Atención | Ideas novedosas |
|-------|------|-------|-------|-----------|-------------|
| Llama 3 70B | 70B | 70B | 100% | GQA 64/8 | — |
| Llama 4 Maverick | 400B | 17B | 4.25% | GQA | — |
| Mixtral 8x22B | 141B | 39B | 27% | GQA | — |
| DeepSeek V3 | 671B | 37B | 5.5% | MLA 512 | MLA + MTP + sin pérdida auxiliar + DualPipe |
| Qwen 2.5 72B | 72B | 72B | 100% | GQA 64/8 | Extensión YaRN |

### Los sucesores: R1, V4

DeepSeek-R1 (2025) es una ejecución de entrenamiento para razonamiento sobre el backbone de V3. R1 usa la misma arquitectura. Lo que cambió es la receta de post-entrenamiento (RL a gran escala sobre tareas verificables), no la arquitectura de preentrenamiento.

Se espera que DeepSeek-V4 (si llega a lanzarse) mantenga MLA + MoE + MTP y añada DSA (DeepSeek Sparse Attention), el sucesor de NSA de la fase 10 · 17. El linaje es estable: las innovaciones a nivel de arquitectura se acumulan; cada versión ajusta controles adicionales.

```figure
moe-routing
```

## Úsalo

`code/main.py` es la calculadora de parámetros especializada en la forma de DeepSeek-V3. Ejecútala, compara su salida con los números del paper y úsala con variantes hipotéticas (256 expertos vs 512, top-8 vs top-16, rango MLA 512 vs 1024).

Qué observar:

- Conteo total de parámetros vs 671B publicados.
- Conteo de parámetros activos vs 37B publicados.
- Caché KV a contexto de 128k — la comparación MLA vs GQA.
- Desglose por capa para ver a dónde va realmente el presupuesto de parámetros.

## Entrégalo

Esta lección produce `outputs/skill-deepseek-v3-reader.md`. Dado un modelo de la familia DeepSeek (V3, R1 o cualquier variante futura), produce una lectura de la arquitectura componente por componente que nombra cada campo de la config, deriva los conteos de parámetros por componente e identifica cuáles de las cuatro innovaciones específicas de DeepSeek usa el modelo.

## Ejercicios

1. Ejecuta `code/main.py`. Compara la estimación de parámetros totales de la calculadora con los 671B publicados e identifica de dónde viene la diferencia. La Sección 2 del paper tiene el desglose completo.

2. Modifica la config para usar un rango MLA de 256 en lugar de 512. Calcula el tamaño de caché KV resultante con contexto de 128k. ¿Qué porcentaje de reducción consigue y a qué costo en la expresividad por cabeza?

3. Compara el enrutamiento de DeepSeek-V3 (256 expertos, top-8) con una variante hipotética (512 expertos, top-8). Los parámetros totales crecen; los activos se mantienen igual. ¿Qué se compra en teoría con la capacidad extra de expertos y qué cuesta en la inferencia?

4. Lee la Sección 2.1 del reporte técnico de DeepSeek-V3 (arXiv:2412.19437) sobre MLA. Explica en tres oraciones por qué las matrices de descompresión de K y V pueden "absorberse" en el matmul posterior para lograr eficiencia en tiempo de inferencia.

5. DeepSeek-V3 usa entrenamiento en FP8 para la mayoría de las operaciones. Calcula el ahorro de memoria de FP8 vs BF16 al almacenar los 671B de pesos. ¿Cómo se cruza esto con el presupuesto de entrenamiento de 14.8T de tokens?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| MLA | "Multi-Head Latent Attention" | Comprimir K y V en un latente compartido de bajo rango (kv_lora_rank, típicamente 512), descomprimir por cabeza al vuelo; la caché KV almacena solo el latente |
| kv_lora_rank | "Dimensión de compresión de MLA" | El tamaño del latente compartido para K y V; DeepSeek-V3 usa 512 |
| Primeras k capas densas | "Las primeras capas se quedan densas" | Las primeras capas del modelo MoE omiten el router MoE y ejecutan un MLP denso por estabilidad |
| num_experts_per_tok | "Enrutamiento top-k" | Cuántos expertos enrutados se activan por token; DeepSeek-V3 usa 8 |
| Expertos compartidos | "Expertos siempre activos" | Expertos que procesan cada token sin importar el enrutamiento; DeepSeek-V3 usa 1 |
| Enrutamiento sin pérdida auxiliar | "Balanceo de carga ajustado por sesgos" | Términos de sesgo por experto ajustados durante el entrenamiento para mantener equilibrada la carga de expertos sin añadir un término de pérdida |
| Módulo MTP | "Cabeza de predicción extra" | Bloque Transformer que predice $t+2$ a partir de $h^{(1)}$ y $E(t+1)$; entrenamiento más denso, borrador gratuito para decodificación especulativa |
| DualPipe | "Pipeline bidireccional" | Calendario de entrenamiento que solapa el cómputo forward/backward con las comunicaciones all-to-all entre nodos |
| Relación de parámetros activos | "Dispersión" | active_params / total_params; DeepSeek-V3 alcanza el 5.5% |
| Entrenamiento FP8 | "Entrenamiento en 8 bits" | Almacenamiento de entrenamiento y muchas operaciones de cómputo en FP8; reduce aproximadamente a la mitad la memoria frente a BF16 con un pequeño costo de calidad |

## Lecturas adicionales

- [DeepSeek-AI — DeepSeek-V3 Technical Report (arXiv:2412.19437)](https://arxiv.org/abs/2412.19437) — el documento completo de arquitectura, entrenamiento y resultados
- [Model card de DeepSeek-V3 en Hugging Face](https://huggingface.co/deepseek-ai/DeepSeek-V3) — archivos de config y notas de despliegue
- [Paper de DeepSeek-V2 (arXiv:2405.04434)](https://arxiv.org/abs/2405.04434) — el predecesor que introdujo MLA
- [Paper de DeepSeek-R1 (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948) — el sucesor de entrenamiento para razonamiento sobre la arquitectura de V3
- [Native Sparse Attention (arXiv:2502.11089)](https://arxiv.org/abs/2502.11089) — la dirección futura para la atención de la familia DeepSeek
- [Repositorio de DualPipe](https://github.com/deepseek-ai/DualPipe) — la referencia del calendario de entrenamiento