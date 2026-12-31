# Carga de pesos preentrenados

> Entrenar desde cero un modelo de 124 millones de parámetros es una decisión de presupuesto; cargar un checkpoint publicado es un martes. Esta lección carga pesos preentrenados al estilo GPT-2 desde un archivo safetensors dentro de la arquitectura exacta de la lección 35, recorre el mapeo de nombres de parámetros pieza por pieza y genera una continuación de prueba para demostrar que la carga funcionó. Sin red, sin loaders de terceros, sin magia opaca.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 30 a 36
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Leer un archivo safetensors con la biblioteca de Python `safetensors` e inspeccionar los nombres y las formas de los tensores.
- Mapear cada nombre de parámetro preentrenado a un parámetro dentro del modelo GPT de la lección 35.
- Manejar las dos convenciones de nombres que difieren entre los pesos GPT-2 publicados y el modelo de esta ruta: `wte/wpe/h.N.attn.c_attn/c_proj` y `mlp.c_fc/c_proj` frente a los nombrados localmente `tok_embed/pos_embed/blocks.N.attn.qkv/out_proj` y `mlp.fc1/fc2`.
- Detectar y rechazar una discrepancia de forma con un error claro antes de que ocurra cualquier asignación de pesos.
- Generar una continuación corta con los pesos cargados y confirmar que los tokens provienen de la distribución cargada, no de la inicializada aleatoriamente.

## El problema

Los pesos publicados no vienen empaquetados para tu arquitectura. Traen los nombres que usó la implementación original. El archivo preentrenado tiene `transformer.h.0.attn.c_attn.weight` de forma `(2304, 768)`; tu modelo espera `blocks.0.attn.qkv.weight` de forma `(2304, 768)` (que es la misma matriz en otra convención de disposición) o tu modelo usa `nn.Linear`, que almacena la matriz transpuesta. El mismo parámetro aparece con tres identidades sutilmente distintas (nombre, forma, disposición de bytes) y el loader tiene que reconciliar las tres.

Un loader que copia a ciegas pone el tensor correcto en el lugar equivocado y el resultado es un modelo que genera disparates. Un loader que se niega a copiar cuando la forma difiere pero no registra nada te deja adivinando qué tensor no llegó a su lugar. El loader de esta lección es explícito: cada asignación queda registrada, cada forma queda verificada y un `LoadReport` resume aciertos, faltantes y discrepancias de forma para que puedas leer qué ocurrió.

## El concepto

```mermaid
flowchart LR
  SF[archivo safetensors<br/>gpt2-stub.safetensors] --> R[Reader<br/>safe_open]
  R --> N[Iterador de nombres de parámetros]
  N --> M[Mapeador de nombres<br/>pretrained -> local]
  M --> S[Verificación de forma]
  S -- coincide --> A[Asignar tensor<br/>bajo torch.no_grad]
  S -- no coincide --> E[Registrar discrepancia<br/>no asignar]
  A --> RP[LoadReport]
  E --> RP
  RP --> G[generate<br/>sanity sample]
```

El mapeador de nombres es simplemente una función de cadena a cadena. La verificación de forma es un único if. La asignación ocurre dentro de `torch.no_grad()` para que autograd no rastree la carga. El informe guarda el resultado de cada nombre.

### La convención de nombres de GPT-2

Los pesos de GPT-2 publicados se guardan con nombres como:

| Nombre preentrenado | Forma | Significado |
|-----------------|-------|---------|
| `wte.weight` | (50257, 768) | Embedding de tokens |
| `wpe.weight` | (1024, 768) | Embedding de posiciones |
| `h.N.ln_1.weight` | (768,) | Escala de LayerNorm 1 en el bloque N |
| `h.N.ln_1.bias` | (768,) | Desplazamiento de LayerNorm 1 en el bloque N |
| `h.N.attn.c_attn.weight` | (768, 2304) | Peso de la capa lineal QKV fusionada |
| `h.N.attn.c_attn.bias` | (2304,) | Sesgo de la capa lineal QKV fusionada |
| `h.N.attn.c_proj.weight` | (768, 768) | Proyección de salida de atención |
| `h.N.attn.c_proj.bias` | (768,) | Sesgo de la proyección de salida de atención |
| `h.N.ln_2.weight` | (768,) | Escala de LayerNorm 2 |
| `h.N.ln_2.bias` | (768,) | Desplazamiento de LayerNorm 2 |
| `h.N.mlp.c_fc.weight` | (768, 3072) | Peso de MLP fc1 |
| `h.N.mlp.c_fc.bias` | (3072,) | Sesgo de MLP fc1 |
| `h.N.mlp.c_proj.weight` | (3072, 768) | Peso de MLP fc2 |
| `h.N.mlp.c_proj.bias` | (768,) | Sesgo de MLP fc2 |
| `ln_f.weight` | (768,) | Escala del LayerNorm final |
| `ln_f.bias` | (768,) | Desplazamiento del LayerNorm final |

