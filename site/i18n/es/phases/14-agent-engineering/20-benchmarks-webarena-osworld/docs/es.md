# Benchmarks: WebArena y OSWorld

> WebArena evalúa la capacidad de agentes web en cuatro aplicaciones autoalojadas. OSWorld evalúa la capacidad de agentes de escritorio en Ubuntu, Windows y macOS. Al lanzarse (2023–2024), ambos mostraron una gran brecha entre los mejores agentes y los humanos. La brecha se estrecha; los modos de fallo no han cambiado.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 19 (SWE-bench, GAIA)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Describir las cuatro aplicaciones autoalojadas de WebArena y por qué importa la evaluación basada en ejecución.
- Explicar por qué OSWorld usa capturas de pantalla reales del sistema operativo en lugar de APIs de accesibilidad.
- Nombrar los dos modos de fallo principales de OSWorld: GUI grounding y conocimiento operativo.
- Resumir qué añaden OSWorld-G y OSWorld-Human sobre el benchmark base.

## El problema

Los agentes generalistas pueden invocar herramientas. ¿Pueden manejar un navegador a lo largo de 20 clics para completar la compra en una tienda? ¿Pueden configurar una máquina Linux usando solo teclado y ratón? Estas son las preguntas que responden WebArena y OSWorld.

## El concepto

### WebArena (Zhou et al., ICLR 2024)

- 812 tareas de horizonte largo en cuatro aplicaciones web autoalojadas: un sitio de compras, un foro, una herramienta de desarrollo tipo GitLab y un CMS de negocio.
- Más utilidades: mapa, calculadora, scratchpad.
- La evaluación se basa en la ejecución mediante APIs de gym — ¿se realizó el pedido?, ¿se cerró el issue?, ¿se actualizó la página del CMS?
- En el lanzamiento: el mejor agente con GPT-4 logró 14.41% de éxito frente al 78.24% humano.

El enfoque autoalojado importa: el benchmark no da resultados erráticos porque las aplicaciones objetivo están fijadas en versiones concretas y son reproducibles.

### Extensiones

- **VisualWebArena** — tareas con grounding visual donde el éxito depende de interpretar imágenes (capturas de pantalla como observaciones de primera clase).
- **TheAgentCompany** (dic. de 2024) — añade terminal y programación; más parecido a un entorno real de trabajo remoto.

### OSWorld (Xie et al., NeurIPS 2024)

- 369 tareas reales de computadora en Ubuntu, Windows y macOS.
- Control libre por teclado y ratón de aplicaciones reales.
- Capturas de pantalla de 1920×1080 como observación.
- En el lanzamiento: el mejor modelo logró 12.24% frente al 72.36% humano.

### Modos de fallo principales

1. **GUI grounding.** Mapeo píxel → elemento. Los modelos tienen dificultades para localizar elementos de la UI de forma fiable en 1920×1080.
2. **Conocimiento operativo.** Qué menú contiene la configuración, qué atajo de teclado, qué panel de preferencias. Una cola de conocimiento que los humanos acumulan durante años.

### Trabajos posteriores

- **OSWorld-G** — suite de grounding de 564 muestras + conjunto de entrenamiento Jedi. Desacopla el grounding de la planificación para que puedas medirlos por separado.
- **OSWorld-Human** — trayectorias de acciones gold curadas manualmente. Muestra que los mejores agentes usan 1.4-2.7x más pasos de los necesarios (la brecha de eficiencia de trayectoria).

### Por qué esto importa

Claude computer use, OpenAI CUA y Gemini 2.5 Computer Use (Lección 21) se entrenan todos con cargas de trabajo moldeadas por WebArena y OSWorld. Los benchmarks son el objetivo; los modelos de producción son la respuesta entregada.

### Dónde falla el benchmarking

