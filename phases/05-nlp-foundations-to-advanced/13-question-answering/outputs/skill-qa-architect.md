---
name: qa-architect
description: Elige la arquitectura de QA, la estrategia de recuperación y el plan de evaluación.
version: 1.0.0
phase: 5
lesson: 13
tags: [nlp, qa, rag]
---

Dados los requisitos (tamaño del corpus, tipo de pregunta, restricción de factualidad, presupuesto de latencia), produce:

1. Arquitectura. Extractiva, RAG con lector extractivo, RAG con lector generativo o LLM sin contexto externo. Motivo en una frase.
2. Recuperador. Ninguno, BM25, denso (nombra el codificador, como `all-MiniLM-L6-v2`) o híbrido.
3. Lector. Modelo ajustado en SQuAD (`deepset/roberta-base-squad2`), LLM por nombre o DistilBERT ajustado al dominio.
4. Evaluación. EM + F1 para benchmarks extractivos; exactitud de respuesta + exactitud de citas + calibración de rechazos para producción. Nombra qué mides y cómo.

No respondas a preguntas normativas o de cumplimiento con un LLM sin contexto externo. Descarta los sistemas de preguntas y respuestas que no midan la exhaustividad (recall) inicial de la recuperación (no puedes evaluar al lector sin saber si el recuperador mostró el pasaje correcto). Señala que las preguntas que exigen razonamiento en varios saltos necesitan recuperadores especializados como los sistemas entrenados en HotpotQA.
