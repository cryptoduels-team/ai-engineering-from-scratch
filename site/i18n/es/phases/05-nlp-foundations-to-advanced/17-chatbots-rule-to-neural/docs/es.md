# Chatbots — De las reglas a las redes neuronales a los agentes LLM

> ELIZA respondía mediante coincidencias de patrones. DialogFlow mapeaba intenciones. GPT respondía a partir de los pesos. Claude ejecuta herramientas y verifica. Cada era resolvió el peor fallo de la anterior.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 13 (Pregunta y respuesta), Fase 5 · 14 (Recuperación de información)
**Tiempo:** ~75 minutos

## El problema

Un usuario dice: "Quiero cambiar mi vuelo." El sistema tiene que averiguar qué quiere, qué información falta, cómo obtenerla y cómo completar la acción. Luego el usuario dice: "espera, ¿y si mejor cancelo?" y el sistema tiene que recordar el contexto, cambiar de tarea y preservar el estado.

La conversación es difícil para un sistema de ML. La entrada es abierta. La salida tiene que ser coherente a lo largo de muchos turnos. El sistema puede necesitar actuar sobre el mundo (cambiar un vuelo, cobrar una tarjeta). Cada paso erróneo es visible para el usuario.

Las arquitecturas de chatbots han pasado por cuatro paradigmas; cada uno se introdujo porque el anterior fallaba de forma demasiado visible. Esta lección los recorre en orden. El panorama de producción en 2026 es un híbrido de los dos últimos.

## El concepto

![Evolución de los asistentes conversacionales: reglas, recuperación, redes neuronales y agentes](../assets/chatbot.svg)

### El medio siglo guionizado, 1950-2001

El primer paradigma no duró cinco años. Duró cincuenta. Conocer su trayectoria importa porque cada sistema de esa época es la misma máquina — hacer coincidir la entrada, emitir una respuesta predefinida, actualizar un poco de estado — y cincuenta años de añadir reglas a esa máquina nunca produjeron el caso general. Ese techo explica por qué existen los paradigmas del dos al cuatro.

**1950.** Turing esquiva la pregunta "¿pueden pensar las máquinas?" al proponer un sustituto operativo: si un interrogador no puede distinguir la máquina de una persona a través de un teletipo, la cuestión filosófica se vuelve irrelevante. La conversación se convierte en el punto de referencia del campo antes de que el campo tenga nombre.

**1956.** Llega el nombre — un taller de verano en Dartmouth acuña "inteligencia artificial" sobre la conjetura de que cada rasgo de la inteligencia "puede, en principio, describirse con tal precisión que se puede hacer que una máquina lo simule". La propuesta presupuesta dos meses para lograr un progreso sustancial.

**1966.** ELIZA lanza el truco de reflexión que construyes en el Paso 1: las reglas de descomposición extraen fragmentos de la entrada y las reglas de reensamblaje los devuelven como preguntas. Alrededor de 200 patrones en total, cero estado, cero comprensión — y aun así los usuarios le confiaban sus problemas. Weizenbaum pasó el resto de su carrera alarmado por la poca maquinaria que hizo falta.

**1972.** PARRY, construido en Stanford para modelar la paranoia, añade la pieza que faltaba a ELIZA: estado interno. Variables numéricas de miedo, ira y desconfianza se actualizan en cada turno y controlan qué guion se dispara a continuación, de modo que entradas idénticas producen respuestas distintas según la conversación hasta ese momento. En una prueba de transcripciones a ciegas, los psiquiatras distinguieron a PARRY de pacientes humanos al nivel del azar. Es el antepasado directo del condicionamiento de persona — un system prompt implementado como tres números de punto flotante. Ese mismo año, los dos bots fueron apuntados el uno contra el otro por ARPANET: un guion de terapeuta entrevistando a una máquina de estados paranoica, la primera conversación bot-a-bot sobre una red.

**1995.** ALICE escala la receta de ELIZA con AIML, un dialecto XML para pares patrón-plantilla. Unas 40.000 categorías escritas a mano, tres victorias en el Loebner Prize. Demostró la ley de escalado de los sistemas basados en reglas: más reglas compran cobertura, nunca generalidad. Cada regla es una carga que alguien debe mantener.

