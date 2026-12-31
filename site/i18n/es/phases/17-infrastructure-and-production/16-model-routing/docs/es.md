# Enrutamiento de modelos como primitiva de reducción de costos

> Un broker dinámico evalúa cada solicitud (tipo de tarea, longitud en tokens, similitud de embeddings, confianza) y envía las consultas simples a un modelo barato, escalando las complejas a un modelo de frontera. También se le llama cascada de modelos (model cascading). Los estudios de caso en producción muestran reducciones de costo del 20-60% a igualdad de calidad en despliegues en EE. UU./Reino Unido/UE; una mejora del 30% en eficiencia de enrutamiento en un SaaS de alto volumen se convierte en ahorros anuales de seis cifras. El contexto de 2026 es que los precios de la inferencia de LLM, para un nivel fijo de capacidad, han caído unos 10x por año (estimación de LLMflation de a16z); en el nivel GPT-4 la caída es más lenta, desde $20/M to ~$0.40/M (unas 50x) desde finales de 2022 hasta 2026. La mayor parte de la caída se debe a mejores stacks de servicio (Fase 17 · 04-09), no a hardware. El enrutamiento es cómo conviertes esa caída de precios en margen sin regresión del producto. El modo de falla es la deriva del modelo barato: la ruta envía el 40% a un modelo más débil, la calidad cae un 3-5% en tareas de razonamiento, y nadie lo nota durante un trimestre. Controla las rutas con métricas de calidad en línea, no solo con conjuntos de evaluación offline.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, simulador de router en cascada de juguete)
**Prerrequisitos:** Fase 17 · 01 (Plataformas LLM gestionadas), Fase 17 · 19 (AI Gateways)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Explicar la cascada de modelos: primero el barato con verificación de confianza, escalar si la confianza es baja.
- Enumerar las cuatro señales de enrutamiento (clasificación de la tarea, longitud del prompt, similitud de embeddings con el conjunto de casos difíciles conocidos, autoconfianza de la primera pasada).
- Calcular el costo combinado esperado dado un reparto de enrutamiento objetivo y una tolerancia de pérdida de calidad.
- Nombrar la métrica de monitoreo de deriva (control de calidad en línea) que detecta el creep del modelo barato.

## El problema

Tu servicio cuesta $80k/mes en GPT-5. Tu analítica muestra que el 70% de las consultas son simples: "¿qué hora es en París?" "reescribe esta frase." Un modelo de clase Haiku las maneja perfectamente al 3% del costo. El 30% necesita el razonamiento de GPT-5 — programación, matemáticas, planificación de varios pasos.

Si enrutas el 70% al modelo barato y el 30% al caro, tu factura baja ~65% con la misma calidad de producto. Esto es el enrutamiento. La dificultad está en construir el broker sin degradar la calidad.

## El concepto

### Cuatro señales de enrutamiento

1. **Clasificación de la tarea**: simple/compleja/codegen/matemáticas/chat. Puede ser un clasificador basado en reglas, un LLM pequeño (de clase Haiku a $0.25/M) o similitud de embeddings con buckets etiquetados. Salida: ruta = barata / equilibrada / frontera.

2. **Longitud del prompt**: los prompts de más de 4K tokens a menudo necesitan un modelo de frontera para mantener la coherencia. Los de menos de 500 tokens, por lo general, no.

3. **Similitud de embeddings con el conjunto de casos difíciles conocidos**: si la consulta está cerca (coseno > 0.88) de un bucket de casos difíciles conocido, escala directamente a frontera.

4. **Autoconfianza de la primera pasada**: envía al modelo barato; si los log-probs del modelo muestran baja confianza O se niega O produce lenguaje evasivo, reintenta en frontera. Aumenta la latencia P95 en ~10% del tráfico pero ahorra más del 50% en el otro 90%.

### Tres patrones

**Pre-enrutamiento** (clasificador por delante): añade ~5-10ms de latencia; el más rápido en general.

**Cascada** (primero el barato, escalar si la confianza es baja): ~1.2x la latencia mediana (ejecución del barato más verificación), ~2x en las escaladas. El mejor piso de calidad.

**Enrutamiento ensemble** (ejecutar el barato y el de frontera en paralelo sobre una muestra, elección por reward model): la máxima calidad, el máximo costo; usar solo para A/B críticos.

### Implementación

Los AI gateways (Fase 17 · 19) exponen el enrutamiento. LiteLLM tiene `router` config con fallback y enrutamiento por costo. Portkey tiene guards + enrutamiento. Kong AI Gateway tiene enrutamiento basado en plugins. El marketplace de modelos de OpenRouter expone una API de recomendación.

De código abierto: RouteLLM (LMSYS), Prompt Mule. Comercial: Not Diamond.

### La curva de precios de 2026

