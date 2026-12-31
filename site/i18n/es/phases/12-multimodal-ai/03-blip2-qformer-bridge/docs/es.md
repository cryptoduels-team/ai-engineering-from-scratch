# De CLIP a BLIP-2 — el Q-Former como puente de modalidades

> CLIP alinea imagen y texto, pero no puede generar descripciones, responder preguntas ni sostener una conversación. BLIP-2 (Salesforce, 2023) lo resolvió con un pequeño puente entrenable: 32 vectores de consulta aprendibles atienden sobre las features de un ViT congelado mediante cross-attention y luego se insertan directamente en el flujo de entrada de un LLM congelado. 188M de parámetros de puente conectaron un ViT-g/14 con LLMs congelados tan grandes como el Flan-T5-XXL de 11B. Todo VLM basado en adaptadores hasta 2026 — MiniGPT-4, InstructBLIP, los primos de LLaVA — es un descendiente. Esta lección recorre la arquitectura del Q-Former, explica su entrenamiento en dos etapas y construye una versión de juguete que alimenta tokens visuales a un decodificador de texto congelado.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, demo de cross-attention + consultas aprendibles)
**Prerrequisitos:** Fase 12 · 02 (CLIP), Fase 7 (Transformers)
**Tiempo:** ~180 minutos

## Objetivos de aprendizaje

- Explicar por qué un cuello de botella entrenable entre un codificador de visión congelado y un LLM congelado supera al finetuning de extremo a extremo en coste y estabilidad.
- Implementar un bloque de cross-attention donde un conjunto fijo de consultas aprendibles atiende a features externas de la imagen.
- Recorrer el preentrenamiento de BLIP-2 en dos etapas: representación (ITC + ITM + ITG) y luego generativa (pérdida de LM con decodificador congelado).
- Comparar el Q-Former con el proyector MLP más simple que usa LLaVA y argumentar cuándo gana cada opción.

## El problema

Tienes un ViT congelado que produce 256 tokens de parche de dim 1408 por imagen. Tienes un LLM congelado de 7B que espera embeddings de tokens de dim 4096. El puente obvio — una capa lineal de 1408 a 4096 — funciona, pero alimentar los 256 tokens de parche al contexto del LLM cuesta 256 tokens extra por imagen. Con un batch de 32 imágenes, eso son 8192 tokens consumidos solo por la modalidad visual.

La pregunta de BLIP-2: ¿puedes comprimir la representación de la imagen de 256 tokens en muchos menos tokens (digamos 32) preservando suficiente información para que el LLM describa, responda preguntas y razone sobre la imagen? ¿Y puedes entrenar este puente sin tocar los backbones congelados, manteniendo el coste de entrenamiento solo en los parámetros del puente?

La respuesta: un Q-Former. 32 vectores de "consulta" aprendibles que hacen cross-attention sobre los tokens de parche del ViT, produciendo un resumen visual de 32 tokens que el LLM consume. 188M de parámetros en total. Entrenado con objetivos contrastivos, de emparejamiento y generativos antes de tocar siquiera el LLM.

## El concepto

### consultas aprendibles

El truco central del Q-Former: en lugar de dejar que los tokens de texto del LLM atiendan a los parches de la imagen, introduce un nuevo conjunto de 32 vectores de consulta aprendibles `Q` y deja que *ellos* atiendan a los parches de la imagen. Las consultas son parámetros del modelo — se aprenden durante el entrenamiento y las mismas 32 consultas se usan para cada imagen.

Tras la cross-attention, cada consulta contiene un resumen comprimido de la imagen — "describe el objeto principal", "describe el fondo", "cuenta los objetos", etc. Las consultas no se especializan literalmente en etiquetas semánticas; aprenden la codificación que haga caer las pérdidas posteriores.

### Arquitectura

El Q-Former es un transformer pequeño (12 capas, ~100M de parámetros) con dos caminos:

1. Camino de consultas: 32 vectores de consulta pasan por self-attention (entre ellos), luego por cross-attention sobre los tokens de parche del ViT congelado, y luego por la FFN.
2. Camino de texto: un codificador de texto tipo BERT comparte los pesos de self-attention y FFN con el camino de consultas. La cross-attention está deshabilitada para el camino de texto.

Durante el entrenamiento ambos caminos se ejecutan. Las consultas y el texto interactúan a través de la self-attention compartida, lo que significa que las consultas pueden condicionarse al texto en las tareas que lo necesitan (ITM, ITG). En inferencia, para el traspaso al VLM, solo fluyen las consultas, produciendo 32 tokens visuales.

### Entrenamiento en dos etapas

BLIP-2 preentrena en dos etapas:

