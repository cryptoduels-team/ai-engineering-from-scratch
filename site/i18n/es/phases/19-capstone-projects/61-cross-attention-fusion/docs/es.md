# Fusión con atención cruzada

> La capa de proyección alinea un vector de imagen con un vector de descripción. Un decodificador visión-lenguaje real necesita que cada token de texto atienda a cada token de parche, para que el modelo pueda anclar cada palabra en una región. La atención cruzada (cross-attention) es como ocurre ese anclaje. El texto hace las consultas; las claves y los valores de la imagen responden. Esta lección construye el bloque de atención cruzada, la autoatención causal del texto y las formas de máscara que mantienen ambas válidas.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 19, lecciones 30-37 (fundamentos del Track B)
**Tiempo:** ~90 minutos

## Objetivos de aprendizaje

- Implementar atención cruzada multi-cabeza donde el flujo de consultas es el texto y el flujo de claves/valores es la imagen.
- Componer un bloque de decodificador: autoatención causal + atención cruzada + feed-forward.
- Poner bien las formas de las máscaras: máscara causal para la autoatención, sin máscara para la atención cruzada.
- Ejecutar un pase hacia adelante con tokens de texto en lote y un conjunto fijo de tokens de imagen.

## El problema

Concatenar los tokens de imagen y los tokens de texto en una sola secuencia es una opción de fusión (fusión temprana, el camino que toman Chameleon y Emu3). La atención cruzada es la otra (fusión tardía, el camino que introdujo Flamingo y que todo decodificador con forma de Flamingo ha copiado desde entonces). En la fusión tardía, el decodificador de texto opera solo sobre tokens de texto y alcanza el flujo de imagen a través de la atención cruzada en cada capa.

La fusión tardía tiene dos ventajas. Primero, el flujo de texto se mantiene limpio y el modelo conserva sus capacidades de solo texto. Segundo, el flujo de imagen se computa una vez por imagen y se reutiliza en cada paso de decodificación, así que generar es barato incluso para descripciones largas. El costo es una subcapa de atención adicional por bloque.

## El concepto

```mermaid
flowchart TB
  Image[tokens de imagen B x Nv x D] --> Vis[codificador de visión congelado]
  Vis --> Mem[tokens de memoria B x Nv x D]
  Text[ids de tokens de texto] --> Emb[embedding de texto]
  Emb --> Self[autoatención enmascarada]
  Self --> Cross[atención cruzada: consultas de texto y claves y valores de la memoria]
  Cross --> FFN[feed-forward]
  FFN --> Out[logits del siguiente token]
  Mem --> Cross
```

```mermaid
flowchart LR
  Q[texto Q B x H x Nt x d] --> Scores[Q K^T / sqrt d]
  K[imagen K B x H x Nv x d] --> Scores
  Scores --> Soft[softmax sobre Nv]
  V[imagen V B x H x Nv x d] --> Out
  Soft --> Out[salida B x H x Nt x d]
```

### Formas de las máscaras

Las dos atenciones dentro de un bloque de decodificador necesitan máscaras distintas:

| Atención | Longitud de consulta | Longitud de clave | Máscara | Por qué |
|-----------|--------------|------------|------|-----|
| Autoatención | `Nt` (texto) | `Nt` (texto) | Causal: triangular inferior `(Nt, Nt)` | Los tokens de texto no pueden mirar hacia adelante durante la autorregresión |
| Atención cruzada | `Nt` (texto) | `Nv` (visión) | Sin máscara | Toda la imagen es visible para cada posición de texto |

La lección incluye una función de validación de formas, de modo que el error de confundirlas se manifieste como un `ValueError` en lugar de una curva de pérdida que se rompe en silencio.

### Por qué no hay máscara en la atención cruzada

La imagen se observa por completo antes de generar cualquier texto. El token `t` de la descripción puede atender a cualquier parche de la imagen; no hay orden temporal en los parches de imagen. Algunas variantes de Flamingo añaden un patrón de enmascaramiento por muestra cuando se intercalan múltiples imágenes y segmentos de texto, pero para una única imagen con una descripción, la atención cruzada ve todo.

### Caché de claves/valores

Las claves y valores de la imagen se computan una vez al comienzo de la decodificación y se guardan en una caché. Cada nuevo token de texto usa la caché sin recalcular. Esto es lo que hace que la generación de descripciones sea rápida en inferencia: el ViT pesado se ejecuta una sola vez; la atención cruzada reutiliza sus claves y valores en cada paso. La lección expone la caché y prueba el camino de acierto de caché.

### Composición del bloque

Un bloque de decodificador ejecuta: pre-LN -> autoatención -> residual -> pre-LN -> atención cruzada -> residual -> pre-LN -> feed-forward -> residual. Tres subcapas, cada una con su propio LayerNorm. El paper de Flamingo añadió una puerta tanh aprendida sobre la atención cruzada, inicializada en cero, de modo que el modelo de lenguaje congelado empieza sin cambios y el entrenamiento se mantiene estable; el baseline canónico (el usado aquí) no tiene puerta.