Dos sorpresas que conviene prever. Las capas lineales `c_attn`, `c_proj` y `c_fc` están almacenadas con la matriz transpuesta respecto a lo que espera `nn.Linear.weight`. El loader transpone durante la asignación. La cabeza LM (LM head) no está en el archivo en absoluto; el modelo depende del weight tying con `wte`, así que la cabeza se fija por aliasing una vez que `wte` queda cargado.

### La convención de nombres local

El modelo de esta ruta usa nombres descriptivos:

| Nombre local | Significado |
|------------|---------|
| `tok_embed.weight` | Embedding de tokens |
| `pos_embed.weight` | Embedding de posiciones |
| `blocks.N.ln1.scale` | Escala de LayerNorm 1 en el bloque N |
| `blocks.N.ln1.shift` | Desplazamiento de LayerNorm 1 |
| `blocks.N.attn.qkv.weight` | QKV fusionada |
| `blocks.N.attn.qkv.bias` | Sesgo de la QKV fusionada |
| `blocks.N.attn.out_proj.weight` | Proyección de salida de atención |
| `blocks.N.attn.out_proj.bias` | Sesgo de la proyección de salida |
| `blocks.N.ln2.scale` | Escala de LayerNorm 2 |
| `blocks.N.ln2.shift` | Desplazamiento de LayerNorm 2 |
| `blocks.N.mlp.fc1.weight` | MLP fc1 |
| `blocks.N.mlp.fc1.bias` | Sesgo de MLP fc1 |
| `blocks.N.mlp.fc2.weight` | MLP fc2 |
| `blocks.N.mlp.fc2.bias` | Sesgo de MLP fc2 |
| `final_ln.scale` | Escala del LayerNorm final |
| `final_ln.shift` | Desplazamiento del LayerNorm final |

El mapeo es una función fija. La lección lo entrega como un dict que el loader itera.

### El fixture stub

Los pesos reales de GPT-2 ocupan 0,5 GB. La demo no los descarga; genera un pequeño fixture safetensors en la primera ejecución, con la convención de nombres exacta de GPT-2 y formas apropiadas para un modelo de 12 bloques con d_model 192 en lugar de 768. El fixture tiene la estructura correcta para ejercitar cada ruta de código del loader. Sustituye el fixture por el archivo real y el loader funciona sin modificación.

```figure
cc-weight-remap
```

## Constrúyelo

`code/main.py` implementa:

- Una pequeña réplica del `GPTModel` de la lección 35 para que esta lección sea autocontenida.
- `make_pretrained_to_local(num_layers)`, que expande las entradas por capa.
- `load_safetensors(model, path)`, que itera los nombres, los mapea, verifica la forma, transpone los pesos al estilo conv1d y asigna bajo `torch.no_grad()`. Devuelve un `LoadReport`.
- `make_stub_safetensors(path, cfg)`, que genera un archivo fixture con la convención de nombres exacta de los pesos preentrenados.
- Una demo que crea `outputs/gpt2-stub.safetensors` en la primera ejecución, construye un modelo nuevo, captura una continuación generada desde la inicialización aleatoria, carga el stub, captura otra continuación, imprime ambas y verifica que las dos sean distintas (la carga realmente cambió el modelo).

Ejecútalo:

```bash
python3 code/main.py
```

Salida: la ruta del fixture, un registro de carga por nombre, un resumen `LoadReport`, una continuación antes de la carga, una continuación después de la carga y una discrepancia de forma en un único tensor deliberadamente incorrecto inyectado en el fixture, para que se ejercite la ruta de fallo.

## Stack

- `safetensors` para el formato en disco y un lector en streaming.
- `torch` para el modelo y los cálculos de asignación.
- Sin `transformers`, sin `huggingface_hub`, sin llamadas de red.

