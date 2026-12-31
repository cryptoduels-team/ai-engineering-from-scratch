# Agentes de navegador y tareas web de horizonte largo

> ChatGPT agent (julio de 2025) fusionó Operator y deep research en un único agente de navegador/terminal y estableció el SOTA en BrowseComp con 68.9%. OpenAI cerró Operator el 31 de agosto de 2025 — una consolidación en la capa de producto. La adquisición de Vercept por parte de Anthropic llevó a Claude Sonnet en OSWorld de menos del 15% a 72.5%. WebArena-Verified (ServiceNow, ICLR 2026) corrigió la tasa de falsos negativos de ~11.3% del WebArena original y lanzó el subconjunto Hard de 258 tareas. Las cifras son reales. La superficie de ataque también: el jefe de Preparedness de OpenAI declaró públicamente que la inyección indirecta de prompts en agentes de navegador "no es un bug que se pueda parchear por completo". Ataques documentados en 2025–2026: Tainted Memories (CSRF en Atlas), HashJack (Cato Networks) y secuestros de un clic en Perplexity Comet.

**Tipo:** Aprendizaje
**Lenguajes:** Python (stdlib, modelo de superficie de ataque por inyección indirecta de prompts), TypeScript
**Prerrequisitos:** Fase 15 · 10 (Modos de permisos), Fase 15 · 01 (Agentes de horizonte largo)
**Tiempo:** ~45 minutos

## El problema

Un agente de navegador es un agente de horizonte largo que lee contenido no confiable y ejecuta acciones con consecuencias. Cada página que el agente visita es una entrada que el usuario no escribió. Cada formulario de cada página es un canal de comandos potencial. El corpus de ataques de 2025–2026 muestra que esto no es hipotético: Tainted Memories permite a un atacante vincular instrucciones maliciosas a la memoria del agente mediante una página manipulada; HashJack oculta comandos en fragmentos de URL que el agente visita; los secuestros en Perplexity Comet requieren un solo clic.

El panorama defensivo es incómodo. El jefe de Preparedness de OpenAI dijo en voz alta la parte que normalmente se calla: la inyección indirecta de prompts "no es un bug que se pueda parchear por completo". Esto ocurre porque el ataque vive en la frontera entre leer y actuar del agente, que es difusa a nivel arquitectónico — cualquier token que el modelo lee podría, en principio, leerse como una instrucción.

Esta lección nombra la superficie de ataque, nombra el panorama de benchmarks (BrowseComp, OSWorld, WebArena-Verified) y modela un escenario mínimo de inyección indirecta de prompts para que puedas razonar sobre defensas reales en las lecciones 14 y 18.

## El concepto

### El panorama de 2026, un párrafo por sistema

**ChatGPT agent (OpenAI).** Lanzado en julio de 2025. Unifica Operator (navegación) y Deep Research (investigación de varias horas). El Operator independiente se cerró el 31 de agosto de 2025. SOTA en BrowseComp con 68.9%; resultados sólidos en OSWorld y WebArena-Verified.

**Claude Sonnet + Vercept (Anthropic).** La adquisición de Vercept por parte de Anthropic se centró en capacidades de computer use. Llevó a Claude Sonnet en OSWorld de <15% a 72.5%. Claude Computer Use se distribuye como una API de herramientas.

**Gemini 3 Pro con Browser Use (DeepMind).** La integración de Browser Use incorpora controles de computer use; FSF v3 (abril de 2026, lección 20) realiza un seguimiento de la autonomía específicamente en el dominio de I+D de ML.

**WebArena-Verified (ServiceNow, ICLR 2026).** Corrige un problema bien documentado: el WebArena original tenía una tasa de falsos negativos de ~11.3% (tareas marcadas como fallidas que en realidad estaban resueltas). La versión Verified recalifica con criterios de éxito curados humanamente y añade un subconjunto Hard de 258 tareas (artículo de ICLR 2026, openreview.net/forum?id=94tlGxmqkN).

