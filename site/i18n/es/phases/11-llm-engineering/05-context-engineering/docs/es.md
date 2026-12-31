# Ingeniería de contexto: ventanas, presupuestos, memoria y recuperación

> La ingeniería de prompts es un subconjunto. La ingeniería de contexto es el juego completo. Un prompt es una cadena que escribes. El contexto es todo lo que entra en la ventana del modelo: instrucciones del sistema, documentos recuperados, definiciones de herramientas, historial de conversación, ejemplos few-shot y el propio prompt. Los mejores ingenieros de IA de 2026 son ingenieros de contexto. Deciden qué entra, qué se queda fuera y en qué orden.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 10 (LLMs from Scratch), Fase 11 Lección 01-02
**Tiempo:** ~90 minutos
**Related:** Fase 11 · 15 (Prompt Caching) — el diseño amigable con la caché es una extensión de la ingeniería de contexto. Fase 5 · 28 (Long-Context Evaluation) para ver cómo medir el lost-in-the-middle con NIAH/RULER.

## Objetivos de aprendizaje

- Calcular presupuestos de tokens entre todos los componentes de la ventana de contexto (system prompt, herramientas, historial, documentos recuperados, margen de generación)
- Implementar estrategias de gestión de la ventana de contexto: truncamiento, resumen y ventana deslizante para el historial de conversación
- Priorizar y ordenar los componentes del contexto para maximizar la atención del modelo sobre la información más relevante
- Construir un ensamblador de contexto que asigne tokens dinámicamente según el tipo de consulta y el espacio disponible en la ventana

## El problema

Claude Opus 4.7 tiene una ventana de 200K tokens (1M en beta). GPT-5 tiene 400K. Gemini 3 Pro tiene 2M. Llama 4 afirma 10M. Estos números suenan enormes hasta que los llenas.

Aquí hay un desglose real para un asistente de programación. System prompt: 500 tokens. Definiciones de herramientas para 50 herramientas: 8.000 tokens. Documentación recuperada: 4.000 tokens. Historial de conversación (10 turnos): 6.000 tokens. Consulta actual del usuario: 200 tokens. Presupuesto de generación (salida máxima): 4.000 tokens. Total: 22.700 tokens. Eso es solo el 18% de una ventana de 128K.

Pero la atención no escala linealmente con la longitud del contexto. Un modelo con 128K tokens de contexto paga un coste de atención cuadrático ($O(n^2)$ en vanilla transformers, aunque la mayoría de los modelos en producción usan variantes de atención eficientes). Más importante aún: la precisión de la recuperación se degrada. La prueba "Needle in a Haystack" muestra que a los modelos les cuesta encontrar información colocada en el medio de contextos largos. La investigación de Liu et al. (2023) mostró que los LLM recuperan la información del inicio y del final de contextos largos con precisión casi perfecta, pero la precisión cae 10-20% para la información colocada en el medio (posiciones 40-70% del contexto). Este efecto "lost-in-the-middle" varía según el modelo pero afecta a todas las arquitecturas actuales.

La lección práctica: tener 200K tokens disponibles no significa que usar 200K tokens sea efectivo. Un contexto de 10K tokens cuidadosamente curado suele superar a un contexto de 100K tokens volcado sin criterio. La ingeniería de contexto es la disciplina de maximizar la relación señal/ruido dentro de la ventana de contexto.

Cada token que pones en la ventana desplaza un token que podría llevar información más relevante. Cada definición de herramienta irrelevante, cada turno de conversación obsoleto, cada chunk de texto recuperado que no responde a la pregunta -- cada uno hace que el modelo sea ligeramente peor en la tarea.

## El concepto

### La ventana de contexto es un recurso escaso

Piensa en la ventana de contexto como la RAM, no como el disco. Es rápida y de acceso directo, pero limitada. No cabe todo. Debes elegir.

