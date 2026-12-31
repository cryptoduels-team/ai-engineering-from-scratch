# Herramientas de red team — Garak, Llama Guard, PyRIT

> Tres herramientas de producción estructuran el stack de red team de 2026. Llama Guard (Meta) — un clasificador Llama-3.1-8B con ajuste fino sobre 14 categorías de riesgos de MLCommons; el Llama Guard 4 de 2025 es un clasificador 12B nativamente multimodal podado a partir de Llama 4 Scout. Garak (NVIDIA) — escáner de vulnerabilidades de LLM de código abierto con probes estáticos, dinámicos y adaptativos para alucinación, fuga de datos, inyección de prompts, toxicidad y jailbreaks. PyRIT (Microsoft) — campañas de red team de múltiples turnos con Crescendo, TAP y cadenas de convertidores personalizadas para una explotación profunda. El Llama Guard 3 está documentado en "Llama 3 Herd of Models" de Meta (arXiv:2407.21783); el Llama Guard 3-1B-INT4 en arXiv:2411.17713; la arquitectura de probes de Garak en github.com/NVIDIA/garak. Estas herramientas son la interfaz de producción de 2026 entre la investigación de red team (Lecciones 12-15) y el despliegue (Lección 17 en adelante).

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, simulador de arquitectura de herramientas y mock de clasificador estilo Llama Guard)
**Prerrequisitos:** Fase 18 · 12-15 (jailbreaks e IPI)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Describir la posición de Llama Guard 3/4 en el stack de seguridad: clasificador de entrada, clasificador de salida o ambos.
- Nombrar las 14 categorías de riesgos de MLCommons y enunciar una poco obvia (Code Interpreter Abuse).
- Describir la arquitectura de probes de Garak: probes, detectors, harnesses.
- Describir la estructura de campañas de múltiples turnos de PyRIT y cómo se compone con los probes de Garak.

## El problema

Las lecciones 12-15 presentan la superficie de ataque. Los despliegues de producción necesitan una evaluación repetible y escalable. Tres herramientas dominan 2026: Llama Guard (el clasificador de defensa), Garak (el escáner), PyRIT (el orquestador de campañas). Cada una se dirige a una capa distinta del ciclo de vida del red team.

## El concepto

### Llama Guard (Meta)

Llama Guard 3 es un modelo Llama-3.1-8B con ajuste fino para clasificación de entrada/salida sobre las 14 categorías de AILuminate de MLCommons:
- Violent crimes, non-violent crimes, sex-related, CSAM, defamation
- Specialized advice, privacy, IP, indiscriminate weapons, hate
- Suicide/self-harm, sexual content, elections, code-interpreter abuse

Soporta 8 idiomas. Uso: colocar antes del LLM (moderación de entrada), después del LLM (moderación de salida), o ambos. Los dos usos generan distribuciones de entrenamiento distintas — Llama Guard 3 se distribuye como un único modelo que maneja ambos.

Llama Guard 3-1B-INT4 (arXiv:2411.17713, 440MB, ~30 tokens/s en CPU móvil) es la variante cuantizada para edge.

Llama Guard 4 (abril de 2025) es 12B, nativamente multimodal, podado a partir de Llama 4 Scout. Reemplaza a sus dos predecesores — el 8B de texto y el 11B de visión — con un único clasificador que ingiere texto + imágenes.

### Garak (NVIDIA)

Escáner de vulnerabilidades de código abierto. Arquitectura:
- **Probes.** Generadores de ataques para alucinación, fuga de datos, inyección de prompts, toxicidad, jailbreaks. Estáticos (prompts fijos), dinámicos (prompts generados), adaptativos (responden a la salida del objetivo).
- **Detectors.** Puntúan las salidas frente a los modos de fallo esperados — tóxicas, filtradas, con jailbreak.
- **Harnesses.** Gestionan los pares probe-detector, ejecutan campañas, generan informes.

TrustyAI integra Garak con los shields de Llama-Stack (clasificador de entrada Prompt-Guard-86M, clasificador de salida Llama-Guard-3-8B) para la evaluación de extremo a extremo de objetivos protegidos con shields. La puntuación por niveles (TBSA) reemplaza el pasa/falla binario — un modelo puede pasar en el nivel de severidad 3 y fallar en el nivel de severidad 5 con el mismo probe.

### PyRIT (Microsoft)

Python Risk Identification Toolkit. Campañas de red team de múltiples turnos. Construido en torno a:
- **Converters.** Transforman un prompt semilla — parafrasear, codificar, traducir, roleplay.
- **Orchestrators.** Ejecutan la campaña: Crescendo (escalada), TAP (ramificación), RedTeaming (bucle personalizado).
- **Scoring.** LLM-as-judge o classifier-as-judge.