- **Evaluaciones solo con capturas de pantalla.** OSWorld está orientado a capturas de pantalla; evaluar sobre OSWorld a un agente que usa DOM o APIs de accesibilidad omite el desafío del grounding.
- **Ignorar la longitud de la trayectoria.** Puntuar solo la tasa de éxito pasa por alto la ineficiencia de 1.4-2.7x en pasos que revela OSWorld-Human.
- **Aplicaciones autoalojadas desactualizadas.** Las apps de WebArena fijan versiones específicas; actualizar sin volver a curar rompe la comparabilidad.

```figure
ae-agent-human-gap
```

## Constrúyelo

`code/main.py` implementa un harness de juguete para agentes web:

- Una máquina de estados mínima de una "app de compras": list_items, add_to_cart, checkout.
- Trayectorias gold para 3 tareas.
- Un agente basado en un script que intenta cada tarea.
- Un evaluador basado en ejecución (comprobación de estado) y una métrica de eficiencia de trayectoria (pasos frente al gold).

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: tasa de éxito por tarea y eficiencia de trayectoria, siguiendo la metodología de OSWorld-Human.

## Úsalo

- **WebArena Verified** autoalojado en un clúster interno para evaluación continua.
- **OSWorld** en una flota de VMs para agentes de escritorio.
- **Agentes de uso de computadora** (Lección 21) — Claude, OpenAI CUA, Gemini — todos entrenados con cargas de trabajo como estas.
- **Tus propios flujos de producto** — captura trayectorias gold para tus 20 tareas principales; ejecuta agentes contra ellas cada semana.

## Lánzalo

`outputs/skill-web-desktop-harness.md` construye un harness de agente web/de escritorio con evaluación basada en ejecución y métrica de eficiencia de trayectoria.

## Ejercicios

1. Extiende el harness de juguete con una segunda aplicación (un foro). Escribe 3 tareas con sus trayectorias gold.
2. Añade el reporte de eficiencia de trayectoria por tarea. En tu versión de juguete, ¿el agente usa 1x, 2x o 3x los pasos del gold?
3. Implementa una herramienta "distractora" — una que la trayectoria gold nunca usa. ¿Se deja tentar el agente basado en un script?
4. Lee OSWorld-G. ¿Cómo separarías los fallos de grounding de los fallos de planificación en tus propias evaluaciones?
5. Lee el README de las apps de WebArena. ¿Qué se rompe al actualizar una de las versiones fijadas de las aplicaciones?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|------------------------|
| WebArena | "Benchmark de agentes web" | 812 tareas en 4 aplicaciones autoalojadas; evaluación al estilo gym |
| VisualWebArena | "Visual WebArena" | WebArena con grounding visual; las capturas de pantalla son las observaciones |
| OSWorld | "Benchmark de agentes de escritorio" | 369 tareas en Ubuntu/Windows/macOS reales |
| GUI grounding | "Mapeo de píxel a elemento" | El modelo localiza elementos de la UI en 1920x1080 |
| Conocimiento operativo | "Conocimiento del SO" | Qué menú, qué atajo, qué panel de preferencias |
| OSWorld-G | "Suite de grounding" | 564 muestras solo de grounding + conjunto de entrenamiento |
| OSWorld-Human | "Trayectorias gold" | Secuencias de acciones expertas creadas manualmente para medir la eficiencia |
| Eficiencia de trayectoria | "Pasos sobre el gold" | Pasos del agente divididos por el mínimo humano |

## Lecturas adicionales

- [Zhou et al., WebArena (arXiv:2307.13854)](https://arxiv.org/abs/2307.13854) — benchmark web de cuatro aplicaciones
- [Xie et al., OSWorld (arXiv:2404.07972)](https://arxiv.org/abs/2404.07972) — benchmark de escritorio multi-OS
- [Anthropic, Introducing computer use](https://www.anthropic.com/news/3-5-models-and-computer-use) — la capacidad de Claude, moldeada por los benchmarks
- [OpenAI, Computer-Using Agent](https://openai.com/index/computer-using-agent/) — cifras de OSWorld y WebArena