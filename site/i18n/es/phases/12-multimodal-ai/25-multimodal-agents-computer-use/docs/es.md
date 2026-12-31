# Agentes multimodales y uso de computadora (Proyecto final)

> El producto de frontera de 2026 es un agente multimodal que lee capturas de pantalla, hace clic en botones, navega interfaces web, rellena formularios y completa flujos de trabajo de extremo a extremo. SeeClick y CogAgent (2024) demostraron la primitiva de grounding en GUI. Ferret-UI añadió el móvil. ChartAgent introdujo el uso visual de herramientas para gráficos. VisualWebArena y AgentVista (2026) son los benchmarks que persigue la frontera — y hasta Gemini 3 Pro y Claude Opus 4.7 puntúan ~30% en las tareas difíciles de AgentVista. Este proyecto final reúne todos los hilos de la Fase 12: percepción (VLM de alta resolución), razonamiento (LLM con uso de herramientas), grounding (salida de coordenadas), memoria de largo horizonte y evaluación.

**Tipo:** Proyecto final
**Lenguajes:** Python (stdlib, esquema de acciones + esqueleto del bucle del agente), TypeScript
**Prerrequisitos:** Fase 12 · 05 (LLaVA), Fase 12 · 09 (Qwen-VL JSON), Fase 14 (Ingeniería de agentes)
**Tiempo:** ~240 minutos

## Objetivos de aprendizaje

- Diseñar un bucle de agente multimodal: percibir → razonar → actuar → observar → repetir.
- Construir un esquema de salida de grounding en GUI (coordenadas de clic, escritura de texto, scroll, arrastre) que el VLM pueda emitir como JSON.
- Comparar agentes de solo captura de pantalla vs agentes de árbol de accesibilidad vs agentes híbridos.
- Configurar una evaluación de benchmark para agentes multimodales sobre una pequeña porción de VisualWebArena.

## El problema

Un flujo de trabajo en un sitio de reservas: "encuéntrame un vuelo a Tokio para el 15 de abril, asiento de pasillo por menos de $800, resérvamelo."

Un agente multimodal necesita:

1. Tomar una captura de pantalla del navegador.
2. Convertir la captura de pantalla + URL + objetivo en un plan.
3. Emitir una acción estructurada: clic (en x,y), escribir "Tokio" (en el elemento E), scroll hacia abajo, seleccionar (botón de opción).
4. Aplicar la acción al navegador.
5. Observar el nuevo estado (siguiente captura de pantalla).
6. Repetir hasta completar la tarea.

Cada paso es una llamada a un VLM multimodal. La salida del VLM debe ser JSON parseable. Los errores se acumulan a lo largo de los pasos, así que la recuperación es importante.

## El concepto

### Grounding en GUI — la primitiva

El grounding en GUI es: dada una captura de pantalla y una instrucción en lenguaje natural, devolver la coordenada (x, y) sobre la que hacer clic (u otra acción).

SeeClick (arXiv:2401.10935) fue el primer resultado abierto a escala: ajustar un VLM con datos de GUI sintéticos + reales y devolver coordenadas como tokens de texto plano. Funciona.

CogAgent (arXiv:2312.08914) añadió codificación de alta resolución 1120x1120 para interfaces densas. Puntuación: ~84% en navegación web.

Ferret-UI (arXiv:2404.05719) se centra en interfaces móviles y se integra con los datos de accesibilidad de iOS.

El formato de salida suele ser JSON:

```json
{"action": "click", "x": 384, "y": 220, "element_desc": "Search button"}
```

El `element_desc` ayuda en la recuperación: si las coordenadas se desvían entre capturas de pantalla, la pista semántica permite al sistema recuperar el grounding.

### Esquemas de acciones

Un esquema de acciones típico tiene 6-10 tipos de acciones:

- `click`: (x, y)
- `type`: (text, x?, y?)
- `scroll`: (direction, amount)
- `drag`: (x0, y0, x1, y1)
- `select`: (option_index)
- `hover`: (x, y)
- `navigate`: (url)
- `wait`: (ms)
- `done`: (success, explanation)

El agente emite una acción por paso. El envoltorio del navegador la ejecuta y devuelve el nuevo estado.

### Solo captura de pantalla vs árbol de accesibilidad

Dos modos de entrada:

- Solo captura de pantalla: imagen completa, sin información estructural. El más general; funciona con cualquier aplicación.
- Árbol de accesibilidad: información estructural del DOM / de accesibilidad de iOS. Mucho más fiable para el grounding; funciona donde el árbol está disponible.
- Híbrido: ambos, con el árbol como grounding fiable para las acciones atómicas y la captura de pantalla para el contexto semántico.

Los agentes en producción usan el híbrido cuando es posible. La automatización de navegadores (Selenium + accesibilidad) siempre tiene el árbol; las aplicaciones de escritorio a veces lo tienen.

### Memoria de largo horizonte

Un flujo de 20 pasos genera 20 capturas de pantalla. El contexto del VLM se llena rápido. Tres estrategias de compresión:

- Cadena de resúmenes: cada 5 pasos, resumir lo que ha ocurrido y descartar las capturas antiguas.
- Omisión de fotogramas (skip-frame): conservar la primera, la última y cada tercera captura.
- Registro grabado por herramientas: ejecutar las acciones, mantener un registro de texto de lo que se hizo; no volver a mirar las capturas antiguas.

La API de computer-use de Claude usa el patrón de registro. Más simple, más fiable.

### Uso visual de herramientas

ChartAgent (arXiv:2510.04514) introduce el uso visual de herramientas para la comprensión de gráficos: recortar, hacer zoom, OCR, llamar a detección externa. El agente puede emitir "recortar a la región (100, 200, 300, 400) y luego llamar a OCR" como una llamada a herramienta. La herramienta devuelve texto; el VLM continúa el razonamiento.

