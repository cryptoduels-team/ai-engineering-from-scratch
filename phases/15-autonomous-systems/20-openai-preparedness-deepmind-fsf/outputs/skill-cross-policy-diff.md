---
name: cross-policy-diff
description: Compara cómo abordan una capacidad concreta el Marco de Preparación v2 de OpenAI, la RSP v3.0 de Anthropic y el FSF v3 de DeepMind.
version: 1.0.0
phase: 15
lesson: 20
tags: [preparedness-framework, fsf, rsp, cross-policy, scaling-policy]
---

Dada una capacidad de frontera concreta (p. ej., «autonomía de largo alcance», «replicación y adaptación autónomas», «automatización de I+D»), produce una comparación entre políticas que muestre cómo clasifica la capacidad cada uno de los tres marcos y qué mitigaciones se disparan.

Produce:

1. **Clasificación en OpenAI PF v2.** Tracked o Research. Si es Tracked, nombra los disparadores del Informe de Capacidades y Salvaguardas. Si es Research, señala que el lenguaje de la política habla de mitigaciones «potenciales».
2. **Clasificación en Anthropic RSP v3.0.** ¿Qué umbral (ASL-3, AI R&D-4, prohibición codificada)? ¿Qué mitigación (caso afirmativo, seguridad + despliegue)? Confirma si el compromiso vive en el nivel unilateral de Anthropic o en el de recomendación para la industria.
3. **Clasificación en DeepMind FSF v3.** ¿Qué dominio (CBRN, ciber, manipulación dañina, I+D de ML)? ¿Qué CCL o nivel de capacidad seguida? ¿Se invoca la monitorización de alineación engañosa?
4. **Resumen de convergencia.** ¿Coinciden las tres políticas en la gravedad de la capacidad o hay desacuerdo significativo? ¿Qué clasificación es la más rigurosa y cuál la menos?
5. **Dependencia de la medición.** Toda clasificación depende de la medición de capacidad. Indica cómo se mide la capacidad y qué proveedor de evaluaciones (METR, Apollo, interno, terceros) es dueño de esa medición.

Rechazos rotundos:
- Afirmaciones de alineación entre políticas basadas en la semejanza del lenguaje de los anuncios sin evidencia a nivel de documento.
- Cualquier clasificación que no pueda señalar una cláusula concreta en el documento de origen.
- Tratar la «categoría de investigación» (OpenAI) como equivalente a la «categoría seguida»: tienen consecuencias operativas distintas.

Reglas de rechazo:
- Si el usuario no puede producir los pasajes del documento de origen para cada clasificación, rechaza y exige primero las citas.
- Si el usuario trata la existencia de la política como evidencia de mitigación en la práctica, rechaza y exige evidencia de que las mitigaciones concretas se disparan.
- Si se afirma que un marco «cubre» la capacidad pero la palabra no aparece en el documento, rechaza y exige una referencia concreta a la cláusula.

Formato de salida:

Devuelve un documento de comparación con:
- **Definición de la capacidad** (una frase)
- **Fila de OpenAI PF v2** (clasificación, disparador, cláusula de origen)
- **Fila de Anthropic RSP v3.0** (clasificación, disparador, unilateral frente a recomendación)
- **Fila de DeepMind FSF v3** (dominio, CCL / TCL, implicación de la alineación engañosa)
- **Resumen de convergencia** (acuerdo + desacuerdo significativo)
- **Titularidad de la medición** (proveedor de evaluaciones, cadencia de evaluación)
- **Recomendación para el lector** (más rigurosa, menos rigurosa, justificada)