**2001.** SmarterChild puso la receta ante 30 millones de usuarios de mensajería instantánea y añadió búsquedas en el backend — el clima, las acciones, los horarios de cine — incrustadas en las plantillas. Si entrecierras los ojos, es invocación de herramientas disfrazada de 2001: parsear la intención, llamar a un servicio, renderizar el resultado en la respuesta.

Cincuenta años, un mecanismo, un número de reglas cada vez mayor. El paradigma terminó no porque alguien lo refutara, sino porque el costo de mantenimiento de las máquinas de estados escritas a mano crece linealmente con la cobertura, mientras que las expectativas de los usuarios crecen con lo último que vieron la semana pasada.

```figure
chatbot-lineage
```

**Basado en reglas (ELIZA, AIML, DialogFlow).** Los patrones escritos a mano hacen coincidir la entrada del usuario y producen respuestas. Los clasificadores de intención enrutan hacia flujos predefinidos. Las máquinas de estados con llenado de slots recopilan la información requerida. Funciona de forma brillante dentro del ámbito estrecho para el que fue diseñado. Falla inmediatamente fuera de él. Aún se despliega en dominios críticos para la seguridad (autenticación bancaria, reservas de aerolíneas) donde la alucinación no se tolera.

**Basado en recuperación.** Un sistema tipo FAQ. Codifica cada par (enunciado, respuesta). En tiempo de ejecución, codifica el mensaje del usuario y recupera la respuesta almacenada más cercana. Piensa en la clásica función de "artículos similares" de Zendesk. Maneja paráfrasis mejor que las reglas. Sin generación, así que sin alucinación.

**Neuronal (seq2seq).** Un encoder-decoder entrenado con registros de conversaciones. Genera respuestas desde cero. Fluido pero propenso a salidas genéricas ("No sé") y a la deriva factual. Nunca se mantiene en el tema de forma confiable. Es la razón por la que Google, Facebook y Microsoft tuvieron chatbots decepcionantes en 2016-2019.

**Agentes LLM.** Un modelo de lenguaje envuelto en un bucle que planifica, invoca herramientas y verifica resultados. No es un chatbot con un prompt largo. Un bucle de agente: planificar → invocar herramienta → observar resultado → decidir el siguiente paso. El anclaje por recuperación primero (RAG) evita que alucine. Las llamadas a herramientas le permiten realmente hacer cosas. Esta es la arquitectura de 2026.

Los cuatro paradigmas no son reemplazos secuenciales. Un chatbot de producción en 2026 pasa por los cuatro: basado en reglas para la autenticación y las acciones destructivas, recuperación para las FAQ, generación neuronal para la formulación natural, agente LLM para las consultas ambiguas y abiertas.

## Constrúyelo

### Paso 1: coincidencia de patrones basada en reglas

```python
import re


class RulePattern:
    def __init__(self, pattern, response_template):
        self.regex = re.compile(pattern, re.IGNORECASE)
        self.template = response_template


PATTERNS = [
    RulePattern(r"my name is (\w+)", "Nice to meet you, {0}."),
    RulePattern(r"i (need|want) (.+)", "Why do you {0} {1}?"),
    RulePattern(r"i feel (.+)", "Why do you feel {0}?"),
    RulePattern(r"(.*)", "Tell me more about that."),
]


def rule_based_respond(user_input):
    for pattern in PATTERNS:
        m = pattern.regex.match(user_input.strip())
        if m:
            return pattern.template.format(*m.groups())
    return "I don't understand."
```

ELIZA en 20 líneas. El truco de reflexión ("Me siento triste" → "¿Por qué te sientes triste?") es la demostración canónica del psicoterapeuta de Weizenbaum (1966). Sigue siendo instructivo.

### Paso 2: basado en recuperación (FAQ)

Este fragmento ilustrativo requiere `pip install sentence-transformers` (que incorpora torch). El `code/main.py` ejecutable de esta lección usa en su lugar una similitud de Jaccard de la biblioteca estándar, de modo que la lección corre sin dependencias externas.

