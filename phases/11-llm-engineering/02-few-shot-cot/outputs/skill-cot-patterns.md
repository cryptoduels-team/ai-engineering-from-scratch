---
name: skill-cot-patterns
description: Marco de decisión para elegir la técnica de razonamiento adecuada según la complejidad de la tarea, los requisitos de exactitud y las restricciones de coste
version: 1.0.0
phase: 11
lesson: 02
tags: [chain-of-thought, few-shot, self-consistency, tree-of-thought, react, reasoning, prompting]
---

# Guía de selección de técnicas de razonamiento

Cuando necesites que un LLM razone sobre un problema, elige la técnica antes de escribir el prompt. La técnica determina la arquitectura de razonamiento. El prompt la rellena.

## Árbol de decisión rápido

1. ¿La tarea es una consulta factual simple o una clasificación de un solo paso?
   - Sí: usa **zero-shot**. La cadena de pensamiento añade coste sin ganancia de exactitud.
   - No: continúa.

2. ¿La tarea requiere razonamiento multipaso (matemáticas, lógica, planificación)?
   - Sí: usa **cadena de pensamiento**. Continúa al paso 3.
   - No: usa **few-shot** si el formato importa, zero-shot si no.

3. ¿Es aceptable un único error de razonamiento?
   - Sí: usa **cadena de pensamiento few-shot** (una muestra, temperatura 0.0).
   - No: usa **autoconsistencia** (N=5, temperatura 0.7). Continúa al paso 4.

4. ¿El problema es de búsqueda o planificación con muchos caminos posibles?
   - Sí: usa **Tree-of-Thought**.
   - No: la autoconsistencia es suficiente.

5. ¿La tarea requiere información externa o cálculo?
   - Sí: usa **ReAct** (razonamiento + llamadas a herramientas).
   - No: bastan las técnicas de razonamiento puras.

## Matriz de técnicas

| Técnica | Mejora de exactitud | Multiplicador de coste | Latencia | Ideal para |
|-----------|--------------|-----------------|---------|----------|
| Zero-shot | Línea base | 1x | ~1s | Tareas simples, preguntas factuales |
| Few-shot | +5-15% | 1.2x | ~1s | Ajuste de formato, clasificación |
| Cadena de pensamiento zero-shot | +10-20% | 1.3x | ~1.5s | Refuerzo rápido del razonamiento |
| Cadena de pensamiento few-shot | +15-25% | 1.5x | ~2s | Matemáticas, lógica, multipaso |
| Autoconsistencia (N=5) | +2-5% sobre CoT | 5x | ~5s | Razonamiento de alto riesgo |
| Autoconsistencia (N=10) | +1-2% sobre N=5 | 10x | ~10s | Solo decisiones críticas |
| Tree-of-Thought | Según la tarea | 10-40x | ~30s+ | Búsqueda, planificación, acertijos |
| ReAct | Según la tarea | 3-10x | ~5-15s | Tareas con base de conocimiento |
| Encadenamiento de prompts | +5-10% sobre uno solo | 2-5x | ~5-10s | Tareas complejas de varias partes |

## Guía por modelo

### GPT-4o / GPT-4.1
- Razonamiento base sólido. La cadena de pensamiento zero-shot suele bastar.
- La cadena de pensamiento few-shot con 3 ejemplos alcanza el 95% en GSM8K.
- La autoconsistencia da ganancias marginales (95% a 97%): solo merece la pena en tareas críticas.
- Admite salidas estructuradas de forma nativa para extraer la respuesta.

### Claude 3.5 Sonnet / Claude 3.7 Sonnet
- Excelente siguiendo formatos de prompt estructurados (etiquetas XML).
- La cadena de pensamiento few-shot con ejemplos delimitados por XML funciona mejor.
- El razonamiento extendido (Claude 3.7) es CoT nativo: no hace falta pedirlo en el prompt.
- La autoconsistencia es eficaz porque el razonamiento de Claude varía bien a temperatura 0.7.