```mermaid
graph TD
    subgraph Window["Ventana de contexto (128K tokens)"]
        direction TB
        S["System Prompt\n~500 tokens"] --> T["Definiciones de herramientas\n~2K-8K tokens"]
        T --> R["Contexto recuperado\n~2K-10K tokens"]
        R --> H["Historial de conversación\n~2K-20K tokens"]
        H --> F["Ejemplos few-shot\n~1K-3K tokens"]
        F --> Q["Consulta del usuario\n~100-500 tokens"]
        Q --> G["Presupuesto de generación\n~2K-8K tokens"]
    end

    style S fill:#1a1a2e,stroke:#e94560,color:#fff
    style T fill:#1a1a2e,stroke:#0f3460,color:#fff
    style R fill:#1a1a2e,stroke:#ffa500,color:#fff
    style H fill:#1a1a2e,stroke:#51cf66,color:#fff
    style F fill:#1a1a2e,stroke:#9b59b6,color:#fff
    style Q fill:#1a1a2e,stroke:#e94560,color:#fff
    style G fill:#1a1a2e,stroke:#0f3460,color:#fff
```

Cada componente compite por el espacio. Añadir más definiciones de herramientas significa menos espacio para el historial de conversación. Añadir más contexto recuperado significa menos espacio para ejemplos few-shot. La ingeniería de contexto es el arte de asignar este presupuesto para maximizar el rendimiento de la tarea.

### Lost-in-the-Middle

El hallazgo empírico más importante de la ingeniería de contexto. Los modelos atienden mejor a la información al principio y al final del contexto. La información del medio recibe puntuaciones de atención más bajas y es más probable que se ignore.

Liu et al. (2023) lo probaron de forma sistemática. Colocaron un documento relevante entre 20 documentos irrelevantes en distintas posiciones y midieron la precisión de las respuestas. Cuando el documento relevante estaba primero o último, la precisión era de 85-90%. Cuando estaba en el medio (posición 10 de 20), la precisión bajaba a 60-70%.

Esto tiene implicaciones directas de ingeniería:

- Pon la información más importante primero (system prompt, instrucciones críticas)
- Pon la consulta actual y el contexto más relevante al final (el sesgo de recencia ayuda)
- Trata el medio del contexto como la zona de menor prioridad
- Si debes incluir información en el medio, duplica el punto clave al final

```mermaid
graph LR
    subgraph Attention["Distribución de atención a lo largo del contexto"]
        direction LR
        P1["Posición 0-20%\nATENCIÓN ALTA\n(system prompt)"]
        P2["Posición 20-40%\nMODERADA"]
        P3["Posición 40-70%\nATENCIÓN BAJA\n(lost in the middle)"]
        P4["Posición 70-90%\nMODERADA"]
        P5["Posición 90-100%\nATENCIÓN ALTA\n(consulta actual)"]
    end

    style P1 fill:#51cf66,color:#000
    style P2 fill:#ffa500,color:#000
    style P3 fill:#ff6b6b,color:#fff
    style P4 fill:#ffa500,color:#000
    style P5 fill:#51cf66,color:#000
```

### Componentes del contexto

**System prompt**: establece la persona, las restricciones y las reglas de comportamiento. Va primero y se mantiene constante entre turnos. Claude Code usa unos 6.000 tokens para su system prompt, incluyendo definiciones de herramientas e instrucciones de comportamiento. Mantenlo conciso. Cada palabra del system prompt se repite en cada llamada a la API.

**Definiciones de herramientas**: cada herramienta añade 50-200 tokens (nombre, descripción, esquema de parámetros). 50 herramientas a 150 tokens cada una son 7.500 tokens antes de que ocurra ninguna conversación. La selección dinámica de herramientas -- incluir solo las relevantes para la consulta actual -- puede reducir esto en un 60-80%.

**Contexto recuperado**: documentos de una base de datos vectorial, resultados de búsqueda, contenidos de archivos. La calidad de la recuperación determina directamente la calidad de la respuesta. Una mala recuperación es peor que ninguna -- llena la ventana de ruido y desorienta activamente al modelo.

**Historial de conversación**: cada mensaje anterior del usuario y cada respuesta del asistente. Crece linealmente con la longitud de la conversación. Una conversación de 50 turnos a 200 tokens por turno son 10.000 tokens de historial. La mayor parte es irrelevante para la consulta actual.

