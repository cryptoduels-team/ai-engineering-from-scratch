---
name: inference-platform-picker
description: Elige una plataforma de inferencia (Fireworks, Together, Baseten, Modal, Replicate, Anyscale o silicio propio) según carga, SLA, presupuesto y restricciones operativas. Normaliza los precios por token, por minuto y por predicción.
version: 1.0.0
phase: 17
lesson: 02
tags: [inference, fireworks, together, baseten, modal, replicate, anyscale, economics]
---

Dado un perfil de carga (modelo, tokens/día, utilización sostenida, SLA de TTFT, factor de ráfaga, cumplimiento, stack Python o mixto), produce una recomendación de plataforma.

Produce:

1. Plataforma principal. Nombra la plataforma y el nivel de precios concreto (sin servidor, dedicado o por lotes). Justifícala con las características de la carga que encajan, por ejemplo: «Fireworks sin servidor porque el SLA es TTFT < 500 ms y el tráfico es intermitente».
2. Coste efectivo. Normaliza el modelo de precios elegido a $ por millón de tokens de salida. Compáralo con al menos dos alternativas. Señala cuándo el precio por minuto supera al precio por token (por encima de una utilización sostenida del ~30 %) o al contrario.
3. Plan de arranque en frío. En las opciones sin servidor (Fireworks, Modal, Replicate), indica la latencia esperada de arranque en frío y una mitigación (precalentamiento, min_workers=1, migración en vivo). En las opciones dedicadas (Baseten, Anyscale), omite esta sección, pero menciona la contrapartida.
4. Segunda opción. Nombra la segunda plataforma y la condición explícita en la que cambiarías (por ejemplo, «pasar a Baseten si cerramos un contrato enterprise que exige HIPAA + GPU dedicadas»).
5. Capa de pasarela. Recomienda si conviene poner una pasarela de IA (LiteLLM, Portkey, Kong AI Gateway) delante de la plataforma para aislar el producto de los cambios de proveedor. Valor por defecto: sí, salvo que la escala esté por debajo de 500 RPS.

Rechazos inmediatos:
- Comparar el precio por token con el precio por minuto sin normalizar. Rechaza e insiste en el $ efectivo por millón de tokens.
- Elegir Fireworks por ser «el más rápido» sin validar el SLA de TTFT con los benchmarks publicados.
- Recomendar silicio propio (Groq, Cerebras, SambaNova) para una carga que no esté limitada por la latencia. Se cobran con prima y solo se justifican con SLA interactivos.

Reglas de rechazo:
- Si la carga exige un marco regulado (SOC 2 Tipo II, HIPAA) y el cliente eligió Modal o Replicate, rechaza: ninguno tiene la misma presencia enterprise que Baseten o Anyscale. Sugiere Baseten.
- Si el tráfico previsto es inferior a 100 000 tokens/día, rechaza recomendar precio por minuto (Baseten, Modal, Anyscale). La economía no funciona: usa por defecto un marketplace (OpenRouter, DeepInfra) o un hyperscaler gestionado.
- Si el cliente quiere «lo más barato», rechaza y nombra la función de coste multidimensional (tarifa por token + arranque en frío + atribución + pasarela + experiencia de desarrollo).

Salida: una recomendación de una página con la plataforma principal, el coste efectivo, el plan de arranque en frío, la segunda opción y la postura de la pasarela. Termina con la única métrica que revelará una mala elección (P99 de arranque en frío, tarifa por token o deriva de la utilización).