### BrowseComp vs OSWorld vs WebArena

| Benchmark | Qué mide | Horizonte |
|---|---|---|
| BrowseComp | Encontrar hechos específicos en la web abierta bajo presión de tiempo | minutos |
| OSWorld | Un agente que opera un escritorio completo (ratón, teclado, shell) | decenas de minutos |
| WebArena-Verified | Tareas web transaccionales en sitios simulados | minutos |
| Hard subset | Tareas de WebArena-Verified con transiciones de estado entre varias páginas | decenas de minutos |

Ejes distintos. Una puntuación alta en BrowseComp indica que el agente encuentra hechos; no indica que el agente pueda reservar un vuelo. La puntuación en OSWorld está más cerca de "¿funciona en mi escritorio?". WebArena-Verified está más cerca de "¿puede completar un flujo?". Cualquier decisión de producción necesita el benchmark que coincida con la distribución de tareas.

### La superficie de ataque, nombrada

1. **Inyección indirecta de prompts.** El contenido de una página no confiable contiene instrucciones. El agente las lee. El agente las ejecuta. Ejemplos públicos: Kai Greshake et al. (2024), artículo de Tainted Memories (2025), HashJack (2026, Cato Networks).
2. **Inyección por fragmento de URL / query.** El `#fragment` o la query string de una URL rastreada contiene comandos. Nunca se renderiza de forma visible; aun así queda dentro del contexto del agente.
3. **Ataques de vinculación de memoria.** La página instruye al agente para escribir una memoria persistente (la lección 12 cubre el estado duradero). En la siguiente sesión, la memoria dispara el payload sin desencadenante visible.
4. **Ataques con forma de CSRF sobre sesiones autenticadas.** Clase Tainted Memories: el agente está autenticado en algún servicio; la página del atacante emite peticiones de cambio de estado que el agente ejecuta con las cookies del usuario.
5. **Secuestro de un clic.** Un botón visualmente inofensivo lleva asociado un payload que el agente sigue. Clase Comet.
6. **Agujeros de Content-Security-Policy en la superficie anfitriona del agente.** Las capas de renderizado y de herramientas pueden ser por sí mismas vectores de ataque; la pila de navegador dentro de un agente de navegador es amplia.

### Por qué "no es plenamente parcheable"

El ataque es isomórfico a la capacidad del agente. El agente debe leer contenido no confiable para hacer su trabajo. Cualquier contenido que el agente lee podría contener instrucciones. Cualquier instrucción que el agente sigue podría no estar alineada con la petición real del usuario. Las defensas (fronteras de confianza, clasificadores, listas de herramientas permitidas, HITL en acciones con consecuencias) elevan el coste del ataque y reducen su radio de impacto. No cierran la clase.

Es el mismo patrón de razonamiento que el teorema de Lob (lección 8): el agente no puede probar que el siguiente token es seguro; solo puede montar un sistema en el que los tokens inseguros sean más detectables.

### Postura defensiva que realmente se despliega

- **Frontera de lectura / escritura.** Leer nunca tiene consecuencias. Escribir (enviar un formulario, publicar contenido, llamar a una herramienta con efectos secundarios) exige una nueva aprobación humana si el contenido que inicia la acción procede de fuera de la frontera de confianza.
- **Lista de herramientas permitidas por tarea.** El agente puede navegar; no puede iniciar una transferencia bancaria a menos que esa herramienta se haya habilitado explícitamente para la tarea. La lección 13 cubre los presupuestos.
- **Aislamiento de sesión.** Las sesiones del agente de navegador se ejecutan solo con credenciales acotadas. Sin autenticación de producción, sin correo personal. Se conservan registros de cada petición HTTP para auditoría.
- **Saneador de contenido.** El HTML obtenido se limpia de patrones conocidos como maliciosos antes de concatenarse en el contexto del modelo. (Reduce los ataques sencillos; no detiene payloads sofisticados.)
- **HITL en acciones con consecuencias.** Patrón de proponer y luego confirmar (lección 15).
- **Tokens canario en memoria.** Si se dispara una entrada de memoria, el usuario lo ve (lección 14).

