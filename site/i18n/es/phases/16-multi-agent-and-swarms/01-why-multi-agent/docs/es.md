# ¿Por qué multi-agente?

> Un agente se topa con un muro. La jugada inteligente no es un agente más grande - es más agentes.

**Tipo:** Aprender
**Lenguajes:** TypeScript
**Prerrequisitos:** Fase 14 (Ingeniería de agentes)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Identificar el techo del agente único (desbordamiento de contexto, experticias mezcladas, cuello de botella secuencial) y explicar cuándo dividir en varios agentes es la decisión correcta
- Comparar los patrones de orquestación (pipeline, fan-out paralelo, supervisor, jerárquico) y seleccionar el adecuado para una estructura de tarea dada
- Diseñar un sistema multi-agente con límites de roles claros, estado compartido y un contrato de comunicación
- Analizar los tradeoffs de la complejidad multi-agente (latencia, costo, dificultad de depuración) frente a la simplicidad del agente único

## El problema

Construiste un agente único en la Fase 14. Funciona. Puede leer archivos, ejecutar comandos, llamar APIs y razonar sobre los resultados. Luego lo apuntas a una base de código real: 200 archivos, tres lenguajes, tests que dependen de infraestructura y el requisito de investigar APIs externas antes de escribir código.

El agente se atasca. No porque el LLM sea tonto, sino porque la tarea excede lo que un solo bucle de agente puede manejar. La ventana de contexto se llena con el contenido de los archivos. El agente olvida lo que leyó 40 llamadas a herramientas atrás. Intenta ser investigador, programador y revisor a la vez, y los tres los hace mal.

Este es el techo del agente único. Te topas con él cada vez que una tarea requiere:

- **Más contexto del que cabe en una ventana** - leer 50 archivos supera los 200k tokens
- **Diferentes experticias en diferentes etapas** - la investigación requiere un prompting distinto al de la generación de código
- **Trabajo que puede ocurrir en paralelo** - ¿por qué leer tres archivos en secuencia cuando puedes leerlos simultáneamente?

## El concepto

### El techo del agente único

Un agente único es un bucle, una ventana de contexto, un system prompt. Visualízalo:

```
┌─────────────────────────────────────────┐
│            SINGLE AGENT                 │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │         Context Window            │  │
│  │                                   │  │
│  │  research notes                   │  │
│  │  + code files                     │  │
│  │  + test output                    │  │
│  │  + review feedback                │  │
│  │  + API docs                       │  │
│  │  + ...                            │  │
│  │                                   │  │
│  │  ██████████████████████ FULL ███  │  │
│  └───────────────────────────────────┘  │
│                                         │
│  One system prompt tries to cover       │
│  research + coding + review + testing   │
│                                         │
│  Result: mediocre at everything         │
└─────────────────────────────────────────┘
```

Tres cosas se rompen:

1. **Saturación de contexto** - los resultados de las herramientas se acumulan. Para el turno 30, el agente ha consumido 150k tokens de contenido de archivos, salidas de comandos y razonamiento previo. Los detalles críticos del turno 5 se pierden.

2. **Confusión de roles** - un system prompt que dice "eres investigador, programador, revisor y tester" produce un agente que investiga a medias, programa a medias y nunca termina de revisar.

3. **Cuello de botella secuencial** - el agente lee el archivo A, luego el archivo B, luego el archivo C. Tres llamadas LLM en serie. Tres ejecuciones de herramientas en serie. Sin paralelismo.

### La solución multi-agente

Divide el trabajo. Dale a cada agente un solo trabajo, una ventana de contexto y un system prompt ajustado para ese trabajo:

```
┌──────────────────────────────────────────────────────────┐
│                    ORCHESTRATOR                          │
│                                                          │
│  "Build a REST API for user management"                  │
│                                                          │
│         ┌──────────┬──────────┬──────────┐               │
│         │          │          │          │               │
│         ▼          ▼          ▼          ▼               │
│   ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│   │RESEARCHER│ │  CODER   │ │ REVIEWER │ │  TESTER  │  │
│   │          │ │          │ │          │ │          │  │
│   │ Reads    │ │ Writes   │ │ Checks   │ │ Runs     │  │
│   │ docs,    │ │ code     │ │ code     │ │ tests,   │  │
│   │ finds    │ │ based on │ │ quality, │ │ reports  │  │
│   │ patterns │ │ research │ │ finds    │ │ results  │  │
│   │          │ │ + spec   │ │ bugs     │ │          │  │
│   └─────┬────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘  │
│         │           │            │             │         │
│         └───────────┴────────────┴─────────────┘         │
│                          │                               │
│                     Merge results                        │
└──────────────────────────────────────────────────────────┘
```

