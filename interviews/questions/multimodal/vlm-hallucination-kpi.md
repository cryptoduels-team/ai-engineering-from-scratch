---
id: vlm-hallucination-kpi
title: Monitor a deployed VLM for invented objects
card: multimodal
kind: design
level: 3
roles: [ai-evaluation-reliability-engineer, forward-deployed-ai-engineer, applied-ai-engineer]
rounds: [system-design, design-review]
tags: [hallucination, monitoring, cmer, production]
minutes: 15
lessons: [phases/04-computer-vision/25-vision-language-models]
manuals: []
practice: []
cheatsheet: [vlm-model-families, genai-observability]
related: [multimodal/spatial-reasoning-limit]
updated: 2026-11-03
---

Tu modelo vision-language en producción responde preguntas sobre fotos de producto. Los tickets de soporte dicen que inventa objetos y malinterpreta números, pero la puntuación del benchmark offline está bien. Diseña el monitoreo de producción y el plan de respuesta.

## Respuesta corta

Trata la alucinación como una métrica de producción, no como una propiedad del modelo. Puntúa cada respuesta con una tasa de error cross-modal: embebe la imagen y el texto generado con un checker contrastivo independiente, y marca las salidas donde la confianza del texto es alta pero la similitud imagen-texto es baja. Rastrea esa tasa por endpoint, por tipo de prompt y por cliente, alerta ante una subida, y enruta las respuestas marcadas a revisión humana en vez de al usuario. El equipo que introdujo la métrica recortó su tasa de alucinación en cerca de un 35 por ciento de este modo, sin cambio de modelo.

## Respuesta completa

### Por qué el benchmark no lo ve

Cerca del 12 por ciento de los pares de imagen y texto en datos de entrenamiento crawled describen cosas que no están completamente en la imagen. Un modelo entrenado con ellos aprende a decir cosas plausibles que la imagen no respalda, y los benchmarks construidos con el mismo tipo de datos premian la plausibilidad. En producción las entradas son tus fotos, tus preguntas y tus números, y esta falla es la dominante.

### La métrica

```python
def cross_modal_error_rate(image_emb, text_emb, text_confidence, sim_threshold=0.25, conf_threshold=0.8):
    image_emb = F.normalize(image_emb, dim=-1)
    text_emb = F.normalize(text_emb, dim=-1)
    sim = (image_emb * text_emb).sum(dim=-1)
    high_conf_low_sim = (text_confidence > conf_threshold) & (sim < sim_threshold)
    return high_conf_low_sim.float().mean().item()
```

La confianza del texto es la probabilidad media por token de la respuesta. El verificador es un modelo contrastivo de imagen-texto independiente del generador. Los dos umbrales vienen de tus propios datos: calíbralos sobre una muestra etiquetada de respuestas con y sin grounding.

### El dashboard

- La tasa por endpoint, por tipo de prompt y por cliente, a lo largo del tiempo.
- La tasa dividida por origen de imagen y resolución, porque una cámara nueva o una ruta de subida nueva la desplaza.
- Una muestra de respuestas marcadas para una lectura semanal, con la etiqueta que dio un revisor.
- Una alerta ante una subida por encima de una ventana baseline.

### El plan de respuesta

1. Enrutar. Una respuesta marcada va a una cola de revisión, o devuelve una respuesta cautelosa que muestra la región de la imagen, no un número incorrecto con confianza. Una respuesta cuyos números fallan la verificación de reconocimiento de texto también va a la cola de revisión, incluso cuando la tasa de imagen completa no la marque.
2. Leer. La muestra semanal te dice qué tipos de prompt fallan: números, conteos, texto pequeño.
3. Arreglar a nivel de datos. Añade ejemplos con grounding para los tipos de prompt que fallan, y tiling o una resolución más alta para texto y números pequeños.
4. Re-mide con la misma métrica antes y después de cada cambio.

### Límites de la métrica

Un checker contrastivo puntúa similitud de imagen completa, así que se pierde un dígito incorrecto en una descripción que de otro modo coincide. Empárelo con verificaciones de tarea: analiza los números de la respuesta y compáralos con un pase de reconocimiento de texto, o pídele al modelo la región que leyó y verifica que la región no esté vacía.

## Preguntas de seguimiento

- **Nivel 3:** ¿Por qué un checker independiente y no la confianza del propio modelo? Esperado: el modelo está seguro cuando alucina, que es la falla; el verificador da una segunda opinión que no comparte los puntos ciegos del generador.
- **Nivel 3:** ¿Cómo fijas los dos umbrales? Esperado: etiqueta unas cientos de respuestas como con o sin grounding, barre los umbrales, y escoge el par que atrapa la mayoría de las alucinaciones con una carga de revisión que el equipo pueda pagar.
- **Nivel 4:** La tasa sube solo para un cliente. ¿Qué revisas? Esperado: su origen de imagen: resolución, iluminación, una línea de producto nueva con texto que el modelo malinterpreta; el split por cliente existe por esa razón.
- **Nivel 4:** ¿Cómo decides entre un cambio de modelo y un cambio de ruteo? Esperado: el ruteo es barato e inmediato y protege a los usuarios hoy; un cambio de modelo necesita datos con grounding y una re-medicción; haz ambos en ese orden y deja que la métrica arbitre.

## Respuestas incorrectas

- "Sube el score del benchmark y las alucinaciones se irán." El benchmark premia texto plausible; la falla de producción es texto confiado que la imagen no respalda, que el benchmark no mide.
- "Añade un system prompt que diga no alucines." El modelo no sabe cuándo alucina; un prompt no crea grounding, y solo una medición y una ruta de revisión reducen el daño.
- "Bloquea toda respuesta con baja similitud imagen-texto." Baja similitud con baja confianza suele ser una respuesta correcta sobre una imagen difícil; la señal es alta confianza con baja similitud.

## Enseñado en

La [lección de vision-language models](../../../phases/04-computer-vision/25-vision-language-models/) define la tasa de error cross-modal, da el código, y reporta el resultado en producción.