```python
class DecoderBlock:
  def forward(self, text_tokens, image_tokens, text_mask, cross_mask):
      text_tokens = text_tokens + self.self_attn(self.ln1(text_tokens),
                                                 mask=text_mask)
      text_tokens = text_tokens + self.cross_attn(self.ln2(text_tokens),
                                                  image_tokens,
                                                  mask=cross_mask)
      text_tokens = text_tokens + self.ffn(self.ln3(text_tokens))
      return text_tokens
```

```figure
ch-crossattn-fan
```

## Constrúyelo

`code/main.py` implementa:

- `CrossAttention(hidden, heads)`, atención cruzada multi-cabeza con proyecciones `q` y `kv` separadas.
- `CausalSelfAttention(hidden, heads)`, la autoatención enmascarada de un decodificador estándar.
- `DecoderBlock`, que compone las tres subcapas con residuales pre-LN.
- `VisionLanguageDecoder`, decodificador de cuatro capas alimentado por una salida simulada de un encoder de visión y una pequeña tabla de embeddings de texto.
- `causal_mask(length)`, que devuelve un tensor booleano triangular inferior `(length, length)`.
- Una demo que pasa un lote de dos secuencias de texto de longitud 10 con una memoria de imagen de longitud 197 e imprime la forma de salida, la forma de la máscara de autoatención y la norma de salida de la atención cruzada por posición.

Ejecútalo:

```bash
python3 code/main.py
```

Salida: el decodificador produce un tensor de logits `(2, 10, text_vocab)`. La forma de la máscara es `(10, 10)`. La comprobación de reutilización de la caché KV confirma logits idénticos entre el camino con caché y el camino sin caché.

## Úsalo

La atención cruzada aparece en dos familias de producción:

- **Flamingo e IDEFICS.** Insertan una subcapa de atención cruzada cada K bloques del modelo de lenguaje, con un LM congelado. El adaptador visión-lenguaje es el bloque de atención cruzada más su puerta.
- **BLIP-2.** El Q-Former usa atención cruzada desde un conjunto fijo de 32 tokens de consulta hacia las características de la imagen, y luego proyecta las consultas al espacio de embeddings del LM.

La forma del bloque de esta lección se mapea directamente a ambas. La disciplina de máscaras (causal en la autoatención, ninguna en la cruzada) es la misma.

## Pruebas

`code/test_main.py` cubre:

- la máscara causal es triangular inferior y coincide con la forma booleana esperada
- la forma de salida de la atención cruzada es `(B, Nt, hidden)` independientemente de la longitud de las claves
- el camino con caché KV coincide con el camino sin caché dentro de la tolerancia de coma flotante
- un desajuste de formas entre los flujos de texto e imagen lanza un `ValueError` claro
- un pase hacia adelante completo del decodificador produce las formas de lote y secuencia correctas

Ejecútalas:

```bash
python3 -m unittest code/test_main.py
```

## Ejercicios

1. Añade una puerta tanh aprendida al residual de la atención cruzada (el truco de Flamingo) y verifica que el entrenamiento converge desde una puerta inicial cercana a cero. La puerta empieza en 0; el modelo recupera el comportamiento de solo texto antes de mezclar el flujo de imagen.

2. Implementa atención intercalada donde el mismo decodificador consume múltiples imágenes además de múltiples segmentos de texto. Construye la máscara de atención cruzada por muestra que impide que el segmento de texto 2 atienda a la imagen 1.

3. Haz profiling de la atención cruzada frente a la capa de autoatención en `Nt=64, Nv=576` (una cuadrícula de 24x24 a mayor resolución). El costo de la atención cruzada es `Nt * Nv` y domina a alta resolución de imagen.

4. Añade dropout del lado de las consultas en el mapa de atención cruzada y mide la diversidad de descripciones en la demo (la varianza de las descripciones muestreadas aumenta con el dropout en el mapa cruzado).

5. Sustituye la capa de atención cruzada por un bloque de atención estilo Q-Former donde un conjunto fijo de 32 tokens de consulta atiende a las características de la imagen una vez por capa.

## Términos clave

| Término | Qué significa |
|------|---------------|
| Fusión tardía | El texto y la visión permanecen en flujos separados; la atención cruzada hace de puente entre ellos en cada bloque |
| Atención cruzada | Q viene de un flujo; K y V de otro |
| Máscara causal | Máscara booleana triangular inferior que impide mirar hacia adelante durante la autorregresión |
| Caché KV | Claves y valores de la imagen almacenados una vez y reutilizados en cada paso de decodificación |
| Tokens de memoria | Los tokens de imagen congelados a los que accede el decodificador |

## Lecturas adicionales

- Flamingo (2022), para el diseño canónico de fusión tardía con atención cruzada con puerta (gated cross-attention).
- BLIP-2 (2023), por el Q-Former, que es un bloque de atención cruzada disfrazado de conjunto aprendido de consultas.
- IDEFICS (2023), por una reproducción con pesos abiertos de la receta de Flamingo.