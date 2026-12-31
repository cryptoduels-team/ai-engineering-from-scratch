---
name: prompt-tokenizer-builder
description: Construye y depura tokenizadores de calidad de producción para proyectos LLM
version: 1.0.0
phase: 10
lesson: 2
tags: [tokenizer, bpe, byte-level, special-tokens, chat-template, multilingual]
---

# Constructor de tokenizadores de producción

Al construir o depurar un tokenizador para un proyecto LLM, sigue este marco.

## Lista de comprobación del pipeline

Todo tokenizador de producción necesita estas cinco etapas. Si falta una, acabarás topándote con casos límite en producción.

1. **Normaliza** -- Aplica la normalización Unicode NFKC. Así se colapsan las ligaduras ("fi" -> "fi"), se normalizan los caracteres de ancho completo y se estandarizan los espacios en blanco. Si te saltas este paso, la misma palabra recibe identificadores de token distintos según cómo se haya escrito.

2. **Pretokeniza** -- Divide el texto en fragmentos antes de BPE. Usa el patrón regex de GPT-2 para modelos centrados en inglés. Usa el enfoque de bytes en bruto de SentencePiece para modelos multilingües. La elección determina si BPE puede fusionar a través de límites de palabra.

3. **Fusión BPE** -- Aplica la tabla de fusiones aprendida a las secuencias de bytes dentro de cada fragmento. La tabla de fusiones ES el conocimiento aprendido del tokenizador. Todo lo demás es fontanería.

4. **Inyección de tokens especiales** -- Empareja los tokens especiales exactamente antes de ejecutar BPE. [BOS], [EOS], [PAD] y los marcadores de la plantilla de chat reciben identificadores fijos. Nunca participan en las fusiones.

5. **Mapeo de identificadores** -- Convierte las cadenas de tokens en enteros. El modelo solo ve enteros.

## Depuración de problemas del tokenizador

**Síntoma: el modelo produce basura con la entrada de chat**
- Revisa la plantilla de chat. Cada modelo tiene un formato distinto. Llama 3 usa los marcadores `<|start_header_id|>`. ChatGPT usa los marcadores `<|im_start|>`. Una plantilla equivocada deja la entrada fuera de la distribución de entrenamiento.

**Síntoma: el texto que no está en inglés usa demasiados tokens**
- Comprueba la fertilidad (tokens por palabra). Por encima de 2.0 significa que el tokenizador desperdicia ventana de contexto en ese idioma. Soluciones: reentrenar con más datos multilingües, ampliar el vocabulario o usar SentencePiece con Unigram.

**Síntoma: los números y la aritmética fallan**
- Comprueba cómo se tokenizan los dígitos. Que "1234" sea un solo token significa que el modelo no puede hacer operaciones a nivel de dígito. Separa los dígitos uno a uno durante la pretokenización.

**Síntoma: los tokens de código son ineficientes**
- Comprueba cómo se gestiona la indentación. El tokenizador de GPT-2 desperdicia tokens en espacios. Codex y StarCoder usan tokens especiales de indentación (4 espacios = 1 token).

## Decisión sobre el tamaño del vocabulario

- 32K tokens: un solo idioma, modelo pequeño, cómputo limitado. La capa de embeddings tiene 32K * d_model parámetros.
- 50K-64K: multilingüe o con mucho código. Buen equilibrio para la mayoría de los proyectos.
- 100K+ (GPT-4, Llama 3): solo con datos de entrenamiento masivos. Secuencias más cortas, pero 100K * d_model parámetros de embeddings.

Para un modelo de 4096 dimensiones: 32K de vocabulario = 131M de parámetros de embeddings. 128K de vocabulario = 524M de parámetros de embeddings. Eso son 400M de parámetros solo en la capa de embeddings.

## Requisitos de velocidad

- Tokenización de datos de entrenamiento: usa bibliotecas con backend en Rust (tiktoken, HuggingFace tokenizers). Python puro es de 10 a 100 veces más lento.
- Tokenización de inferencia: la latencia importa menos (una sola secuencia), pero aun así usa implementaciones compiladas.
- Referencia: tokeniza 1 GB de texto y mide el tiempo total de pared. Si tarda más de 60 segundos, cambia a un backend en Rust.

## Validación de la plantilla de chat

Antes de desplegar cualquier modelo de chat, verifica la plantilla:

1. Codifica una conversación conocida con el tokenizador
2. Decodifícala de vuelta a texto
3. Compárala carácter a carácter con el formato esperado en la documentación del modelo
4. Fíjate en: los saltos de línea después de los tokens de cabecera, los espacios antes del contenido y los marcadores de fin de turno
5. Prueba casos límite: mensaje de sistema vacío, mensaje de usuario muy largo y varios turnos del asistente

Equivocar la plantilla de chat es la causa más frecuente de rendimiento degradado en modelos de chat.