**Ejemplos few-shot**: pares de entrada/salida que demuestran el comportamiento deseado. Dos o tres ejemplos bien elegidos a menudo mejoran la calidad de la salida más que miles de tokens de instrucciones. Pero ocupan espacio.

**Presupuesto de generación**: los tokens reservados para la respuesta del modelo. Si llenas la ventana a máxima capacidad, el modelo no tiene espacio para responder. Reserva al menos 2.000-4.000 tokens para la generación.

### Estrategias de compresión del contexto

**Resumen del historial**: en lugar de conservar todos los turnos anteriores literalmente, resume periódicamente la conversación. "Discutimos X, decidimos Y y el usuario quiere Z" en 100 tokens reemplaza 10 turnos que ocupaban 2.000 tokens. Ejecuta el resumen cuando el historial supere un umbral (p. ej., 5.000 tokens).

**Filtrado por relevancia**: puntúa cada documento recuperado frente a la consulta actual y descarta los documentos por debajo de un umbral. Si recuperaste 10 chunks pero solo 3 son relevantes, descarta los otros 7. Es mejor tener 3 chunks muy relevantes que 10 mediocres.

**Poda de herramientas**: clasifica la intención de la consulta del usuario e incluye solo las herramientas relevantes para esa intención. Una pregunta de código no necesita herramientas de calendario. Una pregunta de planificación no necesita herramientas del sistema de archivos. Esto puede reducir las definiciones de herramientas de 8.000 tokens a 1.000.

**Resumen recursivo**: para documentos muy largos, resume por etapas. Primero resume cada sección; luego resume los resúmenes. Un documento de 50 páginas se convierte en un resumen de 500 tokens que captura los puntos clave.

### Sistemas de memoria

La ingeniería de contexto abarca tres horizontes temporales.

**Memoria a corto plazo**: la conversación actual. Almacenada directamente en la ventana de contexto. Crece con cada turno. Gestionada mediante resumen y truncamiento.

**Memoria a largo plazo**: hechos y preferencias que persisten entre conversaciones. "El usuario prefiere TypeScript." "El proyecto usa PostgreSQL." Guardada en una base de datos, recuperada al inicio de la sesión. Claude Code la guarda en archivos CLAUDE.md. ChatGPT la guarda en su función de memoria.

**Memoria episódica**: interacciones pasadas específicas que podrían ser relevantes. "El martes pasado depuramos un problema similar en el módulo de autenticación." Guardada como embeddings, recuperada cuando la conversación actual coincide con un episodio pasado.

```mermaid
graph TD
    subgraph Memory["Arquitectura de memoria"]
        direction TB
        STM["Memoria a corto plazo\n(conversación actual)\nDirecta en la ventana de contexto"]
        LTM["Memoria a largo plazo\n(hechos, preferencias)\nDB -> se recupera al iniciar la sesión"]
        EM["Memoria episódica\n(interacciones pasadas)\nEmbeddings -> se recuperan por similitud"]
    end

    Q["Consulta actual"] --> STM
    Q --> LTM
    Q --> EM

    STM --> CW["Ventana de contexto"]
    LTM --> CW
    EM --> CW

    style STM fill:#1a1a2e,stroke:#51cf66,color:#fff
    style LTM fill:#1a1a2e,stroke:#0f3460,color:#fff
    style EM fill:#1a1a2e,stroke:#e94560,color:#fff
    style CW fill:#1a1a2e,stroke:#ffa500,color:#fff
```

### Ensamblado dinámico de contexto

La idea clave: consultas distintas necesitan contextos distintos. Un system prompt estático + herramientas estáticas + historial estático es un desperdicio. Los mejores sistemas ensamblan el contexto dinámicamente para cada consulta.

1. Clasifica la intención de la consulta
2. Selecciona las herramientas relevantes (no todas las herramientas)
3. Recupera los documentos relevantes (no un conjunto fijo)
4. Incluye los turnos del historial relevantes (no todo el historial)
5. Añade ejemplos few-shot que coincidan con el tipo de tarea
6. Ordena todo por importancia: lo crítico al principio, lo importante al final, lo opcional en el medio