| Clase de modelo | Finales de 2022 | 2026 | Cambio |
|-------------|-----------|------|--------|
| Calidad de nivel GPT-4 | ~$20/M | ~$0.40/M | 50x más barato |
| Frontera (GPT-5, Claude 4) | — | ~$3-10/M | nuevo nivel |

La mayor parte de la mejora es eficiencia de servicio — las lecciones centrales de la Fase 17 · 04-09 se convirtieron en reducciones de costo del lado del proveedor. El enrutamiento te permite capturar esas ganancias en la capa de aplicación en lugar de esperar a que todos tus usuarios migren al nivel barato.

### La deriva es el riesgo real

Tu ruta envía el 40% al modelo barato. A lo largo de seis meses, la distribución de tareas se desplaza (los usuarios se vuelven más sofisticados, hacen preguntas más largas). El router no lo nota porque su clasificador fue entrenado con datos del Q1. La calidad cae en silencio. Nadie se queja con suficiente fuerza. Te enteras en un benchmark de un competidor que perdiste.

Controla las rutas mediante métricas de calidad en línea:

- Pulgar arriba / pulgar abajo del usuario por ruta.
- LLM-judge automatizado sobre una muestra aparte (5%) por ruta.
- Tasa de escalada: si la cascada está enviando >30% de las solicitudes hacia rutas superiores, el modelo barato está siendo sobre-enrutado.
- Tasa de rechazo por ruta.

### Números que deberías recordar

- Ahorros de enrutamiento en 2026 a igualdad de calidad: 20-60% en estudios de caso.
- Caída del precio de los LLM a un nivel fijo de capacidad: ~10x por año (estimación de LLMflation de a16z); unas 50x en total en el nivel GPT-4 de 2022 a 2026.
- Nivel GPT-4 en 2022 vs 2026: ~$20/M → ~$0.40/M.
- Impacto de latencia de la cascada: ~1.2x la mediana, ~2x en escaladas (~10% del tráfico).

```figure
model-cascade-router
```

## Úsalo

`code/main.py` simula pre-enrutamiento, cascada y ensemble sobre una carga de trabajo mixta. Reporta el costo combinado, la pérdida de calidad y la tasa de escalada.

## Ponlo en producción

Esta lección produce `outputs/skill-router-plan.md`. Dada una carga de trabajo y un presupuesto de calidad, elige un patrón de enrutamiento y las señales.

## Ejercicios

1. Ejecuta `code/main.py`. ¿A partir de qué piso de precisión gana la cascada al pre-enrutamiento?
2. Tu base de usuarios es 30% corporativa (consultas complejas), 70% de nivel gratuito (simples). Diseña el reparto de enrutamiento. ¿Qué métrica en línea lo controla?
3. Una ruta baja la calidad un 2% pero ahorra 40%. ¿Se lanza o no? Depende del producto — argumenta ambas posturas.
4. Implementa una verificación de confianza usando logprobs de las APIs de OpenAI / Anthropic. ¿Con qué umbral empiezas?
5. A lo largo de seis meses, la tasa de escalada sube del 8% al 22%. Diagnostica tres causas y la solución para cada una.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Enrutamiento de modelos | "broker de costos" | Elección dinámica del modelo por solicitud |
| Cascada de modelos | "primero el barato, luego escalar" | Ejecutar el barato y pasar a frontera con baja confianza |
| Pre-enrutamiento | "clasificar primero" | Clasificador por delante; sin re-ejecución |
| Enrutamiento ensemble | "elección en paralelo" | Ejecutar varios, un reward model elige el mejor |
| Tasa de escalada | "% hacia arriba" | Fracción de las solicitudes de la cascada que se escalaron |
| RouteLLM | "router de LMSYS" | Biblioteca de enrutamiento de código abierto |
| Not Diamond | "router comercial" | Producto SaaS de enrutamiento de modelos |
| Deriva | "creep del barato" | Desplazamiento de la distribución sin que el router lo note |
| Control de calidad en línea | "chequeo en vivo" | LLM-judge automatizado muestreando el tráfico en vivo |

## Lecturas adicionales

- [AbhyashSuchi — Best Practices de enrutamiento de modelos LLM 2026](https://web.archive.org/web/20260413143335/https://abhyashsuchi.in/model-routing-llm-2026-best-practices/)
- [Lukas Brunner — Auge de la optimización de inferencia 2026](https://dev.to/lukas_brunner/the-rise-of-inference-optimization-the-real-llm-infra-trend-shaping-2026-4e4o)
- [RouteLLM — artículo / código](https://github.com/lm-sys/RouteLLM)
- [Not Diamond — enrutamiento de modelos](https://www.notdiamond.ai/)
- [OpenRouter](https://openrouter.ai/) — gateway multi-modelo con primitivas de enrutamiento.