Este patrón se generaliza: el prompting set-of-mark, la anotación de regiones y las herramientas de detección externas encajan todos en el mismo esquema de "emitir una llamada a herramienta, recibir una respuesta estructurada".

### Los benchmarks de 2026

- ScreenSpot-Pro. Grounding en GUI sobre ~1k capturas de pantalla web. SOTA abierto: Qwen2.5-VL-72B ~85%. Frontera ~90%.
- VisualWebArena. Tareas web de extremo a extremo (tienda, foro, anuncios clasificados). SOTA abierto ~20%. Gemini 3 Pro ~27%.
- AgentVista (arXiv:2602.23166). El benchmark más difícil de 2026. Flujos de trabajo realistas en 12 dominios. Los modelos de frontera puntúan 27-40%; los modelos abiertos 10-20%.
- WebArena / WebShop. Benchmarks más antiguos; saturados por la frontera.

### Por qué sigue siendo difícil

Cuellos de botella del rendimiento de los agentes:

1. Grounding visual a escala fina. "Haz clic en la X pequeña" falla a menudo a resolución de móvil.
2. Planificación de largo horizonte. Después de 10 acciones, el agente se desvía del objetivo.
3. Recuperación de errores. Cuando un clic falla (botón equivocado), detectar + recuperarse rara vez aparece en los datos de entrenamiento.
4. Contexto entre páginas. Saltar entre pestañas o formularios largos hace perder el estado.

Direcciones de investigación: arquitecturas de memoria, replanificación explícita, verificación multimodal (comparación de capturas de pantalla para confirmar el éxito de una acción).

### Lo que construye el proyecto final

La tarea del proyecto final: construir un agente de uso de computadora que:

1. Lee el HTML + la captura de pantalla de una página de ejemplo de un sitio de reservas.
2. Planifica una secuencia de varios pasos: buscar → seleccionar → completar el formulario → enviar.
3. Emite acciones en JSON que se ajustan al esquema de acciones.
4. Se evalúa sobre una porción fija de 10 tareas.

La lección proporciona código base fácil de extender a un navegador real.

```figure
mm-agent-loop
```

## Úsalo

`code/main.py` es el scaffold del proyecto final:

- Definición JSON del esquema de acciones (10 acciones: las nueve listadas arriba más `screenshot_region`, una herramienta de recorte + zoom).
- Estado simulado del navegador como dict.
- Esqueleto del bucle del agente: recibir el estado, emitir una acción, aplicar, repetir.
- Mini-benchmark de 10 tareas (páginas sintéticas) para medir la tasa de éxito de extremo a extremo.
- Gancho de recuperación de errores para cuando falla una acción.

## Lánzalo

Esta lección produce `outputs/skill-multimodal-agent-designer.md`. Dado un producto de uso de computadora (dominio, conjunto de acciones, objetivo de evaluación), diseña el bucle completo del agente, la estrategia de memoria, el modo de grounding y la puntuación esperada en el benchmark.

## Ejercicios

1. El esquema del código añade una herramienta `screenshot_region` (recorte + zoom) a las nueve acciones principales. ¿Qué tareas se benefician?

2. Lee AgentVista (arXiv:2602.23166). Describe la categoría de tareas más difícil y por qué los modelos de frontera todavía fallan.

3. Compresión de memoria de largo horizonte: diseña una cadena de resúmenes con ≤4 capturas de pantalla mantenidas en vivo y cualquier número en el registro.

4. Construye un gancho de recuperación de errores: ante el fallo de una acción (botón no encontrado), ¿qué hace el agente a continuación?

5. Compara el Claude 4.7 de solo captura de pantalla con el Qwen2.5-VL híbrido de captura + árbol de accesibilidad en 10 tareas web. ¿Quién gana en qué tareas?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Grounding en GUI | "Coordenadas de clic" | El modelo devuelve (x,y) para el objetivo de una instrucción sobre una captura de pantalla |
| Esquema de acciones | "Definiciones de herramientas" | Descripción JSON de las acciones válidas (clic, escribir, scroll, arrastrar) |
| Árbol de accesibilidad | "DOM estructurado" | Jerarquía de UI legible por máquina obtenida de las APIs del navegador/iOS |
| Agente híbrido | "Captura + árbol" | Usa tanto la imagen como la información estructurada; más fiable que cualquiera de las dos por separado |
| Uso visual de herramientas | "Zoom/recorte/detección" | El agente llama a herramientas de visión externas (OCR, detección) a mitad del plan |
| Cadena de resúmenes | "Compresión de memoria" | Resúmenes de texto periódicos sustituyen el extenso historial de capturas |
| VisualWebArena | "Bench web E2E" | Benchmark de 2024 para tareas web de extremo a extremo |
| AgentVista | "Bench difícil de 2026" | Flujos de trabajo realistas en 12 dominios; incluso Gemini 3 Pro puntúa ~30% |

## Lecturas complementarias

- [Cheng et al. — SeeClick (arXiv:2401.10935)](https://arxiv.org/abs/2401.10935)
- [Hong et al. — CogAgent (arXiv:2312.08914)](https://arxiv.org/abs/2312.08914)
- [You et al. — Ferret-UI (arXiv:2404.05719)](https://arxiv.org/abs/2404.05719)
- [ChartAgent (arXiv:2510.04514)](https://arxiv.org/abs/2510.04514)
- [Koh et al. — VisualWebArena (arXiv:2401.13649)](https://arxiv.org/abs/2401.13649)
- [AgentVista (arXiv:2602.23166)](https://arxiv.org/abs/2602.23166)