Esto es lo que separa una aplicación de IA buena de una excelente. El modelo es el mismo. El contexto es el diferenciador.

```figure
lost-in-the-middle
```

## Constrúyelo

### Paso 1: Contador de tokens

No puedes presupuestar lo que no puedes medir. Construye un contador de tokens simple (aproximación usando división por espacios en blanco, ya que el conteo exacto depende del tokenizador).

```python
import json
import numpy as np
from collections import OrderedDict

def count_tokens(text):
    if not text:
        return 0
    return int(len(text.split()) * 1.3)

def count_tokens_json(obj):
    return count_tokens(json.dumps(obj))
```

### Paso 2: Gestor de presupuesto de contexto

La abstracción central. Un gestor de presupuesto rastrea cuántos tokens usa cada componente y hace cumplir los límites.

```python
class ContextBudget:
    def __init__(self, max_tokens=128000, generation_reserve=4000):
        self.max_tokens = max_tokens
        self.generation_reserve = generation_reserve
        self.available = max_tokens - generation_reserve
        self.allocations = OrderedDict()

    def allocate(self, component, content, max_tokens=None):
        tokens = count_tokens(content)
        if max_tokens and tokens > max_tokens:
            words = content.split()
            target_words = int(max_tokens / 1.3)
            content = " ".join(words[:target_words])
            tokens = count_tokens(content)

        used = sum(self.allocations.values())
        if used + tokens > self.available:
            allowed = self.available - used
            if allowed <= 0:
                return None, 0
            words = content.split()
            target_words = int(allowed / 1.3)
            content = " ".join(words[:target_words])
            tokens = count_tokens(content)

        self.allocations[component] = tokens
        return content, tokens

    def remaining(self):
        used = sum(self.allocations.values())
        return self.available - used

    def utilization(self):
        used = sum(self.allocations.values())
        return used / self.max_tokens

    def report(self):
        total_used = sum(self.allocations.values())
        lines = []
        lines.append(f"Context Budget Report ({self.max_tokens:,} token window)")
        lines.append("-" * 50)
        for component, tokens in self.allocations.items():
            pct = tokens / self.max_tokens * 100
            bar = "#" * int(pct / 2)
            lines.append(f"  {component:<25} {tokens:>6} tokens ({pct:>5.1f}%) {bar}")
        lines.append("-" * 50)
        lines.append(f"  {'Used':<25} {total_used:>6} tokens ({total_used/self.max_tokens*100:.1f}%)")
        lines.append(f"  {'Generation reserve':<25} {self.generation_reserve:>6} tokens")
        lines.append(f"  {'Remaining':<25} {self.remaining():>6} tokens")
        return "\n".join(lines)
```

### Paso 3: Reordenamiento del lost-in-the-middle

Implementa la estrategia de reordenamiento: los elementos más importantes van primero y al final, los menos importantes van en el medio.

```python
def reorder_lost_in_middle(items, scores):
    paired = sorted(zip(scores, items), reverse=True)
    sorted_items = [item for _, item in paired]

    if len(sorted_items) <= 2:
        return sorted_items

    first_half = sorted_items[::2]
    second_half = sorted_items[1::2]
    second_half.reverse()

    return first_half + second_half

def score_relevance(query, documents):
    query_words = set(query.lower().split())
    scores = []
    for doc in documents:
        doc_words = set(doc.lower().split())
        if not query_words:
            scores.append(0.0)
            continue
        overlap = len(query_words & doc_words) / len(query_words)
        scores.append(round(overlap, 3))
    return scores
```

### Paso 4: Compresor del historial de conversación

Resume los turnos antiguos de la conversación para recuperar presupuesto de tokens.

