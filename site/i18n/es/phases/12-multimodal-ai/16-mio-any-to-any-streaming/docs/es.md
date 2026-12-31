# MIO y modelos multimodales en streaming any-to-any

> GPT-4o ofrece un producto que la mayoría de los modelos abiertos no pueden replicar: un agente que escucha la voz, ve el vídeo y responde hablando en tiempo real. La respuesta del ecosistema abierto hacia finales de 2024 fue MIO (Wang et al., septiembre de 2024). MIO tokeniza texto, imagen, voz y música, entrena un único transformer causal sobre las secuencias entrelazadas y genera de cualquier modalidad a cualquier modalidad. AnyGPT (Zhan et al., febrero de 2024) fue la prueba de concepto; MIO es el escalado; Unified-IO 2 (Allen AI, diciembre de 2023) es el primo con grounding de visión + acción. Esta lección analiza el patrón any-to-any — cuatro tokenizadores, un transformer, decodificación apta para streaming.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, asignador de tokens de cuatro modalidades + bucle de decodificación en streaming)
**Prerrequisitos:** Fase 12 · 11 (Chameleon), Fase 6 (Voz y audio)
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Diseñar un vocabulario compartido que aloje tokens de texto, imagen, voz y música sin colisiones.
- Comparar SEED-Tokenizer (imágenes) y SpeechTokenizer residual-VQ (voz) en sus compromisos de compresión + reconstrucción.
- Explicar el currículo de cuatro etapas que construye la generación any-to-any.
- Nombrar las tres recetas abiertas any-to-any y sus principales compromisos: MIO, AnyGPT, Unified-IO 2.

## El problema

Un modelo multimodal unificado es fácil de proclamar y difícil de construir a escala. La mayoría de los sistemas "any-to-any" hasta 2024 eran pipelines: modelo de visión → representación de texto → modelo de voz → audio. Cada salto pierde información, añade latencia y complica el entrenamiento. El vídeo de demostración de GPT-4o mostró una alternativa de modelo único con respuesta en menos de un segundo; los sistemas abiertos llegaron meses después.

Los desafíos de ingeniería:

- Los tokenizadores deben existir para cada modalidad, comprimir lo bastante bien para permitir la reconstrucción y producir tokens a tasas que el transformer pueda consumir.
- Un único vocabulario debe asignar espacio para texto (32k+), imagen (8k+), voz (4k+) y música (8k+). Más de cincuenta mil entradas como mínimo.
- Los datos de entrenamiento deben cubrir cada par entrada-salida (texto→imagen, imagen→voz, voz→imagen, etc.) o el modelo debe componer.
- La inferencia debe emitir en streaming los tokens de salida con la rapidez suficiente para una latencia conversacional (<500ms de time-to-first-audio-byte).

## El concepto

### Cuatro tokenizadores para cuatro modalidades

La pila de tokenizadores de MIO:

- Texto: BPE estándar, vocabulario ~32000.
- Imagen: SEED-Tokenizer (2023), un tokenizador de imagen discreto con un codebook de 8192 entradas que emite 32 tokens por imagen.
- Voz: SpeechTokenizer residual-VQ (2023), que codifica una forma de onda de 16kHz en 8 codebooks jerárquicos; el primer nivel es contenido grueso, los niveles posteriores añaden prosodia e identidad del hablante. MIO conserva el nivel de contenido más los tres primeros niveles de timbre, 1024 códigos cada uno, de modo que quedan 4096 IDs de voz.
- Música: un residual-VQ similar (la familia MusicGen / Encodec de Meta), 4-8 codebooks. MIO en sí no incluye un tokenizador de música (su cuarta modalidad es vídeo, como fotogramas que pasan por el tokenizador de imagen); el juguete de esta lección añade música para mostrar cómo una modalidad nueva reclama un rango de IDs.

Cada modalidad produce tokens enteros. Los tokens reciben rangos de ID disjuntos en el vocabulario compartido:

```
text:   0..31999
image:  32000..40191  (8192 image tokens)
speech: 40192..44287  (4 codebooks x 1024 speech tokens)
music:  44288..52479  (8192 music tokens, the toy's extension)
sep:    52480..52485  (<image>, <speech>, <music>, </...>)
```

Total: vocabulario de ~52k. El embedding de entrada y la proyección de salida lo cubren en su totalidad.

### Decodificación en streaming

La generación de voz usa residual-VQ. El transformer predice los tokens de voz base (capa 0); un cuantizador residual decodificado en paralelo predice las capas posteriores. Cada token de capa 0 equivale aproximadamente a 50ms de audio a 16kHz.

El patrón de streaming:

1. El usuario habla al micrófono; el tokenizador de audio en tiempo real emite tokens de voz cada 50ms.
2. MIO consume los tokens a medida que llegan (prefill del prompt + forward incremental).
3. Los tokens de salida salen en streaming según se generan; un decodificador de voz en paralelo los convierte en muestras de audio con ~50-150ms de latencia.
4. Time-to-first-audio-byte: el artículo de MIO no informa ninguna cifra de latencia. El presupuesto de más abajo sitúa este diseño en unos 300ms como mejor caso, frente a los ~250ms de GPT-4o.

Mini-Omni (arXiv:2408.16725), GLM-4-Voice (arXiv:2412.02612) y Moshi (arXiv:2410.00037) son diseños complementarios de LLM de voz en streaming. Moshi en particular logra una latencia de ida y vuelta de 160ms en una sola GPU.

### Currículo de cuatro etapas

El currículo de entrenamiento de MIO:

1. Etapa 1 — alineación. Corpus a gran escala de pares de modalidades: texto-imagen, texto-voz, texto-música. Cada par usa su propio segmento del vocabulario de tokens. Entrena el vocabulario compartido.
2. Etapa 2 — entrelazado. Documentos multi-modalidad entrelazados (blogs con imágenes + vídeo, podcasts con transcripciones, etc.). Entrena el contexto cruzado entre modalidades.
3. Etapa 3 — mejora de voz. Datos de audio adicionales para elevar la calidad de la voz sin perder la capacidad en texto.
4. Etapa 4 — SFT. Ajuste por instrucciones entre modalidades: VQA, captioning, narración, diálogo de voz a voz.

Omitir una etapa degrada capacidades específicas: si se salta la etapa 2, el modelo pierde el contexto entre modalidades; si se salta la etapa 3, la voz es deficiente.

### Chain-of-visual-thought

MIO introduce chain-of-visual-thought: el modelo emite tokens de imagen intermedios como paso de razonamiento. Para "¿está el gato trepando a un árbol?" el modelo:

1. Emite `<image>` tokens que renderizan la escena (a partir de la imagen de entrada o de un boceto).
2. Emite texto que analiza el boceto.
3. Emite la respuesta final.

La imagen intermedia renderizada sirve de scratchpad. Los resultados en benchmarks mejoran en tareas de razonamiento espacial. La idea refleja chain-of-thought para el razonamiento textual.

### Competidores en any-to-any

- AnyGPT (arXiv:2402.12226): 4 modalidades (texto, imagen, voz, música), diseño similar.
- Unified-IO 2 (arXiv:2312.17172): añade salidas de acciones de visión, profundidad, normales. Más diversidad de tareas, menor escala.
- NExT-GPT (arXiv:2309.05519): LLM + decodificadores de difusión específicos por modalidad. No es un enfoque de modelo único.
- CoDi (arXiv:2305.11846): difusión componible; any-to-any mediante un espacio latente compartido.

MIO es el más cercano a un any-to-any puramente por tokens. AnyGPT es su antepasado conceptual.

### Presupuesto de latencia

Para un producto conversacional, la latencia de cada componente importa:

- Del micrófono a los tokens de audio: ~50ms.
- Prefill (tokens de audio + historial): ~100ms en un modelo 8B.
- Primer token de salida: ~50ms.
- Residual-VQ en paralelo + decodificador de voz: ~100-150ms.