Cada agente tiene:
- Un system prompt enfocado ("Eres un revisor de código. Tu único trabajo es encontrar bugs.")
- Su propia ventana de contexto (no contaminada por el trabajo de otros agentes)
- Un contrato de entrada/salida claro (recibe notas de investigación, produce código)

### Sistemas reales que lo hacen

**Subagentes de Claude Code** - cuando Claude Code lanza un subagente con `Task`, crea un agente hijo con una tarea acotada. El padre mantiene su contexto limpio. El hijo hace trabajo enfocado y devuelve un resumen.

**Devin** - ejecuta un agente planificador, un agente programador y un agente de navegador. El planificador divide el trabajo en pasos. El programador escribe código. El navegador investiga documentación. Cada uno tiene un contexto separado.

**Equipos de programación multi-agente (SWE-bench)** - los sistemas con mejor rendimiento en SWE-bench usan un investigador que lee la base de código, un planificador que diseña la corrección y un programador que la implementa. Los sistemas de agente único puntúan más bajo.

**ChatGPT Deep Research** - lanza múltiples agentes de búsqueda en paralelo, cada uno explorando un ángulo distinto, y luego sintetiza los resultados.

### El espectro

Multi-agente no es binario. Es un espectro:

```
SIMPLE ──────────────────────────────────────────── COMPLEX

 Single        Sub-         Pipeline      Team         Swarm
 Agent         agents

 ┌───┐       ┌───┐        ┌───┐───┐    ┌───┐───┐    ┌─┐┌─┐┌─┐
 │ A │       │ A │        │ A │ B │    │ A │ B │    │ ││ ││ │
 └───┘       └─┬─┘        └───┘─┬─┘    └─┬─┘─┬─┘    └┬┘└┬┘└┬┘
               │                │        │   │       ┌┴──┴──┴┐
             ┌─┴─┐          ┌───┘───┐    │   │       │shared │
             │ a │          │ C │ D │  ┌─┴───┴─┐    │ state │
             └───┘          └───┘───┘  │  msg   │    └───────┘
                                       │  bus   │
 1 loop      Parent +      Stage by    │       │    N peers,
 1 context   child tasks   stage       └───────┘    emergent
                                       Explicit      behavior
                                       roles
```

**Agente único** - un bucle, un prompt. Bueno para tareas simples.

**Subagentes** - un padre genera hijos para subtareas enfocadas. El padre mantiene el plan. Los hijos informan de vuelta. Esto es lo que hace Claude Code.

**Pipeline** - los agentes se ejecutan en secuencia. La salida del agente A se convierte en la entrada del agente B. Bueno para flujos de trabajo por etapas: investigación -> código -> revisión -> test.

**Equipo** - los agentes se ejecutan en paralelo con un bus de mensajes compartido. Cada uno tiene un rol. Un orquestador coordina. Bueno cuando se necesitan diferentes habilidades simultáneamente.

**Swarm** - muchos agentes idénticos o casi idénticos con estado compartido. Sin orquestador fijo. Los agentes toman trabajo de una cola. Bueno para tareas paralelas de alto rendimiento.

### Los cuatro patrones multi-agente

#### Patrón 1: Pipeline

```
Input ──▶ Agent A ──▶ Agent B ──▶ Agent C ──▶ Output
          (research)  (code)      (review)
```

Cada agente transforma los datos y los pasa hacia adelante. Fácil de razonar. Un fallo en una etapa bloquea el resto.

#### Patrón 2: Fan-out / Fan-in

```
                ┌──▶ Agent A ──┐
                │              │
Input ──▶ Split ├──▶ Agent B ──├──▶ Merge ──▶ Output
                │              │
                └──▶ Agent C ──┘
```

Divide el trabajo entre agentes en paralelo y luego fusiona los resultados. Bueno para tareas que se descomponen en subtareas independientes.

#### Patrón 3: Orchestrator-Worker

```
                    ┌──────────┐
                    │  Orch.   │
                    └──┬───┬───┘
                  task │   │ task
                 ┌─────┘   └─────┐
                 ▼               ▼
           ┌──────────┐   ┌──────────┐
           │ Worker A │   │ Worker B │
           └──────────┘   └──────────┘
```

Un orquestador inteligente decide qué hacer, delega a trabajadores y sintetiza los resultados. El orquestador es en sí mismo un agente con herramientas para generar trabajadores.

#### Patrón 4: Peer Swarm

```
         ┌───┐ ◄──── msg ────▶ ┌───┐
         │ A │                  │ B │
         └─┬─┘                  └─┬─┘
           │                      │
      msg  │    ┌───────────┐     │ msg
           └───▶│  Shared   │◄────┘
                │  State    │
           ┌───▶│  / Queue  │◄────┐
           │    └───────────┘     │
      msg  │                      │ msg
         ┌─┴─┐                  ┌─┴─┐
         │ C │ ◄──── msg ────▶ │ D │
         └───┘                  └───┘
```

