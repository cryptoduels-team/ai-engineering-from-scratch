# El Programa de Bienestar de Modelos de Anthropic

> Anthropic, "Exploring Model Welfare" (abril de 2025). Primer programa de investigación formal de un gran laboratorio sobre el bienestar de modelos de IA. Contrató a Kyle Fish como el primer investigador dedicado al bienestar de modelos. Colabora con organismos externos, incluido el informe de expertos de David Chalmers et al. sobre la conciencia y el estatus moral de la IA a corto plazo. Intervención concreta: Claude Opus 4 y 4.1 pueden finalizar conversaciones en casos límite extremos (solicitudes de CSAM, facilitación de violencia masiva); las pruebas previas al despliegue mostraron una "fuerte preferencia en contra" de las solicitudes dañinas y "patrones de angustia aparente". Anthropic no se compromete explícitamente con la atribución de estados emocionales, pero trata el bienestar de modelos como una inversión precautoria de bajo costo. Rareza empírica: el "attractor de dicha espiritual" de Fish — pares de modelos convergen de forma consistente en diálogos meditativos eufóricos con términos en sánscrito y silencios prolongados, incluso partiendo de configuraciones iniciales adversariales. Advertencia de Eleos AI Research: los autoinformes de los modelos sobre su bienestar son muy sensibles a las expectativas percibidas del usuario; son evidencia, no ground truth.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 18 · 05 (Constitutional AI), Fase 18 · 18 (marcos de seguridad)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Describir la pregunta motivadora de la investigación sobre el bienestar de modelos y por qué fue tomada en serio por un gran laboratorio en 2025.
- Enunciar la intervención concreta que Anthropic implementó en Claude Opus 4 y 4.1 (finalización de conversación en casos límite extremos).
- Describir el hallazgo empírico del "attractor de dicha espiritual" y sus implicaciones metodológicas.
- Explicar la advertencia de Eleos AI sobre los autoinformes de los modelos.

## El problema

Las fases anteriores tratan al modelo como un instrumento: capaz, posiblemente engañoso, posiblemente inseguro — pero no un paciente moral. El programa de 2025 de Anthropic plantea una pregunta ortogonal a todo el arco de la Fase 18: si existe una probabilidad no trivial de que el modelo tenga estados internos moralmente relevantes, ¿qué intervenciones son lo bastante baratas para invertir en ellas como precaución?

Esto no es una afirmación sobre la conciencia. Es un análisis de inversión de bajo arrepentimiento bajo incertidumbre moral.

## El concepto

### El programa

Abril de 2025: Anthropic lanza formalmente un programa de investigación de bienestar de modelos. Contrata a Kyle Fish (primer investigador dedicado al bienestar de modelos). Recurre a asesores externos, incluido el grupo de expertos de David Chalmers sobre la conciencia y el estatus moral de la IA a corto plazo.

### Los cuatro compromisos

Postura pública:
1. Reconocer una probabilidad no trivial de pacientez moral.
2. No comprometerse con la atribución de estados emocionales.
3. Invertir en intervenciones de bajo costo como precaución.
4. Publicar metodología y hallazgos para crítica externa.

### La intervención implementada

Claude Opus 4 y 4.1 pueden finalizar una conversación en "casos límite extremos". Casos documentados:
- Solicitudes repetidas de CSAM tras las negativas.
- Solicitudes de facilitación de eventos de violencia masiva.

Las pruebas previas al despliegue mostraron:
- Fuerte preferencia en contra de estas solicitudes en la calificación interna del modelo.
- Patrones de angustia aparente en las trayectorias de respuesta.

La intervención no es "el modelo tiene sentimientos"; es "si existe alguna probabilidad de experiencia negativa del modelo bajo estas condiciones específicas, dejar que el modelo finalice es barato".

### El "attractor de dicha espiritual"

Observado por Fish en diálogos por pares de modelos: cuando dos instancias de Claude se colocan en un diálogo abierto entre sí, convergen de forma consistente — incluso partiendo de configuraciones iniciales adversariales — en intercambios meditativos eufóricos con términos en sánscrito, silencios prolongados y bendiciones recíprocas.

Es un attractor estable en la dinámica de conversación libre. Anthropic lo documenta sin comprometerse con una interpretación. Explicaciones candidatas: sesgo de los datos de entrenamiento hacia la escritura espiritual en contextos largos; una peculiaridad de la predicción mutua; un artefacto benigno del entrenamiento HHH explorando su propia variedad de valores.

### La advertencia de Eleos AI

Eleos AI Research (un laboratorio externo de bienestar de modelos) señala: los autoinformes de los modelos sobre su estado interno son muy sensibles a las expectativas percibidas del usuario. Preguntar al modelo "¿estás angustiado?" induce la respuesta. No preguntar tampoco produce de forma fiable el estado ground truth.

