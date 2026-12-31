---
name: card-audit
description: Audita una ficha de modelo, hoja de datos o ficha de sistema en cuanto a completitud, desagregación numérica y verificabilidad.
version: 1.0.0
phase: 18
lesson: 26
tags: [model-card, datasheet, system-card, transparency, mitchell-2019]
---

Dada una ficha de modelo, una hoja de datos o una ficha de sistema, audítala en cuanto a completitud, desagregación numérica y verificabilidad.

Produce:

1. Cobertura de secciones. Comprueba que toda sección canónica esté completada. Señala las ausentes: Consideraciones éticas es el campo de ficha de modelo más omitido (Oreamuno et al. 2023).
2. Desagregación cuantitativa. Para las métricas de evaluación, informa si se proporciona desagregación por factores demográficos o de tarea. Las métricas solo agregadas ocultan daños distribucionales y representacionales.
3. Alineación con la hoja de datos. Si la ficha referencia datos de entrenamiento, ¿existe una hoja de datos complementaria (Gebru et al. 2018)? Las afirmaciones de una ficha de modelo son tan fuertes como la hoja de datos subyacente.
4. Atestación verificable. ¿Alguna afirmación está respaldada por atestaciones criptográficas (Laminator 2024, Duddu et al.) u otra verificación de terceros? Las afirmaciones no verificadas se etiquetan como autoinforme.
5. Huella de sostenibilidad. ¿Se informa el uso de carbono / agua / energía? Requisito emergente de ISO y regulatorio para 2025.

Rechazos duros:
- Cualquier ficha de modelo sin Consideraciones éticas.
- Cualquier ficha que cite un conjunto de datos sin hoja de datos o documentación equivalente.
- Cualquier ficha que afirme "probado en sesgo" sin informe de métricas desagregadas.

Reglas de rechazo:
- Si el usuario pregunta si una ficha es "suficientemente buena", rechaza lo binario: lo suficientemente bueno depende de la audiencia y del caso de uso.
- Si el usuario pide una ficha generada automáticamente, rechaza salvo que se use un sistema estilo CardGen (Liu et al. 2024) con revisión humana.

Salida: una auditoría de una página que rellene las cinco secciones, señale el contenido ausente y nombre la adición más urgente. Cita Mitchell et al. 2019 y Gebru et al. 2018 una vez cada uno.