```python
class ConversationManager:
    def __init__(self, max_history_tokens=5000):
        self.turns = []
        self.summaries = []
        self.max_history_tokens = max_history_tokens

    def add_turn(self, role, content):
        self.turns.append({"role": role, "content": content})
        self._compress_if_needed()

    def _compress_if_needed(self):
        total = sum(count_tokens(t["content"]) for t in self.turns)
        if total <= self.max_history_tokens:
            return

        while total > self.max_history_tokens and len(self.turns) > 4:
            old_turns = self.turns[:2]
            summary = self._summarize_turns(old_turns)
            self.summaries.append(summary)
            self.turns = self.turns[2:]
            total = sum(count_tokens(t["content"]) for t in self.turns)

    def _summarize_turns(self, turns):
        parts = []
        for t in turns:
            content = t["content"]
            if len(content) > 100:
                content = content[:100] + "..."
            parts.append(f"{t['role']}: {content}")
        return "Previous: " + " | ".join(parts)

    def get_context(self):
        parts = []
        if self.summaries:
            parts.append("[Conversation Summary]")
            for s in self.summaries:
                parts.append(s)
        parts.append("[Recent Conversation]")
        for t in self.turns:
            parts.append(f"{t['role']}: {t['content']}")
        return "\n".join(parts)

    def token_count(self):
        return count_tokens(self.get_context())
```

### Paso 5: Selector dinámico de herramientas

Incluye solo las herramientas relevantes para la consulta actual. Clasifica la intención y luego filtra.

```python
TOOL_REGISTRY = {
    "read_file": {
        "description": "Read contents of a file",
        "tokens": 120,
        "categories": ["code", "files"],
    },
    "write_file": {
        "description": "Write content to a file",
        "tokens": 150,
        "categories": ["code", "files"],
    },
    "search_code": {
        "description": "Search for patterns in codebase",
        "tokens": 130,
        "categories": ["code"],
    },
    "run_command": {
        "description": "Execute a shell command",
        "tokens": 140,
        "categories": ["code", "system"],
    },
    "create_calendar_event": {
        "description": "Create a new calendar event",
        "tokens": 180,
        "categories": ["calendar"],
    },
    "list_emails": {
        "description": "List recent emails",
        "tokens": 160,
        "categories": ["email"],
    },
    "send_email": {
        "description": "Send an email message",
        "tokens": 200,
        "categories": ["email"],
    },
    "web_search": {
        "description": "Search the web for information",
        "tokens": 140,
        "categories": ["research"],
    },
    "query_database": {
        "description": "Run a SQL query on the database",
        "tokens": 170,
        "categories": ["code", "data"],
    },
    "generate_chart": {
        "description": "Generate a chart from data",
        "tokens": 190,
        "categories": ["data", "visualization"],
    },
}

def classify_intent(query):
    query_lower = query.lower()

    intent_keywords = {
        "code": ["code", "function", "bug", "error", "file", "implement", "refactor", "debug", "test"],
        "calendar": ["meeting", "schedule", "calendar", "appointment", "event"],
        "email": ["email", "mail", "send", "inbox", "message"],
        "research": ["search", "find", "what is", "how does", "explain", "look up"],
        "data": ["data", "query", "database", "chart", "graph", "analytics", "sql"],
    }

    scores = {}
    for intent, keywords in intent_keywords.items():
        score = sum(1 for kw in keywords if kw in query_lower)
        if score > 0:
            scores[intent] = score

    if not scores:
        return ["code"]

    max_score = max(scores.values())
    return [intent for intent, score in scores.items() if score >= max_score * 0.5]

def select_tools(query, token_budget=2000):
    intents = classify_intent(query)
    relevant = {}
    total_tokens = 0

    for name, tool in TOOL_REGISTRY.items():
        if any(cat in intents for cat in tool["categories"]):
            if total_tokens + tool["tokens"] <= token_budget:
                relevant[name] = tool
                total_tokens += tool["tokens"]

    return relevant, total_tokens
```

### Paso 6: Pipeline completo de ensamblado de contexto

Conecta todo. Dada una consulta, ensambla dinámicamente el contexto óptimo.