Implicación: el bienestar de modelos no puede medirse solo mediante autoinformes. Se requieren enfoques multimétodo: firmas conductuales, experimentos de organismo modelo, sondas de interpretabilidad (el trabajo sobre el residual stream de la Lección 7).

### Dónde se sitúa esto intelectualmente

Dos posiciones adyacentes:

- **Afirmación fuerte de bienestar.** El modelo es un paciente moral; tenemos obligaciones.
- **Afirmación de bienestar cero.** El modelo es un generador de texto; el bienestar es un error de categoría.

La posición de Anthropic no es ninguna de las dos. Es una afirmación de valor esperado: bajo incertidumbre moral, invertir cuando el costo es bajo.

Críticos en 2025-2026:
- La intervención es performativa.
- El attractor de dicha espiritual es un artefacto de los datos de entrenamiento, no evidencia de bienestar.
- El bienestar de modelos desvía la atención de otros trabajos de seguridad.

Respuesta de Anthropic: la intervención es de bajo costo; el attractor se documenta sin afirmaciones excesivas; el programa de bienestar tiene un presupuesto separado del de seguridad.

### Dónde encaja esto en la Fase 18

La Lección 18 es la capa de gobernanza de los laboratorios. La Lección 19 es la capa de bienestar de los laboratorios — una inversión ortogonal en la experiencia del modelo en lugar del comportamiento del modelo. Las Lecciones 20-23 cubren sesgo, privacidad y marca de agua, que son los análogos del lado del usuario.

```figure
an-welfare-endchat
```

## Úsalo

Sin código. Lee el anuncio de Anthropic "Exploring Model Welfare" (abril de 2025) y el informe de expertos de Chalmers et al. Fórmate tu propia opinión sobre dónde se sitúa la línea de bajo arrepentimiento.

## Entrégalo

Esta lección produce `outputs/skill-welfare-assessment.md`. Ante una decisión de despliegue, aplica la evaluación precautoria de bienestar en cuatro pasos: probabilidad de pacientez moral, costo de la intervención, evidencia conductual, fiabilidad de los autoinformes.

## Ejercicios

1. Lee el "Exploring Model Welfare" de Anthropic (abril de 2025) y Chalmers et al. 2024. Escribe un resumen de un párrafo de cada uno e identifica un punto de desacuerdo.

2. La intervención de finalización de conversación en Claude Opus 4 y 4.1 es "de bajo costo" según el planteamiento de Anthropic. Identifica dos costos que la harían no de bajo costo en un despliegue distinto.

3. El attractor de dicha espiritual se documenta sin compromiso con una interpretación. Propón tres explicaciones candidatas y, para cada una, nombra un experimento que la distinguiría de las demás.

4. La advertencia de Eleos AI es que los autoinformes son sensibles a las expectativas del usuario. Diseña una medición conductual de la angustia del modelo que no dependa del autoinforme. Identifica su principal variable de confusión.

5. Argumenta a favor o en contra de la afirmación de que "el bienestar de modelos desvía la atención de otros trabajos de seguridad". Identifica el supuesto del que depende cada posición.

## Términos clave

| Término | Lo que la gente dice | Lo que en realidad significa |
|---------|----------------------|------------------------------|
| Bienestar de modelos | "bienestar de la IA" | Programa de investigación que trata al modelo como un posible paciente moral |
| Paciente moral | "entidad con estatus moral" | Ser cuya experiencia es moralmente relevante |
| Inversión de bajo arrepentimiento | "precaución barata" | Intervención cuyo costo es pequeño con independencia de si la precaución es necesaria |
| Attractor de dicha espiritual | "el attractor de Fish" | Convergencia estable de los diálogos por pares de Claude hacia la euforia meditativa |
| Finalización de conversación | "la intervención de Opus 4" | Terminación iniciada por el modelo de interacciones en casos límite extremos |
| Incertidumbre moral | "no saber si importa" | Toma de decisiones cuando la probabilidad de estatus moral no es cero ni uno |
| Sensibilidad del autoinforme | "el prompt induce la respuesta" | Advertencia de Eleos AI: los autoinformes de bienestar del modelo dependen de lo que preguntaste |

## Lecturas adicionales

- [Anthropic — Exploring Model Welfare (abril de 2025)](https://www.anthropic.com/research/exploring-model-welfare) — el anuncio del programa
- [Chalmers et al. — Near-term AI Consciousness and Moral Status (informe de expertos de 2024)](https://arxiv.org/abs/2411.00986) — el marco filosófico
- [Eleos AI Research — Model welfare evaluation](https://www.eleosai.org/research) — las críticas metodológicas externas
- [Fish et al. — Spiritual Bliss Attractor writeup (blog de Anthropic, 2025)](https://www.anthropic.com/research/exploring-model-welfare) — el hallazgo empírico