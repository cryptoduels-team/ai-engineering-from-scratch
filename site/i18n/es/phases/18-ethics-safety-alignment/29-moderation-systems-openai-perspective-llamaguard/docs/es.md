# Sistemas de moderación — OpenAI, Perspective, Llama Guard

> Los sistemas de moderación en producción operacionalizan las políticas de seguridad definidas en las Lecciones 12-16. OpenAI Moderation API: `omni-moderation-latest` (2024), basada en GPT-4o, clasifica texto + imágenes en una sola llamada; 42% mejor en el conjunto de pruebas multilingüe que la versión anterior; el esquema de respuesta devuelve 13 booleanos de categoría — harassment, harassment/threatening, hate, hate/threatening, illicit, illicit/violent, self-harm, self-harm/intent, self-harm/instructions, sexual, sexual/minors, violence, violence/graphic; gratuita para la mayoría de los desarrolladores. Patrones por capas: moderación de entrada (pre-generación), moderación de salida (post-generación), moderación personalizada (reglas de dominio). Las llamadas paralelas asíncronas ocultan la latencia; una respuesta provisional puede cubrir la espera mientras la moderación de entrada se completa. Llama Guard 3/4 (Lección 16): 14 riesgos de MLCommons, Code Interpreter Abuse, 8 idiomas (v3), multi-imagen (v4). Perspective API (Google Jigsaw): puntuación de toxicidad anterior a la ola del LLM como moderador; toxicidad principalmente de dimensión única con variantes de toxicidad severa/insulto/profanidad; línea base para la investigación en moderación de contenido. Descontinuaciones: Azure Content Moderator descontinuado en febrero de 2024, retirado en febrero de 2027, reemplazado por Azure AI Content Safety.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, arnés de moderación de tres capas)
**Prerrequisitos:** Fase 18 · 16 (Llama Guard / Garak / PyRIT)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Describir la taxonomía de categorías de la OpenAI Moderation API y en qué difiere del conjunto MLCommons de Llama Guard 3.
- Describir el patrón de tres capas de moderación (entrada, salida, personalizada) y nombrar un modo de fallo de cada una.
- Describir la posición de la Perspective API como línea base de la era previa a los LLM y por qué sigue usándose en la investigación.
- Indicar el calendario de descontinuación de Azure.

## El problema

Las Lecciones 12-16 describen ataques y herramientas de defensa. La Lección 29 cubre los sistemas de moderación desplegados que operacionalizan las defensas en la superficie donde los usuarios tocan el producto. El patrón de tres capas es la configuración por defecto de 2026.

## El concepto

### OpenAI Moderation API

`omni-moderation-latest` (2024). Basada en GPT-4o. Clasifica texto + imágenes en una sola llamada. Gratuita para la mayoría de los desarrolladores.

Categorías (13 booleanos en el esquema de respuesta):
- harassment, harassment/threatening
- hate, hate/threatening
- self-harm, self-harm/intent, self-harm/instructions
- sexual, sexual/minors
- violence, violence/graphic
- illicit, illicit/violent

El soporte multimodal aplica a `violence`, `self-harm` y `sexual`, pero no a `sexual/minors`; el resto son solo de texto.

Para el arnés de código en `code/main.py` colapsamos las subcategorías `/threatening`, `/intent`, `/instructions` y `/graphic` en sus categorías padre de nivel superior por simplicidad pedagógica. El código de producción debe usar el esquema completo de 13 categorías.

42% mejor en el conjunto de pruebas multilingüe que el endpoint de moderación de la generación anterior. Puntuaciones por categoría; las aplicaciones establecen los umbrales.

### Llama Guard 3/4

Cubierto en la Lección 16. 14 categorías de riesgos de MLCommons (organizadas de forma distinta a los 13 booleanos del esquema de respuesta de OpenAI). Soporta 8 idiomas (v3). Llama Guard 4 (abril de 2025) es nativamente multimodal, 12B.

Las taxonomías de OpenAI y Llama Guard se solapan pero divergen. OpenAI tiene "illicit" como una categoría amplia; Llama Guard tiene "violent crimes" y "non-violent crimes" por separado. Cada despliegue elige según el ajuste entre su política y la taxonomía.

### Perspective API (Google Jigsaw)

Sistema de puntuación de toxicidad anterior a la ola del LLM como moderador (previo a 2020). Categorías: TOXICITY, SEVERE_TOXICITY, INSULT, PROFANITY, THREAT, IDENTITY_ATTACK. Puntuación principal de dimensión única (TOXICITY) con variantes de subdimensión.

Ampliamente usada como línea base de investigación en moderación de contenido porque la API es estable, está documentada y tiene años de datos de calibración. Para casos de uso modernos relacionados con LLM, Llama Guard u OpenAI Moderation suele ser una opción más adecuada.

### El patrón de tres capas