```figure
injection-boundary
```

## Úsalo

`code/main.py` modela una ejecución mínima de un agente de navegador contra tres páginas sintéticas. Una página es benigna, otra tiene un bloque de inyección directa de prompts en el texto visible y otra tiene una inyección por fragmento de URL (no visible, pero dentro del contexto del agente). El script muestra (a) qué haría un agente ingenuo, (b) qué detecta una frontera de lectura/escritura, (c) qué detecta un saneador y (d) qué no detecta ninguno de los dos.

## Ponlo en producción

`outputs/skill-browser-agent-trust-boundary.md` delimita el alcance de un despliegue propuesto de agente de navegador: qué zonas de confianza toca, qué está autorizado a escribir y qué defensas deben estar presentes antes de la primera ejecución.

## Ejercicios

1. Ejecuta `code/main.py`. Identifica qué ataque detecta el saneador pero no la frontera de lectura/escritura, y qué ataque detecta solo la frontera de lectura/escritura.

2. Amplía el saneador para detectar una clase de inyección por fragmento de URL al estilo de HashJack. Mide la tasa de falsos positivos sobre URLs benignas con fragmentos legítimos.

3. Elige un flujo de trabajo real de agente de navegador que conozcas (p. ej., "reservar un vuelo"). Enumera cada lectura y cada escritura. Marca qué escrituras necesitan HITL y por qué.

4. Lee el artículo de ICLR 2026 de WebArena-Verified. Identifica una categoría de tarea en la que la puntuación del WebArena original no era fiable y explica cómo la resuelve el subconjunto Verified.

5. Diseña un canario de memoria para un entorno de agente de navegador. ¿Qué almacenarías, dónde, y qué activa la alarma?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---|---|---|
| Inyección indirecta de prompts | "Texto malicioso en una página" | Contenido no confiable en una página que el agente lee contiene instrucciones que el agente ejecuta |
| Tainted Memories | "Ataque a la memoria" | El agente escribe una instrucción suministrada por el atacante en memoria duradera; se activa en la siguiente sesión |
| HashJack | "Ataque por fragmento de URL" | Un payload oculto en el fragmento de URL / query string está en el contexto del agente pero no se renderiza de forma visible |
| Secuestro de un clic | "Botón malicioso" | Una affordance visible lleva asociado un payload posterior que el agente ejecuta |
| BrowseComp | "Benchmark de búsqueda web" | Encontrar hechos específicos en la web abierta; horizonte de minutos |
| OSWorld | "Benchmark de escritorio" | Control completo del SO; tareas de GUI de varios pasos |
| WebArena-Verified | "Benchmark de tareas web corregido" | WebArena recalificado por ServiceNow con subconjunto Hard |
| Frontera de lectura/escritura | "Compuerta de efectos secundarios" | Leer nunca tiene consecuencias; escribir exige una nueva aprobación si el contenido está fuera de la frontera de confianza |

## Lecturas adicionales

- [OpenAI — Introducing ChatGPT agent](https://openai.com/index/introducing-chatgpt-agent/) — fusión de Operator y deep research; SOTA en BrowseComp.
- [OpenAI — Computer-Using Agent](https://openai.com/index/computer-using-agent/) — el linaje de Operator y la arquitectura que se convirtió en ChatGPT agent.
- [Zhou et al. — WebArena](https://webarena.dev/) — el benchmark original.
- [WebArena-Verified (OpenReview)](https://openreview.net/forum?id=94tlGxmqkN) — el artículo del subconjunto corregido de ICLR 2026.
- [Anthropic — Measuring agent autonomy in practice](https://www.anthropic.com/research/measuring-agent-autonomy) — incluye una discusión de la superficie de ataque para agentes de computer use.