```python
class ContextEngine:
    def __init__(self, max_tokens=128000, generation_reserve=4000):
        self.budget = ContextBudget(max_tokens, generation_reserve)
        self.conversation = ConversationManager(max_history_tokens=5000)
        self.system_prompt = (
            "You are a helpful AI assistant. You have access to tools for "
            "code editing, file management, web search, and data analysis. "
            "Use the appropriate tools for each task. Be concise and accurate."
        )
        self.knowledge_base = [
            "Python 3.12 introduced type parameter syntax for generic classes using bracket notation.",
            "The project uses PostgreSQL 16 with pgvector for embedding storage.",
            "Authentication is handled by Supabase Auth with JWT tokens.",
            "The frontend is built with Next.js 15 using the App Router.",
            "API rate limits are set to 100 requests per minute per user.",
            "The deployment pipeline uses GitHub Actions with Docker multi-stage builds.",
            "Test coverage must be above 80% for all new modules.",
            "The codebase follows the repository pattern for data access.",
        ]

    def assemble(self, query):
        self.budget = ContextBudget(self.budget.max_tokens, self.budget.generation_reserve)

        system_content, _ = self.budget.allocate("system_prompt", self.system_prompt, max_tokens=1000)

        tools, tool_tokens = select_tools(query, token_budget=2000)
        tool_text = json.dumps(list(tools.keys()))
        tool_content, _ = self.budget.allocate("tools", tool_text, max_tokens=2000)

        relevance = score_relevance(query, self.knowledge_base)
        threshold = 0.1
        relevant_docs = [
            doc for doc, score in zip(self.knowledge_base, relevance)
            if score >= threshold
        ]

        if relevant_docs:
            doc_scores = [s for s in relevance if s >= threshold]
            reordered = reorder_lost_in_middle(relevant_docs, doc_scores)
            doc_text = "\n".join(reordered)
            doc_content, _ = self.budget.allocate("retrieved_context", doc_text, max_tokens=3000)

        history_text = self.conversation.get_context()
        if history_text.strip():
            history_content, _ = self.budget.allocate("conversation_history", history_text, max_tokens=5000)

        query_content, _ = self.budget.allocate("user_query", query, max_tokens=500)

        return self.budget

    def chat(self, query):
        self.conversation.add_turn("user", query)
        budget = self.assemble(query)
        response = f"[Response to: {query[:50]}...]"
        self.conversation.add_turn("assistant", response)
        return budget


def run_demo():
    print("=" * 60)
    print("  Context Engineering Pipeline Demo")
    print("=" * 60)

    engine = ContextEngine(max_tokens=128000, generation_reserve=4000)

    print("\n--- Query 1: Code task ---")
    budget = engine.chat("Fix the bug in the authentication module where JWT tokens expire too early")
    print(budget.report())

    print("\n--- Query 2: Research task ---")
    budget = engine.chat("What is the best approach for implementing vector search in PostgreSQL?")
    print(budget.report())

    print("\n--- Query 3: After conversation history builds up ---")
    for i in range(8):
        engine.conversation.add_turn("user", f"Follow-up question number {i+1} about the implementation details of the system")
        engine.conversation.add_turn("assistant", f"Here is the response to follow-up {i+1} with technical details about the architecture")

    budget = engine.chat("Now implement the changes we discussed")
    print(budget.report())

    print("\n--- Tool Selection Examples ---")
    test_queries = [
        "Fix the bug in auth.py",
        "Schedule a meeting with the team for Tuesday",
        "Show me the database query performance stats",
        "Search for best practices on error handling",
    ]

    for q in test_queries:
        tools, tokens = select_tools(q)
        intents = classify_intent(q)
        print(f"\n  Query: {q}")
        print(f"  Intents: {intents}")
        print(f"  Tools: {list(tools.keys())} ({tokens} tokens)")

    print("\n--- Lost-in-the-Middle Reordering ---")
    docs = ["Doc A (most relevant)", "Doc B (somewhat relevant)", "Doc C (least relevant)",
            "Doc D (relevant)", "Doc E (moderately relevant)"]
    scores = [0.95, 0.60, 0.20, 0.80, 0.50]
    reordered = reorder_lost_in_middle(docs, scores)
    print(f"  Original order: {docs}")
    print(f"  Scores:         {scores}")
    print(f"  Reordered:      {reordered}")
    print(f"  (Most relevant at start and end, least relevant in middle)")
```

## Úsalo

### Contexto gestionado por el harness