Time-to-first-audio-byte total: ~300ms como mínimo. GPT-4o afirma ~250ms. Moshi afirma 160ms. Ni MIO ni AnyGPT publican una cifra medida, así que trata este presupuesto como una estimación, no como un benchmark.

### Por qué any-to-any sigue siendo difícil

Incluso en 2026, los modelos abiertos any-to-any van por detrás de los cerrados en dos ejes:

- Calidad de la voz. El tokenizador residual-VQ introduce pérdida; la voz conversacional suena robótica comparada con voces de nivel ElevenLabs.
- Razonamiento entre modalidades. Pedirle al modelo "canta sobre lo que ves" sigue fallando más a menudo que las tareas de visión pura.

Son problemas de investigación abiertos. Qwen3-Omni (Lección 12.20) es el intento abierto más avanzado de 2025.

```figure
any-to-any-stream
```

## Cómo usarlo

`code/main.py`:

- Define la asignación del vocabulario de cuatro modalidades y la imprime.
- Enruta una lista de entradas multimodales (texto, imagen, clip de audio, música) a través del enrutador de tokenizadores.
- Simula la decodificación en streaming de una respuesta de texto a voz llevando la cuenta de la latencia.
- Calcula el time-to-first-audio-byte esperado dadas las latencias de codificador, prefill y decodificador.

## Lánzalo

Esta lección produce `outputs/skill-any-to-any-pipeline-auditor.md`. Dada una especificación de producto conversacional (modalidades de entrada, modalidades de salida, objetivo de latencia), audita las decisiones de diseño de la familia MIO y calcula el presupuesto de latencia.

## Ejercicios

1. Tu producto acepta entrada de voz y devuelve salida de voz. ¿Cuál es el objetivo del presupuesto de latencia de extremo a extremo? Enumera los componentes que consumen tiempo.

2. SpeechTokenizer residual-VQ usa 8 codebooks. Propón por qué es necesaria la decodificación en paralelo de los niveles residuales (frente a la secuencial) y qué ahorro de latencia aporta.

3. Tu vocabulario tiene 32k de texto + 8k de imagen + 4k de voz. Añade 8k de música y ~10 separadores. ¿Cuál es el coste en parámetros de la matriz de embedding con dimensión oculta de 4096?

4. Chain-of-visual-thought emite una imagen intermedia. ¿Qué tipos de preguntas se benefician? ¿Qué tipos salen perjudicados por los tokens extra?

5. Lee Moshi (arXiv:2410.00037). Describe su técnica de "monólogo interno" y compárala con el chain-of-visual-thought de MIO.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Any-to-any | "Multimodal de entrada/salida" | Un modelo único que acepta y emite texto, imagen, voz y música en cualquier dirección |
| Residual-VQ | "Pila de tokenizadores de voz" | Tokenización multi-codebook donde cada capa añade información; la capa base es contenido, las capas posteriores son prosodia |
| SEED-Tokenizer | "Códigos de imagen" | Tokenizador de imagen discreto con un codebook de 8192 entradas y 32 tokens por imagen, usado por MIO |
| Chain-of-visual-thought | "Scratchpad visual" | El modelo genera una imagen intermedia como paso de razonamiento antes de su respuesta final |
| Time-to-first-audio-byte | "TTFAB" | Latencia desde la voz del usuario hasta la primera salida de audio; <500ms para una sensación conversacional |
| Currículo de cuatro etapas | "Receta de entrenamiento" | Alineación -> entrelazado -> mejora de voz -> SFT, en ese orden |

## Lecturas adicionales

- [Wang et al. — MIO (arXiv:2409.17692)](https://arxiv.org/abs/2409.17692)
- [Zhan et al. — AnyGPT (arXiv:2402.12226)](https://arxiv.org/abs/2402.12226)
- [Lu et al. — Unified-IO 2 (arXiv:2312.17172)](https://arxiv.org/abs/2312.17172)
- [Wu et al. — NExT-GPT (arXiv:2309.05519)](https://arxiv.org/abs/2309.05519)
- [Tang et al. — CoDi (arXiv:2305.11846)](https://arxiv.org/abs/2305.11846)