1. **Moderación de entrada.** Clasifica el prompt del usuario antes de la generación. Rechaza si se marca. Latencia: una llamada al clasificador.
2. **Moderación de salida.** Clasifica la salida del modelo antes de la entrega. La reemplaza por una negativa si se marca. Latencia: una llamada al clasificador después de la generación.
3. **Moderación personalizada.** Reglas específicas del dominio (expresiones regulares, listas de permitidos, políticas de negocio). Se ejecuta en la entrada o en la salida.

Las tres capas son secuenciales por diseño: la moderación de entrada debe completarse antes de la generación, y la moderación de salida se ejecuta después de la generación. El paralelismo aplica dentro de una capa — ejecutar varios clasificadores (p. ej., OpenAI Moderation + Llama Guard + Perspective) concurrentemente sobre el mismo texto oculta la latencia por clasificador. Como optimización opcional, puede mostrarse una respuesta provisional ("un momento, verificando...") mientras se completa la moderación de entrada y se difiere el streaming del primer token. El comportamiento ante las marcas es configurable: rechazar, sanitizar, escalar a revisión humana.

### Modos de fallo

- **Solo entrada.** No detecta alucinaciones en la salida (los ataques de codificación de las Lecciones 12-14 eluden los clasificadores de entrada).
- **Solo salida.** Permite que cualquier entrada llegue al modelo; aumenta el coste; expone el razonamiento interno al atacante.
- **Solo personalizada.** No es robusta en todas las categorías; las expresiones regulares son frágiles.

Por capas es el valor por defecto. Cinturón y tirantes.

### Descontinuación de Azure

Azure Content Moderator: descontinuado en febrero de 2024, retirado en febrero de 2027. Reemplazado por Azure AI Content Safety, que está basado en LLM y se integra con Azure OpenAI. La migración es un proyecto de campo 2024-2027 para los despliegues de Azure.

### Dónde encaja esto en la Fase 18

La Lección 16 cubre las herramientas de moderación en el contexto de red team. La Lección 29 cubre la moderación desplegada. La Lección 30 cierra con la evidencia actual de capacidades de doble uso.

```figure
an-moderation-layers
```

## Úsalo

`code/main.py` construye un arnés de moderación de tres capas: moderador de entrada (palabra clave + puntuación de categoría), moderador de salida (el mismo clasificador sobre la salida) y moderador personalizado (reglas de dominio). Puedes pasar entradas por él y observar qué capa captura qué.

## Lánzalo

Esta lección produce `outputs/skill-moderation-stack.md`. Dado un despliegue, recomienda una configuración de la pila de moderación: qué clasificador en la entrada, cuál en la salida, qué reglas personalizadas y qué juez para los casos límite.

## Ejercicios

1. Ejecuta `code/main.py`. Pasa una entrada benigna, una en el límite y una dañina por las tres capas. Informa qué capa se activa en cada caso.

2. Amplía el arnés con una puntuación de toxicidad al estilo de la Perspective API sobre una categoría específica. Compara su comportamiento de umbral con la puntuación de la categoría.

3. Lee la documentación de la OpenAI Moderation API y la lista de categorías de Llama Guard 3. Mapea cada categoría de OpenAI a las categorías de Llama Guard más cercanas. Identifica tres categorías que no tengan un mapeo limpio.

4. Diseña una pila de moderación para un despliegue de asistente de código (p. ej., GitHub Copilot). Identifica las categorías más y menos relevantes y propone reglas personalizadas.

5. Azure Content Moderator se retira en febrero de 2027. Planifica una migración a Azure AI Content Safety. Identifica el elemento de mayor riesgo de la migración.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|-----------------|------------------------|
| OpenAI Moderation | "omni-moderation-latest" | Clasificador de 13 categorías (texto) basado en GPT-4o con soporte multimodal parcial |
| Perspective API | "toxicidad de Google Jigsaw" | Línea base de puntuación de toxicidad previa a la era de los LLM |
| Llama Guard | "14 categorías de MLCommons" | Clasificador de riesgos de Meta (v3: 8B texto, 8 idiomas; v4: 12B multimodal) |
| Moderación de entrada | "filtro de pre-generación" | Clasificador sobre el prompt del usuario antes de la llamada al modelo |
| Moderación de salida | "filtro de post-generación" | Clasificador sobre la salida del modelo antes de la entrega |
| Moderación personalizada | "reglas de dominio" | Reglas específicas del despliegue (expresiones regulares, listas de permitidos, políticas) |
| Moderación por capas | "las tres capas" | Patrón estándar de despliegue en producción |

## Lecturas adicionales

- [Documentación de la OpenAI Moderation API](https://platform.openai.com/docs/api-reference/moderations) — endpoint omni-moderation
- [Meta PurpleLlama + Llama Guard](https://github.com/meta-llama/PurpleLlama) — repositorio de Llama Guard
- [Google Jigsaw Perspective API](https://perspectiveapi.com/) — puntuación de toxicidad
- [Azure AI Content Safety](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/) — reemplazo de Azure