### Llama 3.1/3.3 70B
- La cadena de pensamiento few-shot es la que más le beneficia (mayor brecha de exactitud frente a zero-shot).
- Se recomienda autoconsistencia con N=5 en tareas de razonamiento.
- Necesita instrucciones de formato más explícitas que los modelos comerciales.
- Tree-of-Thought es caro en inferencia local: considéralo solo para procesamiento por lotes.

### Gemini 2.5 Pro
- Fuerte en razonamiento multipaso de serie.
- El modo de pensamiento ofrece CoT integrado sin ingeniería de prompts.
- Los ejemplos few-shot ayudan más a la consistencia de formato que a la exactitud.
- La ventana de contexto grande (1M) hace práctico el few-shot con muchos ejemplos.

## Antipatrones

**Cadena de pensamiento para tareas simples**: preguntar "¿Cuánto es 2+2? Pensemos paso a paso" desperdicia tokens. El modelo acierta la aritmética simple sin trazas de razonamiento. La cadena de pensamiento ayuda cuando hay 3+ pasos.

**Autoconsistencia a temperatura 0.0**: las N muestras serán idénticas. Debes usar temperatura > 0 (se recomienda 0.5-0.8) para obtener caminos de razonamiento diversos.

**Tree-of-Thought para todo**: Tree-of-Thought requiere O(b^d) llamadas al LLM, donde b es el factor de ramificación y d la profundidad. Un árbol con b=3, d=3 necesita hasta 39 llamadas. Resérvalo para problemas en los que fallen técnicas más baratas.

**Few-shot con malos ejemplos**: los ejemplos con errores de razonamiento enseñan al modelo a cometer esos errores. Hay que verificar cada ejemplo. Un ejemplo incorrecto puede reducir la exactitud más que cero ejemplos.

**Extraer respuestas sin un formato consistente**: la autoconsistencia requiere comparar respuestas entre muestras. Si el formato varía ("$18", "18 dólares", "dieciocho"), la votación falla. Exige siempre: "La respuesta es [número]."

## Optimización de costes

Para un sistema en producción que atiende 10.000 consultas al día con precios de GPT-4o ($2.50/1M de entrada, $10/1M de salida):

| Técnica | Tokens medios por consulta | Coste diario | Exactitud |
|-----------|-----------------|------------|----------|
| Zero-shot | ~200 | ~$5 | 78% |
| Cadena de pensamiento few-shot | ~600 | ~$15 | 95% |
| Autoconsistencia (N=5) | ~3,000 | ~$75 | 97% |
| Tree-of-Thought (b=3, d=2) | ~6,000 | ~$150 | Según la tarea |

Para reducir el costo en la mayoría de las aplicaciones, empieza con una cadena de pensamiento guiada por unos pocos ejemplos (few-shot). Aplica la autoconsistencia solo cuando la confianza sea baja, como se explica en la sección «Constrúyelo».

## Integración con el encadenamiento de prompts

Las técnicas de razonamiento se componen con el encadenamiento de prompts:

**Paso 1 de la cadena** (Extraer): zero-shot, temperatura 0.0
**Paso 2 de la cadena** (Razonar): cadena de pensamiento few-shot, temperatura 0.0
**Paso 3 de la cadena** (Verificar): autoconsistencia con N=3, temperatura 0.7

Esta cadena de tres pasos cuesta unas 3x una sola llamada CoT, pero atrapa errores de extracción y de razonamiento, y aporta una puntuación de confianza del paso de verificación.

## Cuándo ir más allá del prompting

Si dedicas más tiempo a la ingeniería de prompts que a escribir el código de la aplicación, plantéate:

1. **Ajuste fino**: si tienes 500+ ejemplos etiquetados y la tarea es acotada
2. **Compilación con DSPy**: si quieres optimización automática de prompts
3. **Frameworks de agentes**: si la tarea requiere uso de herramientas en varios turnos (fase 14)
4. **RAG**: si el modelo necesita acceso a conocimiento privado o actual (lecciones 06-07)

Las técnicas de prompting son la base. Funcionan con cualquier modelo, cualquier proveedor, y no requieren datos de entrenamiento. Pero tienen límites. Saber cuándo pasar al siguiente nivel es tan importante como dominar las técnicas.