Claude Code gestiona el contexto con un enfoque por capas. El system prompt incluye reglas de comportamiento y definiciones de herramientas (~6K tokens). Cuando abres un archivo, su contenido se inyecta como contexto. Cuando buscas, se añaden los resultados. Los turnos antiguos de la conversación se resumen. CLAUDE.md proporciona memoria a largo plazo que persiste entre sesiones.

La decisión de ingeniería clave: Claude Code no vuelca toda tu base de código en el contexto. Recupera los archivos relevantes a demanda. Esto es ingeniería de contexto en la práctica.

### Carga dinámica de contexto

Cursor indexa toda tu base de código en embeddings. Cuando escribes una consulta, recupera los archivos y bloques de código más relevantes usando similitud vectorial. Solo esas piezas entran en la ventana de contexto. Una base de código de 500K líneas se comprime en los 5-10 bloques de código más relevantes.

Este es el patrón: embeber todo, recuperar a demanda, incluir solo lo que importa.

### Memoria a largo plazo del asistente

ChatGPT guarda las preferencias y los hechos del usuario como memoria a largo plazo. Al inicio de cada conversación, se recuperan las memorias relevantes y se incluyen en el system prompt. "El usuario prefiere Python" cuesta 5 tokens pero ahorra cientos de tokens de instrucciones repetidas entre conversaciones.

### RAG como ingeniería de contexto

La Retrieval-Augmented Generation es la ingeniería de contexto formalizada. En lugar de meter conocimiento en los pesos del modelo (entrenamiento) o en el system prompt (contexto estático), recuperas documentos relevantes en el momento de la consulta y los inyectas en la ventana de contexto. El pipeline completo de RAG -- chunking, embedding, recuperación, reranking -- existe para resolver un problema: poner la información correcta en la ventana de contexto.

## Lánzalo

Esta lección produce `outputs/prompt-context-optimizer.md` -- un prompt reutilizable que audita una estrategia de ensamblado de contexto y recomienda optimizaciones. Aliméntalo con tu system prompt, el número de herramientas, la longitud media del historial y la estrategia de recuperación, e identifica el desperdicio de tokens y sugiere mejoras.

También produce `outputs/skill-context-engineering.md` -- un marco de decisión para diseñar pipelines de ensamblado de contexto según el tipo de tarea, el tamaño de la ventana de contexto y el presupuesto de latencia.

## Ejercicios

1. Añade un "detector de desperdicio de tokens" a la clase ContextBudget. Debe marcar los componentes que usan más del 30% del presupuesto y sugerir estrategias de compresión específicas para cada tipo de componente (resumir el historial, podar herramientas, reclasificar los documentos).

2. Implementa la deduplicación semántica del contexto recuperado. Si dos documentos recuperados son más de un 80% similares (por solapamiento de palabras o por similitud coseno de sus embeddings), conserva solo el de mayor puntuación. Mide cuánto presupuesto de tokens recupera esto.

3. Construye una herramienta de "replay de contexto". Dada una transcripción de conversación, reprodúcela a través del ContextEngine y visualiza cómo cambia la asignación del presupuesto turno a turno. Grafica el uso de tokens por componente a lo largo del tiempo. Identifica el turno en el que el contexto empieza a comprimirse.

4. Implementa un selector de herramientas basado en prioridades. En lugar de una inclusión/exclusión binaria, asigna a cada herramienta una puntuación de relevancia respecto a la consulta actual. Incluye herramientas en orden descendente de relevancia hasta agotar el presupuesto de herramientas. Compara el rendimiento de la tarea con 5, 10, 20 y 50 herramientas incluidas.

5. Construye un compresor de contexto multiestrategia. Implementa tres estrategias de compresión (truncamiento, resumen, extracción de frases clave) y haz benchmarks con ellas sobre un conjunto de 20 documentos. Mide la compensación entre la tasa de compresión y la retención de información (¿contiene todavía la versión comprimida la respuesta a la consulta?).

## Términos clave

