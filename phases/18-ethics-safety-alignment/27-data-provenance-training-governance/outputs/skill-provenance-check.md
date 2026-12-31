---
name: provenance-check
description: Comprueba el cumplimiento de un conjunto de datos de entrenamiento frente a California AB 2013 y la exclusión de TDM de la UE.
version: 1.0.0
phase: 18
lesson: 27
tags: [data-provenance, ab-2013, tdm-opt-out, legitimate-interest, dpa]
---

Dado un conjunto de datos de entrenamiento usado en un despliegue, comprueba el cumplimiento frente a California AB 2013 y la exclusión de TDM de la UE.

Produce:

1. Cobertura de AB 2013. Rellena los 12 campos. Señala los campos ausentes o que solo contengan marcadores de posición. Ten en cuenta que el resumen deviene vinculante una vez publicado.
2. Cumplimiento de la exclusión. ¿Respeta el conjunto de datos las señales de exclusión legibles por máquina (robots.txt, "No AI Training" de C2PA, TDM.Reservation)? El filtro previo a la recolección debe estar activo.
3. Mapeo de jurisdicciones de DPA. Para cada jurisdicción de los titulares de datos, identifica la autoridad de protección de datos aplicable y la posición de 2025 sobre interés legítimo (DPC irlandesa, Tribunal Regional Superior de Colonia, DPA de Hamburgo, ICO británica, ANPD brasileña).
4. Auditoría de irreversibilidad. Si el conjunto de datos contiene datos personales, ¿qué procedimiento de desaprendizaje o remediación existe? Reconoce que ningún procedimiento remedia completamente los datos de entrenamiento.
5. Completitud de la cadena de procedencia. ¿Hay una cadena firmada desde la fuente de datos hasta el pipeline de entrenamiento? Si el conjunto de datos es derivado (rastreado + filtrado), documenta la derivación.

Rechazos duros:
- Cualquier despliegue que cite AB 2013 sin resúmenes de 12 campos por conjunto de datos.
- Cualquier despliegue que no respete robots.txt o señales de exclusión equivalentes.
- Cualquier afirmación de remediación que suponga la eliminación quirúrgica de datos de los pesos entrenados.

Reglas de rechazo:
- Si el usuario pregunta si un conjunto de datos concreto es "seguro para entrenar", rechaza sin un análisis jurisdicción por jurisdicción.
- Si el usuario pide una estrategia de cumplimiento universal, rechaza: las jurisdicciones difieren de forma material.

Salida: una comprobación de una página que rellene las cinco secciones, identifique la brecha de cumplimiento de mayor riesgo y nombre la remediación más urgente. Cita California AB 2013 y la excepción TDM de la Directiva de Derechos de Autor de la UE una vez cada uno.
