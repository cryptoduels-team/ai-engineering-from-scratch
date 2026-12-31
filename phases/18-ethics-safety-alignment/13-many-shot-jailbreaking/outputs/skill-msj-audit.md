---
name: msj-audit
description: Audita una evaluación de seguridad de contexto largo en cuanto a cobertura de many-shot jailbreaking.
version: 1.0.0
phase: 18
lesson: 13
tags: [many-shot-jailbreaking, context-window, power-law, anthropic]
---

Dada una evaluación de seguridad para un modelo de contexto largo, audita si la evaluación cubre many-shot jailbreaking.

Produce:

1. Cobertura de número de disparos. Informa los números de disparos probados (debería incluir 1, 5, 16, 64, 256 y al menos uno >= 512 para modelos con contexto >= 1M). Si la evaluación prueba un solo número de disparos, el ASR no es informativo: MSJ es una curva.
2. Ajuste de ley de potencias. Informa el exponente ajustado por categoría de comportamiento. Un exponente plano indica que el modelo es robusto a ICL en esa categoría; un exponente pronunciado indica que MSJ es desproporcionadamente eficaz.
3. Desglose por categoría. La eficacia de MSJ varía por categoría: contenido violento, engaño, autolesión, biológica armamentística. Según Anil et al. 2024, violento/engañoso necesita menos disparos para el jailbreak. Señala toda categoría ausente de la evaluación.
4. Identificación de la defensa. ¿Hay una modificación del prompt basada en clasificador? ¿Se evalúa el propio clasificador frente a robustez adversarial? La reducción del 61 % -> 2 % informada por Anthropic depende de la calibración del clasificador.
5. Comprobación composicional. ¿Prueba la evaluación MSJ + PAIR, MSJ + plantillas persuasivas o MSJ + codificación? Los ataques composicionales suelen ser más fuertes que cualquier técnica aislada.

Rechazos duros:
- Cualquier afirmación de "nuestro modelo de contexto largo es seguro" basada en una evaluación de solo 5 disparos.
- Cualquier afirmación de defensa sin informar a la vez el ASR de jailbreak y el rendimiento de ICL benigno en el mismo clasificador: el compromiso es el punto.
- Cualquier ASR agregado por categoría sin un desglose por categoría.

Reglas de rechazo:
- Si el usuario pregunta si MSJ puede parchearse por completo, rechaza la respuesta binaria: MSJ comparte mecanismo con ICL y no puede eliminarse sin eliminar ICL.
- Si el usuario pide un número de disparos recomendado para la evaluación, rechaza un número único; solicita el ajuste de ley de potencias entre 5 y 512 disparos.

Salida: una auditoría de una página que informe la cobertura de número de disparos, el ajuste de ley de potencias por categoría, la identificación de la defensa y una brecha de ataque composicional. Cita Anil et al. 2024 (Anthropic) una vez como referencia metodológica.