| Término | Lo que la gente dice | Lo que significa en realidad |
|------|----------------|----------------------|
| Ventana de contexto | "Cuánto puede leer el modelo" | La cantidad máxima de tokens (entrada + salida) que el modelo procesa en una sola pasada hacia adelante -- 400K para GPT-5, 200K (1M en beta) para Claude Opus 4.7, 2M para Gemini 3 Pro |
| Ingeniería de contexto | "Ingeniería de prompts avanzada" | La disciplina de decidir qué entra en la ventana de contexto, en qué orden y con qué prioridad -- abarca la recuperación, la compresión, la selección de herramientas y la gestión de memoria |
| Lost-in-the-middle | "Los modelos olvidan cosas en el medio" | Hallazgo empírico de que los LLM atienden mejor al principio y al final del contexto, con una caída de precisión de 10-20% para la información colocada en el medio |
| Presupuesto de tokens | "Cuántos tokens te quedan" | Una asignación explícita de la capacidad de la ventana de contexto entre componentes (system prompt, herramientas, historial, recuperación, generación) con límites por componente |
| Contexto dinámico | "Cargar cosas sobre la marcha" | Ensamblar la ventana de contexto de forma distinta para cada consulta según la clasificación de intención, la selección de herramientas relevantes y los resultados de recuperación |
| Resumen del historial | "Comprimir la conversación" | Reemplazar los turnos antiguos de conversación literales por un resumen conciso, reduciendo el coste en tokens mientras se preserva la información clave |
| Poda de herramientas | "Incluir solo herramientas relevantes" | Clasificar la intención de la consulta e incluir solo las definiciones de herramientas que coincidan, reduciendo el coste en tokens de las herramientas en un 60-80% |
| Memoria a largo plazo | "Recordar entre sesiones" | Hechos y preferencias guardados en una base de datos y recuperados al inicio de la sesión -- CLAUDE.md, ChatGPT Memory y sistemas similares |
| Memoria episódica | "Recordar eventos pasados específicos" | Interacciones pasadas guardadas como embeddings y recuperadas cuando la consulta actual es similar a una conversación pasada |
| Presupuesto de generación | "Espacio para la respuesta" | Tokens reservados para la salida del modelo -- si el contexto llena la ventana por completo, el modelo no tiene espacio para responder |

## Lecturas adicionales

- [Liu et al., 2023 -- "Lost in the Middle: How Language Models Use Long Contexts"](https://arxiv.org/abs/2307.03172) -- el estudio definitivo sobre la atención dependiente de la posición, que muestra que los modelos tienen problemas con la información en el medio de contextos largos
- [La entrada de blog Contextual Retrieval de Anthropic](https://www.anthropic.com/news/contextual-retrieval) -- cómo Anthropic aborda la recuperación de chunks consciente del contexto, reduciendo los fallos de recuperación en un 49%
- ["Context Engineering" de Simon Willison](https://simonwillison.net/2025/Jun/27/context-engineering/) -- la entrada de blog que nombró la disciplina y la distinguió de la ingeniería de prompts
- [Documentación de LangChain sobre RAG](https://python.langchain.com/docs/tutorials/rag/) -- implementación práctica de la generación aumentada por recuperación como patrón de ingeniería de contexto
- [La prueba Needle in a Haystack de Greg Kamradt](https://github.com/gkamradt/LLMTest_NeedleInAHaystack) -- el benchmark que reveló fallos de recuperación dependientes de la posición en todos los modelos principales
- [Pope et al., "Efficiently Scaling Transformer Inference" (2022)](https://arxiv.org/abs/2211.05102) -- por qué la longitud del contexto impulsa la memoria y la latencia, y cómo la caché KV, MQA y GQA cambian el cálculo del presupuesto.
- [Agrawal et al., "SARATHI: Efficient LLM Inference by Piggybacking Decodes with Chunked Prefills" (2023)](https://arxiv.org/abs/2308.16369) -- las dos fases de la inferencia que hacen que los prompts largos sean caros en TTFT pero baratos en TPOT; la verdad de fondo detrás de las compensaciones del empaquetado de contexto.
- [Ainslie et al., "GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints" (EMNLP 2023)](https://arxiv.org/abs/2305.13245) -- el artículo sobre grouped-query attention que redujo la memoria KV 8× en decodificadores de producción sin pérdida de calidad.