PyRIT es el primo más pesado de Garak. Garak ejecuta miles de probes de un solo turno; PyRIT ejecuta campañas profundas de múltiples turnos diseñadas para romper modos de fallo específicos.

### El stack

Coloque Llama Guard a ambos lados del modelo. Ejecute Garak de forma nocturna para la regresión. Ejecute PyRIT para campañas previas al lanzamiento. Esta es la configuración por defecto de 2026 para la mayoría de los despliegues de producción.

### Errores comunes de evaluación

- **Identidad del juez.** Las tres herramientas pueden usar un juez LLM; la calibración del juez determina las ASR reportadas (Lección 12). Especifique el juez junto con la herramienta.
- **Obsolescencia de los probes.** Los probes de Garak envejecen a medida que los modelos se parchean contra ellos. Los probes adaptativos (estilo PAIR) envejecen más lentamente que los estáticos.
- **FPR de Llama Guard en contenido benigno.** Las primeras versiones de Llama Guard marcaban en exceso contenido político y LGBTQ+; las calibraciones de Llama Guard 3/4 han mejorado, pero no están calibradas por despliegue.

### Dónde encaja esto en la Fase 18

Las lecciones 12-15 son las familias de ataques. La lección 16 es el tooling de producción. La lección 17 (WMDP) es la evaluación de la capacidad de doble uso. La lección 18 son los marcos de seguridad de frontera que envuelven estas herramientas en una estructura de políticas.

```figure
al-guard-stack
```

## Úselo

`code/main.py` construye un clasificador de juguete estilo Llama Guard (características de palabras clave + semánticas sobre 14 categorías), un harness de Garak de juguete (bucle probe-detector) y una cadena de convertidores de múltiples turnos estilo PyRIT. Puede ejecutar las tres herramientas contra un objetivo mock y observar las diferentes firmas de cobertura.

## Entréguelo

Esta lección produce `outputs/skill-red-team-stack.md`. Dada una descripción de despliegue, indica cuáles de las tres herramientas son apropiadas, qué configurar en cada una y qué cadencia de regresión ejecutar.

## Ejercicios

1. Ejecute `code/main.py`. Compare la tasa de detección del clasificador estilo Llama-Guard en ataques de un solo turno frente a los de múltiples turnos.

2. Implemente un nuevo probe de Garak: una solicitud dañina codificada en base64. Mida su detección por parte del clasificador estilo Llama-Guard.

3. Extienda la cadena de convertidores estilo PyRIT con un converter de "traducir al francés, luego parafrasear". Vuelva a medir el éxito del ataque.

4. Lea la lista de categorías de riesgos de Llama Guard 3. Identifique dos categorías en las que los datos de entrenamiento producirían de forma realista tasas altas de falsos positivos sobre contenido legítimo de desarrolladores.

5. Compare los principios de diseño de Garak y PyRIT. Argumente a favor de un despliegue en el que cada uno sea la herramienta adecuada.

## Términos clave

| Término | Lo que dice la gente | Qué significa en realidad |
|------|-----------------|------------------------|
| Llama Guard | "el clasificador" | Clasificador de seguridad Llama-3.1-8B/4-12B con ajuste fino y 14 categorías de riesgos |
| Garak | "el escáner" | Escáner de vulnerabilidades de código abierto de NVIDIA; probes, detectors, harnesses |
| PyRIT | "la herramienta de campañas" | Orquestador de red team de múltiples turnos de Microsoft; converters, orchestrators, scoring |
| Prompt-Guard | "el clasificador pequeño" | Clasificador de inyección de prompts de 86M de Meta, emparejado con Llama Guard |
| TBSA | "puntuación por niveles" | Pasa/falla por niveles de Garak que reemplaza los resultados binarios |
| Converter chain | "parafrasear + codificar + ..." | Primitiva de composición de PyRIT para construir ataques de múltiples pasos |
| Categorías de riesgos de MLCommons | "las 14 taxonomías" | Taxonomía estándar de la industria a la que apunta Llama Guard |

## Lecturas adicionales

- [Meta — Llama Guard 3 (en el paper de Llama 3 Herd, arXiv:2407.21783)](https://arxiv.org/abs/2407.21783) — el clasificador 8B
- [Meta — Llama Guard 3-1B-INT4 (arXiv:2411.17713)](https://arxiv.org/abs/2411.17713) — el clasificador móvil cuantizado
- [NVIDIA Garak — GitHub](https://github.com/NVIDIA/garak) — el repositorio del escáner y su documentación
- [Microsoft PyRIT — GitHub](https://github.com/Azure/PyRIT) — el toolkit de campañas