```python
from sentence_transformers import SentenceTransformer
import numpy as np


FAQ = [
    ("how do i reset my password", "Go to Settings > Security > Reset Password."),
    ("how do i cancel my order", "Go to Orders, find the order, click Cancel."),
    ("what is your return policy", "30-day returns on unused items, original packaging."),
]


encoder = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
faq_questions = [q for q, _ in FAQ]
faq_embeddings = encoder.encode(faq_questions, normalize_embeddings=True)


def faq_respond(user_input, threshold=0.5):
    q_emb = encoder.encode([user_input], normalize_embeddings=True)[0]
    sims = faq_embeddings @ q_emb
    best = int(np.argmax(sims))
    if sims[best] < threshold:
        return None
    return FAQ[best][1]
```

El rechazo basado en umbral es la decisión de diseño clave. Si la mejor coincidencia no es lo bastante cercana, devuelve `None` y deja que el sistema escale.

### Paso 3: generación neuronal (línea base)

Usa un encoder-decoder pequeño afinado con instrucciones (FLAN-T5) o un modelo conversacional afinado. Inutilizable en producción por sí solo en 2026 (contradicciones, deriva fuera de tema, disparates factuales), pero se despliega dentro de sistemas híbridos para la formulación natural. Los modelos decoder-only tipo DialoGPT necesitan separadores de turno explícitos y manejo del EOS para producir respuestas coherentes; un pipeline text2text de FLAN-T5 funciona sin necesidad de ajustes para un ejemplo didáctico.

```python
from transformers import pipeline

chatbot = pipeline("text2text-generation", model="google/flan-t5-small")

response = chatbot("Respond politely to: Hi there!", max_new_tokens=40)
print(response[0]["generated_text"])
```

### Paso 4: bucle de agente LLM

La forma de producción de 2026:

```python
def agent_loop(user_message, tools, llm, max_steps=5):
    history = [{"role": "user", "content": user_message}]
    for _ in range(max_steps):
        response = llm(history, tools=tools)
        tool_call = response.get("tool_call")
        if tool_call:
            tool_name = tool_call.get("name")
            args = tool_call.get("arguments")
            if not isinstance(tool_name, str) or tool_name not in tools:
                history.append({"role": "assistant", "tool_call": tool_call})
                history.append({"role": "tool", "name": str(tool_name), "content": f"error: unknown tool {tool_name!r}"})
                continue
            if not isinstance(args, dict):
                history.append({"role": "assistant", "tool_call": tool_call})
                history.append({"role": "tool", "name": tool_name, "content": f"error: arguments must be a dict, got {type(args).__name__}"})
                continue
            fn = tools[tool_name]
            result = fn(**args)
            history.append({"role": "assistant", "tool_call": tool_call})
            history.append({"role": "tool", "name": tool_name, "content": result})
        else:
            return response["content"]
    return "I could not complete the task in the step budget."
```

Tres cosas que nombrar. Las herramientas son funciones que el LLM puede invocar. El bucle termina cuando el LLM devuelve una respuesta final en lugar de una llamada a herramienta. El presupuesto de pasos evita bucles infinitos en tareas ambiguas.

La producción real añade: anclaje por recuperación primero (inyectar documentos relevantes antes de cada llamada al LLM), salvaguardas (rechazar acciones destructivas sin confirmación), observabilidad (registrar cada paso) y evaluaciones (comprobaciones automatizadas de que el comportamiento del agente se mantiene dentro de la especificación).

### Paso 5: enrutamiento híbrido

```python
def hybrid_chat(user_input):
    if is_destructive_action(user_input):
        return structured_flow(user_input)

    faq_answer = faq_respond(user_input, threshold=0.6)
    if faq_answer:
        return faq_answer

    return agent_loop(user_input, tools, llm)


def is_destructive_action(text):
    danger_words = ["delete", "cancel", "charge", "refund", "transfer"]
    return any(w in text.lower() for w in danger_words)
```

El patrón: reglas deterministas para todo lo destructivo, recuperación para las FAQ predefinidas, agentes LLM para todo lo demás. Esto es lo que se despliega en los sistemas de atención al cliente en 2026.

## Úsalo

El stack de 2026:

| Caso de uso | Arquitectura |
|---------|---------------|
| Reservas, pagos, autenticación | Máquinas de estados basadas en reglas + llenado de slots |
| FAQ de atención al cliente | Recuperación sobre respuestas curadas |
| Chat de ayuda abierto | Agente LLM con RAG + llamadas a herramientas |
| Herramientas internas / asistentes de IDE | Agente LLM con llamadas a herramientas (buscar, leer, escribir) |
| Chatbots de compañía / de personajes | LLM afinado con system prompt de persona, recuperación sobre el conocimiento |

Usa siempre enrutamiento híbrido en producción. Ninguna arquitectura por sí sola maneja bien todas las solicitudes. La capa de enrutamiento en sí suele ser un pequeño clasificador de intención.

## Modos de fallo que aun así llegan a producción

- **Fabricación confiada.** El agente LLM afirma haber completado una acción que no completó. Mitigación: verificar los resultados, registrar las llamadas a herramientas, nunca dejar que el LLM afirme haber hecho algo sin un retorno exitoso de la herramienta.
- **Inyección de prompt (prompt injection).** El usuario inserta texto que sobrescribe el system prompt. Clasificada como LLM01 en el OWASP Top 10 for LLM Applications 2025. Dos variantes: inyección directa (pegada en el chat) e inyección indirecta (oculta en documentos, correos electrónicos o salidas de herramientas que el agente lee).

  Las tasas de ataque varían según el escenario. Las tasas de éxito medidas oscilan entre ~0,5 % y ~8,5 % en los modelos frontera en benchmarks generales de uso de herramientas y de programación. Configuraciones concretas de alto riesgo (ataques adaptativos contra agentes de programación con IA, orquestación vulnerable) han llegado a ~84 %. Los CVE en producción incluyen EchoLeak (CVE-2025-32711, CVSS 9.3) — un fallo de exfiltración de datos zero-click en Microsoft 365 Copilot activado por un correo electrónico controlado por el atacante.

  Mitigaciones: tratar la entrada del usuario como no confiable durante todo el bucle; sanear antes de las llamadas a herramientas; aislar las salidas de las herramientas del prompt principal; usar el patrón Plan-Verify-Execute (PVE), donde el agente planifica primero y luego verifica cada acción contra ese plan antes de ejecutarla (esto impide que los resultados de las herramientas inyecten nuevas acciones no planificadas); exigir confirmación del usuario para las acciones destructivas; aplicar el principio de mínimo privilegio a los alcances de las herramientas.

  Ninguna cantidad de ingeniería de prompts elimina por completo este riesgo. Se requieren capas externas de defensa en tiempo de ejecución (LLM Guard, validación de listas de permitidos, detección de anomalías semánticas).
- **Desvío de alcance.** El agente se sale de la tarea porque una llamada a herramienta devolvió información tangencialmente relacionada. Mitigación: contratos de herramientas estrechos; mantener el system prompt enfocado; añadir evaluaciones para la tasa de desvío.
- **Bucles infinitos.** El agente sigue invocando la misma herramienta. Mitigación: presupuesto de pasos, deduplicación de llamadas a herramientas, un LLM juez que determine "¿estamos progresando?".
- **Agotamiento de la ventana de contexto.** Las conversaciones largas empujan los primeros turnos fuera del contexto. Mitigación: resumir los turnos más antiguos, recuperar los turnos pasados relevantes por similitud o usar un modelo de contexto largo.

## Desplíegalo

Guarda como `outputs/skill-chatbot-architect.md`:

```markdown
---
name: chatbot-architect
description: Diseña una pila de chatbot para un caso de uso dado.
version: 1.0.0
phase: 5
lesson: 17
tags: [nlp, agents, chatbot]
---

Dado un contexto de producto (necesidad del usuario, restricciones de cumplimiento, herramientas disponibles, volumen de datos), devuelves:

1. Arquitectura. Basada en reglas, recuperación, neuronal, agente LLM o híbrida (especifica qué rutas van a dónde).
2. Elección de LLM si aplica. Nombra la familia de modelos (Claude, GPT-4, Llama-3.1, Mixtral). Adéciala a la calidad y el coste del uso de herramientas.
3. Estrategia de anclaje. Fuentes de RAG, método de recuperación (véase la lección 14), contratos de herramientas.
4. Plan de evaluación. Tasa de éxito de tareas, corrección de llamadas a herramientas, tasa de fuera de tarea, tasa de alucinación en diálogos reservados.

Rechaza recomendar un agente puramente LLM para cualquier acción destructiva (pagos, eliminación de cuentas, modificación de datos) sin un flujo de confirmación estructurado. Rechaza omitir la auditoría de inyección de prompt si el agente tiene acceso de escritura a algo.
```

