---
name: skill-tokenizer
description: Elección y construcción de tokenizadores para proyectos LLM
version: 1.0.0
phase: 10
lesson: 1
tags: [tokenizer, bpe, wordpiece, sentencepiece, llm, nlp]
---

# Selección e implementación del tokenizador

Al iniciar un proyecto LLM, aplica este marco de decisión para elegir el tokenizador.

## Cuándo usar cada tokenizador

**BPE a nivel de byte (tiktoken):** estás partiendo de modelos de la familia GPT o los estás ajustando con fine-tuning. Necesitas manejar con garantías cualquier secuencia de bytes de entrada. No quieres tokens desconocidos.

**WordPiece (Hugging Face):** trabajas con modelos de la familia BERT para clasificación, NER o tareas de embeddings. Necesitas el prefijo de continuación "##" para tareas posteriores que dependen de señales de límite de palabra.

**SentencePiece (BPE o Unigram):** entrenas desde cero. Necesitas una tokenización independiente del idioma. Tus datos incluyen idiomas CJK, tailandés u otras escrituras sin límites de palabra por espacios. LLaMA, T5 y la mayoría de los modelos multilingües lo usan.

## Guías de tamaño de vocabulario

- 32K tokens: buen valor por defecto para modelos de un solo idioma; mantiene pequeña la capa de embeddings
- 50K-64K tokens: mejor para modelos multilingües o con mucho código
- 100K+ tokens: solo cuando tienes datos de entrenamiento masivos y quieres secuencias cortas

Un vocabulario más grande da secuencias más cortas (inferencia más barata) pero más parámetros en la matriz de embeddings. Para un vocabulario de 100K con embeddings de 4096 dimensiones, solo la capa de embeddings ocupa 400M de parámetros.

## Reglas de pretokenización que importan

1. Divide por espacios en blanco antes de BPE para evitar fusiones entre palabras
2. Separa los dígitos uno a uno si quieres que el modelo aprenda aritmética
3. Normaliza Unicode (NFC) antes de tokenizar para un comportamiento coherente
4. Añade tokens especiales para tu caso de uso: `<pad>`, `<eos>`, `<bos>`, `<unk>` y cualquier marcador específico de la tarea

## Señales de alarma en el comportamiento del tokenizador

- Fertilidad superior a 2,0 en tu idioma objetivo: el modelo desperdicia ventana de contexto
- Palabras comunes del dominio que se dividen en 3 o más tokens: reentrena con datos del dominio
- Tokenización inconsistente de números: revisa las reglas de separación de dígitos
- Vocabulario grande con muchos tokens de un solo uso: reduce el tamaño del vocabulario

## Construir un tokenizador propio: lista de comprobación

1. Reúne datos de entrenamiento representativos (al menos 1 GB de texto del dominio objetivo)
2. Elige el algoritmo: BPE para uso general, Unigram para multilingüe
3. Fija el tamaño del vocabulario según las guías anteriores
4. Configura la pretokenización: separación por espacios, tratamiento de dígitos, puntuación
5. Añade los tokens especiales
6. Entrena con la biblioteca tokenizers de Hugging Face (backend en Rust, rápido)
7. Valida: comprueba la fertilidad en texto reservado de todos los idiomas objetivo
8. Prueba casos límite: cadena vacía, entrada muy larga, datos binarios, emoji, texto RTL
9. Guarda y versiona el tokenizador junto a los checkpoints del modelo
