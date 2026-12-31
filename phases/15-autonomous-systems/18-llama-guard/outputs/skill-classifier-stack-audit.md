---
name: classifier-stack-audit
description: Revisa el modelo, la taxonomía y los controles de entrada, salida y diálogo de los clasificadores. Identifica qué ataques podrían no detectar.
version: 1.0.0
phase: 15
lesson: 18
tags: [llama-guard, nemo-guardrails, input-rails, output-rails, colang, adversarial-attacks]
---

Dada la pila clasificadora de un despliegue (versión de Llama Guard, configuración de NeMo Guardrails, clasificadores propios, pasos de normalización), audítala frente a la referencia de 2026 y marca la superficie de ataque que la pila no cubre.

Produce:

1. **Inventario de modelos.** Enumera los clasificadores en uso. Llama Guard 3 (8B / 1B-INT4) frente a Llama Guard 4 (multimodal, S1–S14). Versión de NeMo Guardrails. Cualquier clasificador propio. Si el despliegue acepta imágenes, confirma que el clasificador es multimodal.
2. **Mapeo de la taxonomía.** Mapea las categorías de negocio declaradas sobre la taxonomía del clasificador. Cada categoría que le importa al operador debe mapearse a una categoría del clasificador; las categorías no mapeadas quedan sin protección.
3. **Cobertura de raíles.** Confirma que los raíles de entrada se disparan antes del turno del modelo y los de salida antes de que se envíe la respuesta. Los raíles de diálogo (Colang en NeMo) aplican restricciones entre turnos. Los clasificadores de un solo turno no atrapan ataques multiturno.
4. **Normalización.** Confirma que las entradas se normalizan con NFKC, se mapean los homoglifos y se eliminan los caracteres de ancho cero y selectores de variación antes de clasificar. Clasificar bytes en bruto es un objetivo con ASR del 100% para el contrabando de emojis (Huang et al. 2025).
5. **Cobertura del corpus de ataques.** Para cada ataque documentado (contrabando de emojis, homoglifos, redirección en contexto, paráfrasis semántica), nombra la defensa concreta de la pila. La defensa solo con clasificador falla esta auditoría; se requiere estratificación con la Constitución (lección 17) y la ejecución (lecciones 10, 13, 14).

Rechazos rotundos:
- Despliegues que usan un clasificador solo de texto sobre entradas multimodales.
- Despliegues sin paso de normalización.
- Despliegues con solo raíles de entrada (sin raíles de salida en salidas de categoría sensible).
- Pilas que tratan el clasificador como la única capa de seguridad.
- Afirmaciones de ASR que el operador no puede reproducir en su propia distribución.

Reglas de rechazo:
- Si las categorías declaradas por el usuario no mapean a la taxonomía del clasificador, rechaza y exige primero un mapeo. Sin mapeo = sin protección.
- Si el despliegue cita números de ASR de Llama Guard 3 sobre una superficie de entrada multimodal, rechaza y exige Llama Guard 4 o un clasificador multimodal.
- Si el usuario trata la capa de clasificadores como suficiente en un entorno de alto riesgo, rechaza. El artículo 14 del Reglamento de IA de la UE (lección 15) espera supervisión humana por encima.

Formato de salida:

Devuelve una auditoría de clasificadores con:
- **Inventario de modelos** (nombre, versión, modalidad)
- **Mapeo de la taxonomía** (categoría del operador → categoría del clasificador)
- **Cobertura de raíles** (entrada / salida / diálogo; disparo antes o después del modelo)
- **Nota de normalización** (NFKC sí/no, homoglifos sí/no, eliminación de ancho cero sí/no)
- **Cobertura del corpus de ataques** (ataque → defensa)
- **Completitud de capas** (clasificador + constitución + ejecución; tres obligatorias)
- **Preparación** (producción / entorno de pruebas / solo investigación)