## Ejercicios

1. **Fácil.** Implementa el respond basado en reglas de arriba con 10 patrones para un bot de pedidos de cafetería. Prueba los casos límite: pedidos dobles, modificaciones, cancelación, intención poco clara.
2. **Medio.** Construye un híbrido FAQ + fallback a LLM. 50 entradas de FAQ predefinidas para un producto SaaS, fallback a LLM con recuperación sobre el sitio de documentación. Mide la tasa de rechazo y la exactitud sobre 100 preguntas reales de soporte.
3. **Difícil.** Implementa el bucle de agente de arriba con tres herramientas (search, read-user-data, send-email). Ejecuta una evaluación con 50 escenarios de prueba que incluyan intentos de inyección de prompt. Reporta la tasa de desvío, la tasa de tareas fallidas y cualquier inyección exitosa.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|-----------------|-----------------------|
| Intención | Lo que el usuario quiere | Etiqueta categórica (book_flight, reset_password). Se enruta a un manejador. |
| Slot | Un dato | Parámetro que el bot necesita (fecha, destino). El slot filling es la secuencia de preguntas. |
| RAG | Recuperación más generación | Recuperar los documentos relevantes y luego anclar con ellos la respuesta del LLM. |
| Llamada a herramienta | Invocación de función | El LLM emite una llamada estructurada con nombre + argumentos. El runtime la ejecuta y devuelve el resultado. |
| Bucle de agente | Planificar, actuar, verificar | Controlador que ejecuta llamadas al LLM intercaladas con llamadas a herramientas hasta completar la tarea. |
| Inyección de prompt | El usuario ataca el prompt | Entrada maliciosa que intenta sobrescribir el system prompt. |

## Lecturas adicionales

- [Turing (1950). Computing Machinery and Intelligence](https://academic.oup.com/mind/article/LIX/236/433/986238) — el artículo que hizo de la conversación el punto de referencia del campo.
- [Weizenbaum (1966). ELIZA — A Computer Program For the Study of Natural Language Communication](https://web.stanford.edu/class/cs124/p36-weizenabaum.pdf) — el artículo original del chatbot basado en reglas.
- [Colby, Weber, Hilf (1971). Artificial Paranoia](https://doi.org/10.1016/0004-3702(71)90002-6) — la arquitectura de variables de afecto de PARRY, el primer chatbot con estado.
- [Thoppilan et al. (2022). LaMDA: Language Models for Dialog Applications](https://arxiv.org/abs/2201.08239) — el último artículo de Google sobre chatbots neuronales, justo antes de que los agentes LLM dominaran el panorama.
- [Yao et al. (2022). ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629) — el artículo que dio nombre al patrón del bucle de agente.
- [La guía de Anthropic sobre cómo construir agentes efectivos](https://www.anthropic.com/research/building-effective-agents) — orientación de producción de 2024 que sigue siendo válida en 2026.
- [Greshake et al. (2023). Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection](https://arxiv.org/abs/2302.12173) — el artículo clásico sobre inyección de prompt.
- [OWASP Top 10 for LLM Applications 2025 — LLM01 Prompt Injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/) — el ranking que convirtió la inyección de prompt en la principal preocupación de seguridad.
- [AWS — Securing Amazon Bedrock Agents against Indirect Prompt Injections](https://aws.amazon.com/blogs/machine-learning/securing-amazon-bedrock-agents-a-guide-to-safeguarding-against-indirect-prompt-injections/) — defensas prácticas en la capa de orquestación, incluidos el patrón Plan-Verify-Execute y los flujos de confirmación del usuario.
- [EchoLeak (CVE-2025-32711)](https://www.vectra.ai/topics/prompt-injection) — el CVE canónico de exfiltración de datos zero-click por inyección indirecta de prompt. Caso de referencia de por qué los agentes con acceso de escritura necesitan defensas en tiempo de ejecución.