Etapa 1: aprendizaje de representación (sin LLM). Tres pérdidas:
- ITC (contraste imagen-texto): contraste estilo CLIP entre los tokens de consulta agregados (pooled) y el token CLS del texto.
- ITM (emparejamiento imagen-texto): clasificador binario — ¿es este par imagen-texto una coincidencia? Con minado de negativos difíciles.
- ITG (generación de texto anclada en la imagen): cabeza de LM causal sobre el texto, condicionada a las consultas. Obliga a las consultas a codificar contenido generable por texto.

Solo se entrena el Q-Former. El ViT está congelado. Sin LLM de por medio.

Etapa 2: aprendizaje generativo. Se conecta un LLM congelado (OPT-2.7B o Flan-T5-XL, etc.). Se proyectan las 32 salidas de las consultas a la dim de embedding del LLM mediante una capa lineal pequeña. Se anteponen al prompt de texto. Se entrena solo la proyección lineal y el Q-Former con la pérdida de LM sobre la secuencia concatenada prompt + imagen + descripción.

Tras la etapa 2, el Q-Former + proyección es el adaptador visual completo. En inferencia: imagen → ViT → Q-Former → proyección lineal → antepuesta al texto → el LLM congelado emite la salida.

### Economía de parámetros

BLIP-2 con ViT-g/14 (1.1B, congelado) + OPT-6.7B (6.7B, congelado) + Q-Former (188M, entrenado) = 8B en total, 188M entrenados. El Q-Former por sí solo es ~2.4% de los parámetros del stack completo. El coste de entrenamiento lo refleja: días en un puñado de A100 frente a semanas para el extremo a extremo.

Calidad: BLIP-2 iguala o supera a Flamingo-80B en VQA zero-shot siendo 50 veces más pequeño. El puente funciona.

### InstructBLIP y el Q-Former consciente de instrucciones

InstructBLIP (2023) extiende el Q-Former con una entrada adicional: el texto de la instrucción. En el momento de la cross-attention, las consultas tienen acceso tanto a los parches de la imagen como a la instrucción. Las consultas pueden especializarse por instrucción ("cuenta los coches", "describe el ambiente") en lugar de aprender un único resumen fijo. Ganancias de benchmark en tareas held-out.

### MiniGPT-4 y el enfoque de solo proyector

MiniGPT-4 mantuvo el Q-Former pero entrenó solo la proyección lineal de salida, congelando todo lo demás. Barato, pero el coste es la calidad — las consultas eran las de BLIP-2, no las tuyas. Bueno para iterar rápido, no la mejor arquitectura.

### Por qué LLaVA eligió lo más simple

LLaVA (2023, Lección 12.05) reemplazó el Q-Former con un MLP simple de 2 capas que proyecta cada token de parche del ViT al espacio del LLM — 576 tokens por imagen para una rejilla 24x24, todos alimentados al LLM. Peor compresión, pero deja que el LLM atienda sobre los parches crudos. En su momento esto fue controvertido; hacia finales de 2023 ya dominaba, porque los datos de instrucción visual (LLaVA-Instruct-150k) demostraron que el MLP podía entrenarse para preservar suficiente señal. La contrapartida: el contexto de LLaVA se llena más rápido, pero escala de forma natural a multi-imagen y video.

Para 2026 el campo se había dividido: el Q-Former sobrevive donde importa el presupuesto de tokens (video largo, muchas imágenes); el proyector MLP domina donde la prioridad es la calidad bruta por token.

### Gated cross-attention: Flamingo, el ancestro

Flamingo (Lección 12.04) precedió a BLIP-2 y usó la misma idea de cross-attention, pero en cada capa del LLM congelado, no como un puente único. BLIP-2 demostró que puedes comprimir solo en la capa de entrada y aun así funcionar. Gemini e Idefics combinan ambos: tokens de entrada intercalados más gated cross-attention opcional para few-shot en contexto.

### Los descendientes de 2026

- Q-Former: BLIP-2, InstructBLIP, MiniGPT-4 y la mayoría de los modelos de video-lenguaje, por razones de presupuesto de tokens.
- Perceiver resampler: la variante de Flamingo (Lección 12.04); familia Idefics, Eagle, OmniMAE.
- Proyector MLP: LLaVA, LLaVA-NeXT, LLaVA-OneVision, Cambrian-1.
- Attention pool: VILA, PaliGemma.

Las cuatro opciones son válidas. La pregunta decisiva es si tu restricción es el presupuesto de tokens o la calidad por token.

```figure
modality-projection
```

## Úsalo

`code/main.py` construye una cross-attention estilo Q-Former con stdlib:

1. Simula 256 tokens de parche de imagen (dim 128).
2. Instancia 32 consultas aprendibles (dim 128).
3. Ejecuta cross-attention de producto punto escalado (Q de las consultas, K/V de los parches).
4. Proyecta a la dim del LLM (512) mediante una capa lineal.
5. Produce los 32 tokens visuales listos para el LLM.