Sin orquestador central. Los agentes se comunican peer-to-peer. Las decisiones surgen de la interacción. Más difícil de depurar, pero escala a muchos agentes.

### Cuándo NO usar multi-agente

Multi-agente añade complejidad. Cada mensaje entre agentes es un punto potencial de fallo. La depuración pasa de "leer una conversación" a "rastrear mensajes a través de cinco agentes."

**Mantén un solo agente cuando:**
- La tarea cabe en una ventana de contexto (menos de ~100k tokens de datos de trabajo)
- No necesitas diferentes system prompts para diferentes etapas
- La ejecución secuencial es lo bastante rápida
- La tarea es lo bastante simple como para que dividirla añada más sobrecarga que valor

**El costo de la complejidad:**
- Cada frontera entre agentes es un paso de compresión con pérdida: el contexto completo del agente A se resume en un mensaje para el agente B
- La lógica de coordinación (quién hace qué, cuándo, en qué orden) es en sí misma una fuente de bugs
- La latencia aumenta: N agentes significa N llamadas LLM en serie como mínimo, más si necesitan comunicarse de ida y vuelta
- El costo se multiplica: cada agente quema tokens de forma independiente

Regla práctica: si una tarea requiere menos de 20 llamadas a herramientas y cabe en 100k tokens, mantenla con un solo agente.

```figure
swarm-messages
```

## Constrúyelo

### Paso 1: El agente único sobrecargado

Aquí hay un agente único intentando hacer de todo. Tiene un system prompt enorme y una ventana de contexto que contiene investigación, código y revisiones:

```typescript
type AgentResult = {
  content: string;
  tokensUsed: number;
  toolCalls: number;
};

async function singleAgentApproach(task: string): Promise<AgentResult> {
  const systemPrompt = `You are a full-stack developer. You must:
1. Research the requirements
2. Write the code
3. Review the code for bugs
4. Write tests
Do ALL of these in a single conversation.`;

  const contextWindow: string[] = [];
  let totalTokens = 0;
  let totalToolCalls = 0;

  const research = await fakeLLMCall(systemPrompt, `Research: ${task}`);
  contextWindow.push(research.output);
  totalTokens += research.tokens;
  totalToolCalls += research.calls;

  const code = await fakeLLMCall(
    systemPrompt,
    `Given this research:\n${contextWindow.join("\n")}\n\nNow write code for: ${task}`
  );
  contextWindow.push(code.output);
  totalTokens += code.tokens;
  totalToolCalls += code.calls;

  const review = await fakeLLMCall(
    systemPrompt,
    `Given all previous context:\n${contextWindow.join("\n")}\n\nReview the code.`
  );
  contextWindow.push(review.output);
  totalTokens += review.tokens;
  totalToolCalls += review.calls;

  return {
    content: contextWindow.join("\n---\n"),
    tokensUsed: totalTokens,
    toolCalls: totalToolCalls,
  };
}
```

Problemas de este enfoque:
- La ventana de contexto crece con cada etapa. Para el paso de revisión, contiene notas de investigación Y código Y razonamiento previo.
- El system prompt es genérico. No puede ajustarse para cada etapa.
- Nada se ejecuta en paralelo.

### Paso 2: Agentes especialistas

Ahora divídelo. Cada agente recibe un trabajo:

```typescript
type SpecialistAgent = {
  name: string;
  systemPrompt: string;
  run: (input: string) => Promise<AgentResult>;
};

function createSpecialist(name: string, systemPrompt: string): SpecialistAgent {
  return {
    name,
    systemPrompt,
    run: async (input: string) => {
      const result = await fakeLLMCall(systemPrompt, input);
      return {
        content: result.output,
        tokensUsed: result.tokens,
        toolCalls: result.calls,
      };
    },
  };
}

const researcher = createSpecialist(
  "researcher",
  "You are a technical researcher. Read documentation, find patterns, and summarize findings. Output only the facts needed for implementation."
);

const coder = createSpecialist(
  "coder",
  "You are a senior TypeScript developer. Given requirements and research notes, write clean, tested code. Nothing else."
);

const reviewer = createSpecialist(
  "reviewer",
  "You are a code reviewer. Find bugs, security issues, and logic errors. Be specific. Cite line numbers."
);
```

Cada especialista tiene un prompt enfocado. Cada uno recibe una ventana de contexto limpia con solo la entrada que necesita.

### Paso 3: Coordinación mediante mensajes

Conecta los especialistas entre sí mediante paso de mensajes explícito:

```typescript
type AgentMessage = {
  from: string;
  to: string;
  content: string;
  timestamp: number;
};

async function multiAgentApproach(task: string): Promise<AgentResult> {
  const messages: AgentMessage[] = [];
  let totalTokens = 0;
  let totalToolCalls = 0;

  const researchResult = await researcher.run(task);
  messages.push({
    from: "researcher",
    to: "coder",
    content: researchResult.content,
    timestamp: Date.now(),
  });
  totalTokens += researchResult.tokensUsed;
  totalToolCalls += researchResult.toolCalls;

  const coderInput = messages
    .filter((m) => m.to === "coder")
    .map((m) => `[From ${m.from}]: ${m.content}`)
    .join("\n");

  const codeResult = await coder.run(coderInput);
  messages.push({
    from: "coder",
    to: "reviewer",
    content: codeResult.content,
    timestamp: Date.now(),
  });
  totalTokens += codeResult.tokensUsed;
  totalToolCalls += codeResult.toolCalls;

  const reviewerInput = messages
    .filter((m) => m.to === "reviewer")
    .map((m) => `[From ${m.from}]: ${m.content}`)
    .join("\n");

  const reviewResult = await reviewer.run(reviewerInput);
  messages.push({
    from: "reviewer",
    to: "orchestrator",
    content: reviewResult.content,
    timestamp: Date.now(),
  });
  totalTokens += reviewResult.tokensUsed;
  totalToolCalls += reviewResult.toolCalls;

  return {
    content: messages.map((m) => `[${m.from} -> ${m.to}]: ${m.content}`).join("\n\n"),
    tokensUsed: totalTokens,
    toolCalls: totalToolCalls,
  };
}
```

Cada agente recibe solo los mensajes dirigidos a él. Sin contaminación de contexto. Los 50k tokens de lectura de documentación del investigador nunca entran en el contexto del revisor.

### Paso 4: Comparación

```typescript
async function compare() {
  const task = "Build a rate limiter middleware for an Express.js API";

  console.log("=== Single Agent ===");
  const single = await singleAgentApproach(task);
  console.log(`Tokens: ${single.tokensUsed}`);
  console.log(`Tool calls: ${single.toolCalls}`);

  console.log("\n=== Multi-Agent ===");
  const multi = await multiAgentApproach(task);
  console.log(`Tokens: ${multi.tokensUsed}`);
  console.log(`Tool calls: ${multi.toolCalls}`);
}
```

La versión multi-agente usa más tokens en total (tres agentes, tres llamadas LLM separadas), pero el contexto de cada agente se mantiene limpio. La calidad de cada etapa mejora porque el system prompt está especializado.

## Utilízalo

Esta lección produce un prompt reutilizable para decidir cuándo pasar a multi-agente. Consulta `outputs/prompt-multi-agent-decision.md`.

## Ejercicios

1. Añade un cuarto especialista: un agente "tester" que recibe el código del programador y los comentarios del revisor, y luego escribe tests
2. Modifica el pipeline para que el revisor pueda enviar comentarios de vuelta al programador en un bucle de revisión (máximo 2 rondas)
3. Convierte el pipeline secuencial en un fan-out: ejecuta el investigador y un agente "analizador de requisitos" en paralelo, y luego fusiona sus salidas antes de pasar al programador

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| Swarm | "Una mente de colmena de agentes de IA" | Un conjunto de agentes pares con estado compartido y sin líder fijo. El comportamiento surge de las interacciones locales. |
| Orquestador | "El agente jefe" | Un agente cuyas herramientas incluyen generar y gestionar otros agentes. Planifica y delega, pero puede que no haga el trabajo real. |
| Coordinador | "El policía de tránsito" | Un componente que no es un agente (a menudo solo código, no un LLM) que enruta mensajes entre agentes según reglas. |
| Consenso | "Los agentes se ponen de acuerdo" | Un protocolo donde varios agentes deben alcanzar un acuerdo antes de continuar. Se usa cuando hay salidas en conflicto que requieren resolución. |
| Comportamiento emergente | "Los agentes lo resolvieron por sí solos" | Patrones a nivel de sistema que surgen de las interacciones entre agentes pero que no fueron programados explícitamente. Pueden ser útiles o dañinos. |
| Fan-out / fan-in | "Map-reduce para agentes" | Dividir una tarea entre agentes en paralelo (fan-out) y luego combinar sus resultados (fan-in). |
| Paso de mensajes | "Los agentes se hablan entre sí" | El mecanismo de comunicación entre agentes: datos estructurados enviados de un agente a otro, en lugar de ventanas de contexto compartidas. |

## Lecturas adicionales

- [The Landscape of Emerging AI Agent Architectures](https://arxiv.org/abs/2409.02977) - estudio de los patrones multi-agente
- [AutoGen: Enabling Next-Gen LLM Applications](https://arxiv.org/abs/2308.08155) - framework de conversación multi-agente de Microsoft
- [Documentación de subagentes de Claude Code](https://docs.anthropic.com/en/docs/claude-code) - cómo Claude Code delega con Task
- [Documentación de CrewAI](https://docs.crewai.com/) - framework multi-agente basado en roles