## Patrones de producción en el mundo real

Tres patrones hacen que el loader sobreviva al contacto con pesos que tú no creaste.

**Valida siempre el archivo antes de cualquier asignación.** Abre el archivo, lista cada nombre de tensor con su dtype y su forma, ejecuta el mapeo completo con verificaciones de forma y, solo en caso de éxito, empieza a asignar. Los modelos cargados a medias son máquinas de fallos silenciosos.

**Registra cada asignación con el nombre de origen y el nombre de destino.** Cuando algo parece estar mal, el registro te dice qué tensor quedó en qué lugar; la alternativa es leer hexdumps. La dataclass `LoadReport` de esta lección rastrea las listas `loaded`, `missing`, `unexpected` y `shape_mismatch` e imprime un resumen al final.

**La cabeza LM es un alias de weight tying, no una copia separada.** Asignar `model.lm_head.weight = model.tok_embed.weight` después de cargar `tok_embed` es el patrón canónico. Copiar la matriz de embeddings a un parámetro `lm_head.weight` nuevo rompe el tying y duplica silenciosamente tu conteo de parámetros.

## Úsalo

- El loader funciona con cualquier archivo safetensors que use la convención de nombres de los pesos preentrenados. Los archivos reales de GPT-2 (small / medium / large / xl) funcionan sin cambios de código; solo difiere la configuración del modelo.
- El mismo patrón se extiende a los pesos de LLaMA, Mistral y Qwen una vez que actualices el mapa de nombres. Las verificaciones de forma y el informe se mantienen idénticos.
- La generación de comprobación después de una carga es un control rápido: si las muestras posteriores a la carga se parecen a las muestras previas, la carga no cambió el modelo, lo que significa que el mapeo omitió todos los tensores en silencio.

## Ejercicios

1. Añade un argumento `dtype` al loader que convierta cada tensor a un dtype objetivo (`bfloat16`, `float16`, `float32`) durante la asignación. Confirma que un modelo `float32` puede hacer downcast a `bfloat16` y seguir generando.
2. Añade un argumento `expected_layers` que se niegue a cargar un checkpoint cuyos índices `h.N` no coincidan con los `num_layers` del modelo.
3. Conecta el loader a la función de generación de la lección 35 y produce dos muestras lado a lado: una desde la inicialización aleatoria, otra desde el fixture cargado.
4. Añade una ruta de exportación: escribe el estado actual del modelo en un archivo safetensors nuevo usando la convención de nombres de los pesos preentrenados. Haz una prueba de ida y vuelta con el loader y confirma que el informe tiene cero discrepancias de forma.
5. Extiende `NAME_MAP` para manejar la convención de nombres de LLaMA (sin sesgos, RMSNorm, disposición qkv fusionada) y vuelve a ejecutar el loader sobre un fixture stub de LLaMA que generes tú.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Mapa de nombres | "Remapeo de claves" | La función que va de los nombres de tensores preentrenados a los nombres de parámetros locales; por lo general un dict literal con una entrada por índice de capa, expandida en un bucle |
| Discrepancia de forma | "Forma incorrecta" | El tensor preentrenado existe bajo el nombre mapeado pero sus dimensiones no coinciden con el parámetro local; el loader se niega a asignar y registra el par |
| Transposición al cargar | "Disposición conv1d" | El GPT-2 publicado guarda las proyecciones de atención y de MLP en la transpuesta de lo que espera nn.Linear; el loader transpone durante la asignación |
| Alias de weight tying | "Cabeza LM compartida" | Asignar model.lm_head.weight = model.tok_embed.weight para que la cabeza y el embedding compartan almacenamiento; por esto la cabeza no está en el archivo |
| Informe de carga | "Resumen de cobertura" | Una pequeña dataclass que rastrea las listas loaded, missing, unexpected y shape_mismatch; imprimirla es la manera de saber si la carga tuvo éxito |

## Lecturas adicionales

- Fase 19, lección 35, para la arquitectura que recibe los pesos.
- Fase 19, lección 36, para el bucle de entrenamiento que produce un checkpoint de la misma forma.
- Fase 10, lección 11 (cuantización), para qué hacer con los pesos cargados cuando la memoria es escasa.
- Fase 10, lección 13 (construcción de un pipeline LLM completo), para el ciclo de vida completo de la carga y la inferencia.