Toda la matemática en Python puro (bucles anidados sobre vectores). De juguete, pero con las formas correctas. La matriz de pesos de atención se imprime para que veas de qué parches tomó cada consulta.

## Lánzalo

Esta lección produce `outputs/skill-modality-bridge-picker.md`. Dada una configuración objetivo de VLM (conteo de tokens del codificador de visión, presupuesto de contexto del LLM, restricciones de despliegue, objetivo de calidad), recomienda Q-Former vs MLP vs Perceiver resampler con una justificación breve y una estimación de conteo de parámetros para cada puente.

## Ejercicios

1. Implementa el bloque de cross-attention en PyTorch. Verifica que con 32 consultas y 256 keys/values, la matriz de pesos de atención es de 32 x 256 y cada fila suma 1 tras el softmax.

2. En la etapa 1 de BLIP-2 el Q-Former ejecuta tres pérdidas simultáneamente: ITC, ITM, ITG. Escribe la firma forward de cada una en pseudocódigo. ¿Cuál requiere que el camino del codificador de texto esté activo?

3. Compara conteos de parámetros: Q-Former (12 capas, 768 ocultas) vs un proyector MLP de 2 capas (1408 → 4096, dos capas). ¿A partir de qué escala de LLM se amortiza el coste de 188M del Q-Former en eficiencia de entrenamiento?

4. Lee la Sección 3.2 del paper de BLIP-2 (arXiv:2301.12597) sobre cómo se inicializa el Q-Former. Explica por qué inicializar desde BERT-base (en lugar de aleatorio) acelera la convergencia.

5. Para un video de 10 minutos a 1 FPS muestreado a 60 frames, calcula el coste de tokens por frame de (Q-Former → 32 tokens/frame) vs (proyector MLP → 576 tokens/frame). ¿Cuántos frames cabe cada puente en una ventana de contexto de 128k tokens del LLM antes de que quede algún espacio para el texto del prompt?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|
| Q-Former | "Querying transformer" | Pequeño transformer con 32 vectores de consulta aprendibles que hacen cross-attention sobre features congeladas del ViT |
| Consultas aprendibles | "Soft prompt para visión" | Un conjunto fijo de parámetros que actúan como lado de consulta (query) de la cross-attention; se aprenden por modelo y se comparten en todas las entradas |
| Cross-attention | "Q de aquí, K/V de allá" | Atención en la que query, key y value provienen de fuentes distintas; cómo las consultas extraen de los parches del ViT |
| ITC | "Contraste imagen-texto" | Pérdida estilo CLIP aplicada a las consultas agregadas (pooled) del Q-Former frente al CLS del texto |
| ITM | "Emparejamiento imagen-texto" | Clasificador binario sobre pares minados con negativos difíciles; obliga a las consultas a discriminar desajustes finos |
| ITG | "Generación de texto anclada en la imagen" | Pérdida de LM causal donde el texto se genera condicionado a las consultas; obliga a las consultas a codificar contenido decodificable por texto |
| Preentrenamiento en dos etapas | "Primero representación, luego generativo" | La etapa 1 entrena solo el Q-Former (ITC/ITM/ITG); la etapa 2 conecta un LLM congelado y entrena solo la proyección + el Q-Former |
| Backbone congelado | "No hacer finetuning" | Los pesos del codificador de visión y del LLM quedan fijos; solo se entrena el puente |
| Cabeza de proyección | "Lineal a la dim del LLM" | Última capa lineal que mapea la salida del Q-Former a la dimensión de embedding del LLM |
| Perceiver resampler | "La versión de Flamingo" | Cross-attention similar con consultas aprendibles; Flamingo lo ejecuta una vez por imagen para producir latentes fijos y luego los lee mediante gated cross-attention en cada capa del LLM |

## Lecturas adicionales

- [Li et al. — BLIP-2 (arXiv:2301.12597)](https://arxiv.org/abs/2301.12597) — el artículo central.
- [Li et al. — BLIP (arXiv:2201.12086)](https://arxiv.org/abs/2201.12086) — el predecesor con el trío ITC/ITM/ITG.
- [Li et al. — ALBEF (arXiv:2107.07651)](https://arxiv.org/abs/2107.07651) — "align before fuse" — el ancestro conceptual del entrenamiento de la etapa 1.
- [Dai et al. — InstructBLIP (arXiv:2305.06500)](https://arxiv.org/abs/2305.06500) — Q-Former consciente de instrucciones.
- [Zhu et al. — MiniGPT-4 (arXiv:2304.10592)](https://arxiv.org/abs/2304.10592) — enfoque de solo proyector.
- [Jaegle et al. — Perceiver IO (arXiv:2107.14795)](https://arxiv.org/abs/2107.14795) — arquitectura general para cross-attention con consultas aprendibles.