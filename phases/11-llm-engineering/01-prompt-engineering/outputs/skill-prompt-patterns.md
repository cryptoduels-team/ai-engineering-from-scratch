---
name: skill-prompt-patterns
description: Marco de decisión para elegir el patrón de prompt adecuado según el tipo de tarea, los requisitos de fiabilidad y el modelo objetivo
version: 1.0.0
phase: 11
lesson: 01
tags: [prompt-engineering, patterns, llm, temperature, cross-model, few-shot, chain-of-thought]
---

# Guía de selección de patrones de prompt

Cuando construyas una funcionalidad basada en LLM, elige tu patrón de prompt antes de escribir el prompt. El patrón determina la estructura. El contenido la rellena.

## Matriz de decisión de patrones

| Tipo de tarea | Patrón principal | Patrón secundario | Temperatura | ¿Necesita few-shot? |
|-----------|----------------|-------------------|-------------|-----------------|
| Extracción de datos | Relleno de plantilla | Few-shot | 0.0 | Sí (2-3 ejemplos) |
| Clasificación | Few-shot | Salvaguarda | 0.0 | Sí (3-5 ejemplos) |
| Resumen | Persona + plantilla | Adaptación a la audiencia | 0.3 | No |
| Generación de código | Persona | Cadena de pensamiento | 0.0 | Opcional |
| Escritura creativa | Persona | Crítica | 0.7-1.0 | No |
| Razonamiento multipaso | Cadena de pensamiento | Descomposición | 0.3 | Opcional |
| Preguntas y respuestas | Persona + salvaguarda | Límite | 0.3 | No |
| Generación de prompts | Meta-prompt | Crítica | 0.7 | Sí (1-2 ejemplos) |
| Moderación de contenido | Salvaguarda + límite | Few-shot | 0.0 | Sí (5+ ejemplos) |
| Traducción/adaptación | Adaptación a la audiencia | Few-shot | 0.3 | Sí (2-3 ejemplos) |

## Cuándo usar cada patrón

**Patrón Persona**: úsalo como base en todos los prompts. La única pregunta es cuán específico hacer el rol. Para tareas genéricas basta un rol amplio. Para tareas de dominio, el rol debe nombrar el dominio, el nivel de responsabilidad y el contexto.

**Patrón Few-shot**: úsalo cuando el formato de salida importe más que el contenido. Si el modelo debe producir una forma JSON concreta, un formato CSV o una etiqueta de clasificación, los ejemplos son más eficaces que las instrucciones. Regla práctica: 2-3 ejemplos para formatos simples, 5+ para formatos complejos o ambiguos.

**Patrón Cadena de pensamiento**: úsalo para matemáticas, lógica, análisis multipaso y cualquier tarea en la que el modelo deba "mostrar su trabajo". Mejora la exactitud entre un 10 y un 40 % en tareas de razonamiento (Wei et al., 2022). NO lo uses para consultas factuales simples ni extracción: desperdicia tokens.

**Patrón Relleno de plantilla**: úsalo para extracción estructurada en la que toda salida deba tener la misma forma. Funciona mejor con temperature=0.0 y un tratamiento explícito de "N/A" para campos ausentes.

**Patrón Crítica**: úsalo cuando la calidad importe más que la velocidad. El modelo genera, critica y mejora. Casi duplica el coste en tokens pero mejora notablemente la exactitud y la exhaustividad. Ideal para salidas de alto riesgo (informes, recomendaciones, contenido de cara al público).

**Patrón Salvaguarda**: úsalo en cualquier sistema de cara al usuario. Incluye siempre: límites de alcance, comportamiento de rechazo ante peticiones fuera de alcance y un tratamiento explícito de "no lo sé". Combínalo con validación de la entrada en el lado de la aplicación.

**Patrón Meta-prompt**: úsalo para generar prompts de tareas nuevas. En vez de escribir un prompt desde cero, describe la tarea y deja que el modelo escriba el prompt. Después pruébalo e itera. Ahorra tiempo en el desarrollo inicial del prompt.

**Patrón Descomposición**: úsalo para problemas complejos que se benefician de dividir y vencer. El modelo parte el problema en trozos, resuelve cada uno y los combina. Es más eficaz en tareas con 3-7 subproblemas.

**Patrón Adaptación a la audiencia**: úsalo cuando el mismo contenido deba servir a audiencias distintas. Especifica la audiencia de forma explícita: no confíes en que el modelo la adivine por el contexto.

**Patrón Límite**: úsalo en sistemas de producción que NUNCA deben responder ciertos tipos de preguntas. Es más fuerte que las salvaguardas porque define un alcance estricto con un mensaje de rechazo exacto. Esencial en dominios sensibles a cumplimiento.

## Compatibilidad entre modelos

Patrones ordenados por la consistencia con que funcionan en GPT-4o, Claude 3.5 Sonnet, Gemini 1.5 Pro y Llama 3:

| Patrón | Consistencia entre modelos | Notas |
|---------|------------------------|-------|
| Few-shot | Muy alta | Los ejemplos se transfieren bien entre todos los modelos |
| Relleno de plantilla | Muy alta | La estructura explícita deja poco margen a la divergencia |
| Cadena de pensamiento | Alta | Todos los modelos principales admiten "piensa paso a paso" |
| Persona | Alta | Funciona en todas partes, pero cada modelo responde a niveles distintos de especificidad del rol |
| Salvaguarda | Moderada | Claude sigue las salvaguardas con más rigor; GPT-4o a veces se desvía en conversaciones largas |
| Crítica | Moderada | La calidad de la autocrítica varía mucho según el modelo |
| Meta-prompt | Moderada | GPT-4o y Claude producen estilos de prompt distintos |
| Límite | Baja-moderada | El comportamiento de rechazo varía; pruébalo en cada modelo |

## Errores frecuentes

1. **Usar cadena de pensamiento para todo**: la cadena de pensamiento añade tokens y latencia. Úsala solo cuando hagan falta pasos de razonamiento.
2. **Demasiadas restricciones**: con más de 5-7 restricciones el modelo empieza a descartar algunas. Prioriza las 3 más importantes.
3. **Persona y restricciones contradictorias**: "Eres un escritor creativo" + "No uses nunca metáforas" confunde al modelo.
4. **No especificar la temperatura**: dejar la temperatura por defecto (normalmente 1.0) cuando necesitas una salida determinista.
5. **Copiar y pegar prompts entre modelos**: pruébalo siempre. Un prompt afinado para GPT-4o puede rendir peor en Claude y viceversa.
6. **Ignorar el mensaje de sistema**: meterlo todo en el mensaje de usuario en lugar de usar el mensaje de sistema para las reglas persistentes.
7. **Depender en exceso de las restricciones negativas**: "NO hagas X, Y, Z, A, B, C" es menos eficaz que "Haz SOLO W". El enfoque positivo da al modelo un objetivo claro.

## Objetivos de fiabilidad

| Caso de uso | Combinación de patrones | Exactitud esperada | Coste en tokens |
|----------|-------------------|-------------------|------------|
| Extracción en producción | Plantilla + few-shot | 95%+ | Bajo (500-1K) |
| Preguntas y respuestas de cara al usuario | Persona + salvaguarda + límite | 90%+ | Medio (1-2K) |
| Generación de código | Persona + cadena de pensamiento | 85%+ | Medio (1-3K) |
| Generación de contenido | Persona + crítica | 90%+ de calidad | Alto (2-4K, doble pasada) |
| Clasificación | Few-shot + salvaguarda | 95%+ | Bajo (300-800) |
| Análisis complejo | Descomposición + cadena de pensamiento | 85%+ | Alto (3-5K) |
