# Few-Shot, Cadena de Pensamiento y Árbol de Pensamiento

> Decirle a un modelo qué hacer es prompting. Mostrarle cómo pensar es ingeniería. La brecha entre 78% y 91% de precisión con el mismo modelo, la misma tarea, los mismos datos no es un modelo mejor. Es una mejor estrategia de razonamiento.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Lección 11.01 (Ingeniería de Prompts)
**Tiempo:** ~45 minutos

## Objetivos de Aprendizaje

- Implementar prompting few-shot seleccionando y dando formato a demostraciones de ejemplos que maximicen la precisión de la tarea
- Aplicar razonamiento de cadena de pensamiento (chain-of-thought, CoT) para mejorar la precisión en problemas de múltiples pasos, como los problemas de matemáticas en lenguaje natural
- Construir un prompt de árbol de pensamiento (tree-of-thought, ToT) que explore múltiples rutas de razonamiento y seleccione la mejor
- Medir la mejora de precisión de zero-shot vs few-shot vs CoT en un benchmark estándar

## El Problema

Construyes una app de tutoría de matemáticas. Tu prompt dice: "Resuelve este problema." GPT-5 acierta el 94% de las veces en GSM8K, el benchmark estándar de matemáticas de escuela primaria. Crees que ya llegaste a tu máximo. No es así — la cadena de pensamiento aún añade 3-4 puntos.

Añade cinco palabras -- "Let's think step by step" -- y la precisión salta al 91%. Añade unos ejemplos resueltos y llega al 95%. Mismo modelo. Misma temperatura. Mismo coste de API. La única diferencia es que le diste papel de borrador al modelo.

Esto no es un truco. Es así como funciona el razonamiento. Los humanos no resolvemos problemas de múltiples pasos en un solo salto mental. Los transformers tampoco. Cuando fuerzas a un modelo a generar tokens intermedios, esos tokens se convierten en parte del contexto para el siguiente token. Cada paso de razonamiento alimenta al siguiente. El modelo literalmente calcula su camino hacia la respuesta.

Pero "think step by step" es el comienzo, no el final. ¿Qué pasaría si muestrearas cinco rutas de razonamiento y tomaras un voto por mayoría? ¿Qué pasaría si dejaras que el modelo explorara un árbol de posibilidades, evaluando y podando ramas? ¿Qué pasaría si intercalara razonamiento con uso de herramientas? No son hipótesis. Son técnicas publicadas con mejoras medidas, y construirás todas en esta lección.

## El Concepto

### Zero-Shot vs Few-Shot: Cuando los Ejemplos Superan a las Instrucciones

El prompting zero-shot le da al modelo una tarea y nada más. El prompting few-shot le da primero ejemplos.

Wei et al. (2022) midieron esto en 8 benchmarks. Para tareas simples como la clasificación de sentimiento, zero-shot y few-shot funcionaron dentro de un 2% de diferencia. Para tareas complejas como aritmética de múltiples pasos y razonamiento simbólico, few-shot mejoró la precisión entre un 10-25%.

La intuición: los ejemplos son instrucciones comprimidas. En lugar de describir el formato de salida, lo muestras. En lugar de explicar el proceso de razonamiento, lo demuestras. El modelo reconoce patrones a partir de los ejemplos de forma más fiable de lo que interpreta instrucciones abstractas.

```mermaid
graph TD
    subgraph Comparison["Zero-Shot vs Few-Shot"]
        direction LR
        Z["Zero-Shot\n'Clasifica esta reseña'\nEl modelo adivina el formato\n78% en GSM8K"]
        F["Few-Shot\n'Aquí tienes 3 ejemplos…'\nAhora clasifica esta reseña'\nEl modelo empareja el patrón\n85% en GSM8K"]
    end

    Z ~~~ F

    style Z fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#51cf66,color:#fff
```

**Cuando gana few-shot:** tareas sensibles al formato, clasificación, extracción estructurada, jerga específica del dominio, cualquier tarea donde el modelo necesite coincidir con un patrón específico.

**Cuando gana zero-shot:** preguntas factuales simples, tareas creativas donde los ejemplos restringen la creatividad, tareas donde encontrar buenos ejemplos es más difícil que escribir buenas instrucciones.

### Selección de Ejemplos: Lo Similar Supera a lo Aleatorio

No todos los ejemplos son iguales. Elegir ejemplos similares a la entrada objetivo supera a la selección aleatoria en un 5-15% en tareas de clasificación (Liu et al., 2022). Tres principios:

1. **Similitud semántica**: elige los ejemplos más cercanos a la entrada en el espacio de embeddings
2. **Diversidad de etiquetas**: cubre todas las categorías de salida en tus ejemplos
3. **Coincidencia de dificultad**: equipara el nivel de complejidad del problema objetivo

El número óptimo de ejemplos para la mayoría de las tareas es 3-5. Por debajo de 3, el modelo no tiene suficiente señal para extraer el patrón. Por encima de 5, te topas con rendimientos decrecientes y desperdicias tokens de la ventana de contexto. Para clasificación con muchas etiquetas, usa un ejemplo por etiqueta.

### Cadena de Pensamiento: Dar Papel de Borrador a los Modelos

El prompting de cadena de pensamiento (CoT) fue introducido por Wei et al. (2022) en Google Brain. La idea es simple: en lugar de pedirle al modelo solo la respuesta, pídele que muestre primero sus pasos de razonamiento.

```mermaid
graph LR
    subgraph Standard["Prompt estándar"]
        Q1["P: Roger tiene 5 bolas.\nCompra 2 cajas de 3.\n¿Cuántas bolas tiene?"] --> A1["R: 11"]
    end

    subgraph CoT["Prompt con cadena de pensamiento"]
        Q2["P: Roger tiene 5 bolas.\nCompra 2 cajas de 3.\n¿Cuántas bolas tiene?"] --> R2["Roger empieza con 5.\n2 cajas de 3 = 6.\n5 + 6 = 11."] --> A2["R: 11"]
    end

    style Q1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style A1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style Q2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style R2 fill:#1a1a2e,stroke:#ffa500,color:#fff
    style A2 fill:#1a1a2e,stroke:#51cf66,color:#fff
```

¿Por qué funciona esto mecánicamente? Cada token que un transformer genera se convierte en contexto para el siguiente token. Sin CoT, el modelo debe comprimir todo el razonamiento en el estado oculto de una sola pasada hacia adelante. Con CoT, el modelo externaliza los cálculos intermedios como tokens. Cada token de razonamiento extiende la profundidad efectiva de computación.

**Benchmarks de GSM8K (matemáticas de escuela primaria, 8.5K problemas):**

| Modelo | Zero-Shot | Zero-Shot CoT | Few-Shot CoT |
|-------|-----------|---------------|--------------|
| GPT-4o | 78% | 91% | 95% |
| GPT-5 | 94% | 97% | 98% |
| o4-mini (razonamiento) | 97% | — | — |
| Claude Opus 4.7 | 93% | 97% | 98% |
| Gemini 3 Pro | 92% | 96% | 98% |
| Llama 4 70B | 80% | 89% | 94% |
| DeepSeek-V3.1 | 89% | 94% | 96% |

**Nota sobre los modelos de razonamiento.** Modelos como la serie o (o-series) de OpenAI (o3, o4-mini) y DeepSeek-R1 ejecutan cadena de pensamiento internamente antes de emitir su respuesta. Añadir "Let's think step by step" a un modelo de razonamiento es redundante y a veces contraproducente — ya lo han hecho.

Dos variantes de CoT:

**Zero-shot CoT**: añade "Let's think step by step" al prompt. No se necesitan ejemplos. Kojima et al. (2022) demostraron que esta única frase mejora la precisión en tareas de aritmética, sentido común y razonamiento simbólico.

**Few-shot CoT**: proporciona ejemplos que incluyan pasos de razonamiento. Más efectivo que el zero-shot CoT porque el modelo ve el formato exacto de razonamiento que esperas.

**Cuando CoT perjudica**: recuperación factual simple ("¿Cuál es la capital de Francia?"), clasificación de un solo paso, tareas donde la velocidad importa más que la precisión. CoT añade 50-200 tokens de sobrecarga de razonamiento por consulta. Para tareas de alto rendimiento y baja complejidad, eso es coste desperdiciado.

### Self-Consistency: Muestrear Mucho, Votar Una Vez

Wang et al. (2023) introdujeron self-consistency. La idea clave: una única ruta de CoT puede contener errores de razonamiento. Pero si muestreas N rutas de razonamiento independientes (usando temperatura > 0) y tomas el voto por mayoría sobre la respuesta final, los errores se cancelan.

```mermaid
graph TD
    P["Problema: 'Una tienda tiene 48 manzanas.\nVenden 1/3 el lunes\ny 1/4 del resto el martes.\n¿Cuántas quedan?'"]

    P --> Path1["Ruta 1: 48 - 16 = 32\n32 - 8 = 24\nRespuesta: 24"]
    P --> Path2["Ruta 2: 1/3 de 48 = 16\nRestan: 32\n1/4 de 32 = 8\n32 - 8 = 24\nRespuesta: 24"]
    P --> Path3["Ruta 3: 48/3 = 16 vendidas\n48 - 16 = 32\n32/4 = 8 vendidas\n32 - 8 = 24\nRespuesta: 24"]
    P --> Path4["Ruta 4: Vende 1/3: 48 - 12 = 36\nVende 1/4: 36 - 9 = 27\nRespuesta: 27"]
    P --> Path5["Ruta 5: Lunes: 48 * 2/3 = 32\nMartes: 32 * 3/4 = 24\nRespuesta: 24"]

    Path1 --> V["Voto de mayoría\n24: 4 votos\n27: 1 voto\nFinal: 24"]
    Path2 --> V
    Path3 --> V
    Path4 --> V
    Path5 --> V

    style P fill:#1a1a2e,stroke:#ffa500,color:#fff
    style Path1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style Path2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style Path3 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style Path4 fill:#1a1a2e,stroke:#e94560,color:#fff
    style Path5 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style V fill:#1a1a2e,stroke:#51cf66,color:#fff
```

Self-consistency mejoró la precisión en GSM8K de 56.5% (CoT único) a 74.4% con N=40 en los experimentos originales con PaLM 540B. En GPT-5 la mejora es pequeña (97% a 98%) porque la precisión base ya está saturada. La técnica brilla más en modelos con precisión base de CoT entre 60-85% -- el punto óptimo donde los errores de ruta única son frecuentes pero no sistemáticos. Para los modelos de razonamiento (serie o, R1), self-consistency queda subsumida por el muestreo interno integrado.

La contrapartida: N muestras significan Nx el coste y la latencia de API. En la práctica, N=5 captura la mayor parte del beneficio. N=3 es el mínimo para un voto significativo. N > 10 tiene rendimientos decrecientes para la mayoría de las tareas.

### Árbol de Pensamiento: Exploración Ramificada

Yao et al. (2023) introdujeron el árbol de pensamiento (ToT). Mientras CoT sigue una única ruta de razonamiento lineal, ToT explora múltiples ramas y evalúa cuáles son las más prometedoras antes de continuar.

```mermaid
graph TD
    Root["Problema"] --> B1["Pensamiento 1a"]
    Root --> B2["Pensamiento 1b"]
    Root --> B3["Pensamiento 1c"]

    B1 --> E1["Evaluación: 0.8"]
    B2 --> E2["Evaluación: 0.3"]
    B3 --> E3["Evaluación: 0.9"]

    E1 -->|Continuar| B1a["Pensamiento 2a"]
    E1 -->|Continuar| B1b["Pensamiento 2b"]
    E3 -->|Continuar| B3a["Pensamiento 2a"]
    E3 -->|Continuar| B3b["Pensamiento 2b"]

    E2 -->|Podar| X["X"]

    B1a --> E4["Evaluación: 0.7"]
    B3a --> E5["Evaluación: 0.95"]

    E5 -->|Mejor ruta| Final["Solución"]

    style Root fill:#1a1a2e,stroke:#ffa500,color:#fff
    style E2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style X fill:#1a1a2e,stroke:#e94560,color:#fff
    style E5 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style Final fill:#1a1a2e,stroke:#51cf66,color:#fff
    style B1 fill:#1a1a2e,stroke:#808080,color:#fff
    style B2 fill:#1a1a2e,stroke:#808080,color:#fff
    style B3 fill:#1a1a2e,stroke:#808080,color:#fff
    style B1a fill:#1a1a2e,stroke:#808080,color:#fff
    style B1b fill:#1a1a2e,stroke:#808080,color:#fff
    style B3a fill:#1a1a2e,stroke:#808080,color:#fff
    style B3b fill:#1a1a2e,stroke:#808080,color:#fff
    style E1 fill:#1a1a2e,stroke:#808080,color:#fff
    style E3 fill:#1a1a2e,stroke:#808080,color:#fff
    style E4 fill:#1a1a2e,stroke:#808080,color:#fff
```

ToT tiene tres componentes:

1. **Generación de pensamientos**: producir múltiples candidatos para el siguiente paso
2. **Evaluación de estados**: puntuar cada candidato (puedes usar el propio LLM como evaluador)
3. **Algoritmo de búsqueda**: BFS o DFS a través del árbol, podando las ramas con puntuaciones bajas

En la tarea Game of 24 (combinar 4 números usando aritmética para obtener 24), GPT-4 con prompting estándar resuelve el 7.3% de los problemas. Con CoT, 4.0% (CoT en realidad perjudica aquí porque el espacio de búsqueda es amplio). Con ToT, 74%.

ToT es costoso. Cada nodo del árbol requiere una llamada al LLM. Un árbol con factor de ramificación 3 y profundidad 3 requiere hasta 39 llamadas al LLM. Úsalo solo para problemas donde el espacio de búsqueda es grande pero evaluable -- planificación, resolución de acertijos, resolución creativa de problemas con restricciones.

### ReAct: Pensar + Hacer

Yao et al. (2022) combinaron trazas de razonamiento con acciones. El modelo alterna entre pensar (generar razonamiento) y actuar (llamar herramientas, buscar, calcular).

```mermaid
graph LR
    Q["Pregunta:\n¿Cuál es la\npoblación del\npaís donde está\nla Torre Eiffel?"]
    T1["Pensamiento: necesito\nbuscar qué país\ntiene la Torre Eiffel"]
    A1["Acción: buscar\n'ubicación Torre Eiffel'"]
    O1["Observación:\nParís, Francia"]
    T2["Pensamiento: ahora necesito\nla población de Francia"]
    A2["Acción: buscar\n'población Francia 2024'"]
    O2["Observación:\n68,4 millones"]
    T3["Pensamiento: ya tengo\nla respuesta"]
    F["Respuesta:\n68,4 millones"]

    Q --> T1 --> A1 --> O1 --> T2 --> A2 --> O2 --> T3 --> F

    style Q fill:#1a1a2e,stroke:#ffa500,color:#fff
    style T1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style A1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style O1 fill:#1a1a2e,stroke:#808080,color:#fff
    style T2 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style A2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style O2 fill:#1a1a2e,stroke:#808080,color:#fff
    style T3 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style F fill:#1a1a2e,stroke:#51cf66,color:#fff
```

ReAct supera al CoT puro en tareas intensivas en conocimiento porque puede fundamentar su razonamiento en datos reales. En HotpotQA (respuesta de preguntas multi-hop), ReAct con GPT-4 logra 35.1% de coincidencia exacta vs 29.4% para CoT solo. El verdadero poder es que los errores de razonamiento se corrigen con las observaciones -- el modelo puede actualizar su plan a mitad de ejecución.

ReAct es la base de los agentes de IA modernos. Cada framework de agentes (LangChain, CrewAI, AutoGen) implementa alguna variante del bucle Thought-Action-Observation. Construirás agentes completos en la Fase 14. Esta lección cubre el patrón de prompting.

### Prompting Estructurado: Etiquetas XML, Delimitadores, Encabezados

A medida que los prompts se vuelven complejos, la estructura evita que el modelo confunda las secciones. Tres enfoques:

**Etiquetas XML** (funcionan mejor con Claude, sólidas en todas partes):
```
<context>
Estás revisando una pull request.
El codebase usa TypeScript y React.
</context>

<task>
Revisa el siguiente diff en busca de errores, problemas de seguridad y violaciones de estilo.
</task>

<diff>
{diff_content}
</diff>

<output_format>
Lista cada problema con: archivo, línea, severidad (crítico/aviso/info), descripción.
</output_format>
```

**Encabezados Markdown** (universal):
```
## Rol
Ingeniero de seguridad sénior en una empresa fintech.

## Tarea
Analiza este endpoint de API en busca de vulnerabilidades.

## Entrada
{api_code}

## Reglas
- Enfócate en el OWASP Top 10
- Clasifica cada hallazgo: crítico, alto, medio, bajo
- Incluye pasos de remediación
```

**Delimitadores** (minimalistas pero efectivos):
```
---ENTRADA---
{user_text}
---FIN-ENTRADA---

---INSTRUCCIONES---
Resume lo anterior en 3 viñetas.
---FIN-INSTRUCCIONES---
```

### Encadenamiento de Prompts: Descomposición Secuencial

Algunas tareas son demasiado complejas para un solo prompt. El encadenamiento de prompts las divide en pasos, donde la salida de un prompt se convierte en la entrada del siguiente.

```mermaid
graph LR
    I["Entrada cruda"] --> P1["Prompt 1:\nExtrae\nlos datos clave"]
    P1 --> O1["Datos"]
    O1 --> P2["Prompt 2:\nAnaliza\nlos datos"]
    P2 --> O2["Análisis"]
    O2 --> P3["Prompt 3:\nGenera\nrecomendación"]
    P3 --> F["Salida final"]

    style I fill:#1a1a2e,stroke:#808080,color:#fff
    style P1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style O1 fill:#1a1a2e,stroke:#ffa500,color:#fff
    style P2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style O2 fill:#1a1a2e,stroke:#ffa500,color:#fff
    style P3 fill:#1a1a2e,stroke:#e94560,color:#fff
    style F fill:#1a1a2e,stroke:#51cf66,color:#fff
```

El encadenamiento supera al prompt único por tres razones:

1. **Cada paso es más simple**: el modelo maneja una tarea enfocada en lugar de hacer malabares con todo
2. **Las salidas intermedias son inspeccionables**: puedes validar y corregir entre pasos
3. **Los distintos pasos pueden usar distintos modelos**: usa un modelo barato para extracción y uno caro para razonamiento

### Comparación de Rendimiento

| Técnica | Mejor Para | Precisión GSM8K (GPT-5) | Llamadas API | Sobrecarga de Tokens | Complejidad |
|-----------|----------|------------------------|-----------|----------------|------------|
| Zero-Shot | Tareas simples | 94% | 1 | Ninguna | Trivial |
| Few-Shot | Coincidencia de formato | 96% | 1 | 200-500 tokens | Baja |
| Zero-Shot CoT | Mejora rápida de razonamiento | 97% | 1 | 50-200 tokens | Trivial |
| Few-Shot CoT | Máxima precisión en una sola llamada | 98% | 1 | 300-600 tokens | Baja |
| Self-Consistency (N=5) | Razonamiento de alto riesgo | 98.5% | 5 | 5x coste de tokens | Media |
| Modelo de razonamiento (o4-mini) | Reemplazo directo de CoT | 97% | 1 | oculto (2-10x interno) | Trivial |
| Árbol de Pensamiento | Problemas de búsqueda/planificación | N/A (74% en Game of 24) | 10-40+ | 10-40x coste de tokens | Alta |
| ReAct | Razonamiento fundamentado en conocimiento | N/A (35.1% en HotpotQA) | 3-10+ | Variable | Alta |
| Encadenamiento de Prompts | Tareas complejas de múltiples pasos | 96% (pipeline) | 2-5 | 2-5x coste de tokens | Media |

La técnica adecuada depende de tres factores: requisito de precisión, presupuesto de latencia y tolerancia al coste. Para la mayoría de los sistemas en producción, few-shot CoT con un fallback de self-consistency de 3 muestras cubre el 90% de los casos de uso.

```figure
few-shot-curve
```

## Constrúyelo

Construiremos un solver de problemas de matemáticas que combina prompting few-shot, razonamiento de cadena de pensamiento y votación por self-consistency en un solo pipeline. Luego añadiremos árbol de pensamiento para los problemas difíciles.

La implementación completa está en `code/advanced_prompting.py`. Estos son los componentes clave.

### Paso 1: Almacén de Ejemplos Few-Shot

El primer componente gestiona los ejemplos few-shot y selecciona los más relevantes para un problema dado.

```python
GSM8K_EXAMPLES = [
    {
        "question": "Janet's ducks lay 16 eggs per day. She eats three for breakfast every morning and bakes muffins for her friends every day with four. She sells every egg at the farmers' market for $2. How much does she make every day at the farmers' market?",
        "reasoning": "Janet's ducks lay 16 eggs per day. She eats 3 and bakes 4, using 3 + 4 = 7 eggs. So she has 16 - 7 = 9 eggs left. She sells each for $2, so she makes 9 * 2 = $18 per day.",
        "answer": "18"
    },
    ...
]
```

Cada ejemplo tiene tres partes: la pregunta, la cadena de razonamiento y la respuesta final. La cadena de razonamiento es lo que convierte un ejemplo few-shot normal en un ejemplo few-shot CoT.

### Paso 2: Constructor de Prompts de Cadena de Pensamiento

El constructor de prompts ensambla un mensaje del sistema, ejemplos few-shot con cadenas de razonamiento y la pregunta objetivo en un solo prompt.

```python
def build_cot_prompt(question, examples, num_examples=3):
    system = (
        "You are a math problem solver. "
        "For each problem, show your step-by-step reasoning, "
        "then give the final numerical answer on the last line "
        "in the format: 'The answer is [number]'."
    )

    example_text = ""
    for ex in examples[:num_examples]:
        example_text += f"Q: {ex['question']}\n"
        example_text += f"A: {ex['reasoning']} The answer is {ex['answer']}.\n\n"

    user = f"{example_text}Q: {question}\nA:"
    return system, user
```

La restricción de formato ("The answer is [number]") es crítica. Sin ella, self-consistency no puede extraer y comparar respuestas entre muestras.

### Paso 3: Votación por Self-Consistency

Muestrea N rutas de razonamiento y toma la respuesta mayoritaria.

```python
def self_consistency_solve(question, examples, client, model, n_samples=5):
    system, user = build_cot_prompt(question, examples)

    answers = []
    reasonings = []
    for _ in range(n_samples):
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user}
            ],
            temperature=0.7
        )
        text = response.choices[0].message.content
        reasonings.append(text)
        answer = extract_answer(text)
        if answer is not None:
            answers.append(answer)

    vote_counts = Counter(answers)
    best_answer = vote_counts.most_common(1)[0][0] if vote_counts else None
    confidence = vote_counts[best_answer] / len(answers) if best_answer else 0

    return best_answer, confidence, reasonings, vote_counts
```

La temperatura 0.7 es importante. A temperatura 0.0, todas las N muestras serían idénticas, anulando el propósito. Necesitas suficiente aleatoriedad para tener rutas de razonamiento diversas, pero no tanta como para que el modelo produzca texto sin sentido.

### Paso 4: Solver de Árbol de Pensamiento

Para problemas donde el razonamiento lineal falla, ToT explora múltiples enfoques y evalúa qué dirección es la más prometedora.

```python
def tree_of_thought_solve(question, client, model, breadth=3, depth=3):
    thoughts = generate_initial_thoughts(question, client, model, breadth)
    scored = [(t, evaluate_thought(t, question, client, model)) for t in thoughts]
    scored.sort(key=lambda x: x[1], reverse=True)

    for current_depth in range(1, depth):
        next_thoughts = []
        for thought, score in scored[:2]:
            extensions = extend_thought(thought, question, client, model, breadth)
            for ext in extensions:
                ext_score = evaluate_thought(ext, question, client, model)
                next_thoughts.append((ext, ext_score))
        scored = sorted(next_thoughts, key=lambda x: x[1], reverse=True)

    best_thought = scored[0][0] if scored else ""
    return extract_answer(best_thought), best_thought
```

El evaluador es en sí mismo una llamada al LLM. Le preguntas al modelo: "En una escala de 0.0 a 1.0, ¿cuán prometedora es esta ruta de razonamiento para resolver el problema?" Esta es la idea clave de ToT -- el modelo evalúa sus propias soluciones parciales.

### Paso 5: Pipeline Completo

El pipeline combina todas las técnicas con una estrategia de escalado.

```python
def solve_with_escalation(question, examples, client, model):
    single_answer, _ = few_shot_cot_solve(question, examples, client, model)

    sc_answer, confidence, _, _ = self_consistency_solve(
        question, examples, client, model, n_samples=5
    )

    if confidence >= 0.8 and single_answer == sc_answer:
        return sc_answer, "self_consistency", confidence

    tot_answer, _ = tree_of_thought_solve(question, client, model)
    return tot_answer, "tree_of_thought", None
```

La lógica de escalado: prueba primero lo barato (CoT único). Una única ruta determinista no aporta ningún voto, así que su control de calidad es la coincidencia: la respuesta a temperatura 0 tiene que coincidir con la respuesta mayoritaria de las rutas muestreadas. Si no coincide, o si la confianza de self-consistency está por debajo de 0.8 (menos de 4 de 5 muestras coinciden), escala a ToT. Esto equilibra coste y precisión -- la mayoría de los problemas se resuelven de forma barata, los problemas difíciles obtienen más cómputo.

## Úsalo

### Prompts Few-Shot Basados en Plantillas

LangChain proporciona soporte integrado para plantillas de prompts y parsing de salida que simplifican los patrones few-shot y CoT:

```python
from langchain_core.prompts import FewShotPromptTemplate, PromptTemplate
from langchain_openai import ChatOpenAI

example_prompt = PromptTemplate(
    input_variables=["question", "reasoning", "answer"],
    template="Q: {question}\nA: {reasoning} The answer is {answer}."
)

few_shot_prompt = FewShotPromptTemplate(
    examples=examples,
    example_prompt=example_prompt,
    suffix="Q: {input}\nA: Let's think step by step.",
    input_variables=["input"]
)

llm = ChatOpenAI(model="gpt-4o", temperature=0.7)
chain = few_shot_prompt | llm
result = chain.invoke({"input": "If a train travels 120 km in 2 hours..."})
```

LangChain también tiene clases `ExampleSelector` para selección por similitud semántica:

```python
from langchain_core.example_selectors import SemanticSimilarityExampleSelector
from langchain_openai import OpenAIEmbeddings

selector = SemanticSimilarityExampleSelector.from_examples(
    examples,
    OpenAIEmbeddings(),
    k=3
)
```

### Prompts Compilados

DSPy trata las estrategias de prompting como módulos optimizables. En lugar de escribir prompts CoT a mano, defines una signature y dejas que DSPy optimice el prompt:

```python
import dspy

dspy.configure(lm=dspy.LM("openai/gpt-4o", temperature=0.7))

class MathSolver(dspy.Module):
    def __init__(self):
        self.solve = dspy.ChainOfThought("question -> answer")

    def forward(self, question):
        return self.solve(question=question)

solver = MathSolver()
result = solver(question="Janet's ducks lay 16 eggs per day...")
```

El `ChainOfThought` de DSPy añade automáticamente trazas de razonamiento. `dspy.majority` implementa self-consistency:

```python
result = dspy.majority(
    [solver(question=q) for _ in range(5)],
    field="answer"
)
```

### Comparación: Desde Cero vs Frameworks

| Característica | Desde Cero (esta lección) | LangChain | DSPy |
|---------|--------------------------|-----------|------|
| Control sobre el formato del prompt | Total | Basado en plantillas | Automático |
| Self-consistency | Votación manual | Manual | Integrado (`dspy.majority`) |
| Selección de ejemplos | Lógica personalizada | `ExampleSelector` | `dspy.BootstrapFewShot` |
| Árbol de Pensamiento | Búsqueda de árbol personalizada | Cadenas de la comunidad | No integrado |
| Optimización de prompts | Iteración manual | Manual | Compilación automática |
| Mejor para | Aprendizaje, pipelines personalizados | Flujos de trabajo estándar | Investigación, optimización |

## Lánzalo

Esta lección produce dos artefactos.

**1. Prompt de Cadena de Razonamiento** (`outputs/prompt-reasoning-chain.md`): una plantilla de prompt lista para producción para few-shot CoT con self-consistency. Conecta tus ejemplos y tu dominio de problema.

**2. Skill de Selección de Patrón CoT** (`outputs/skill-cot-patterns.md`): un marco de decisión para elegir la técnica de razonamiento adecuada según el tipo de tarea, los requisitos de precisión y las restricciones de coste.

## Ejercicios

1. **Mide la brecha**: Toma 10 problemas de GSM8K. Resuelve cada uno con zero-shot, few-shot, zero-shot CoT y few-shot CoT. Registra la precisión de cada uno. ¿Qué técnica aporta la mayor mejora en tu modelo?

2. **Experimento de selección de ejemplos**: Para los mismos 10 problemas, compara la selección aleatoria de ejemplos vs ejemplos similares elegidos a mano. Mide la diferencia de precisión. ¿En qué punto la calidad de los ejemplos importa más que la cantidad?

3. **Curva de coste de self-consistency**: Ejecuta self-consistency con N=1, 3, 5, 7, 10 en 20 problemas de GSM8K. Grafica precisión vs coste (tokens totales). ¿Dónde está la rodilla de la curva para tu modelo?

4. **Construye un bucle ReAct**: Extiende el pipeline con una herramienta de calculadora. Cuando el modelo genere una expresión matemática, execútala con el `eval()` de Python (en un sandbox) y retroalimenta el resultado. Mide si el razonamiento fundamentado en herramientas supera al CoT puro.

5. **ToT para tareas creativas**: Adapta el solver de árbol de pensamiento para una tarea de escritura creativa: "Escribe un cuento de 6 palabras que sea a la vez gracioso y triste." Usa el LLM como evaluador. ¿La exploración ramificada produce mejores salidas creativas que la generación de una sola pasada?

## Términos Clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Few-shot prompting | "Dale algunos ejemplos" | Incluir demostraciones de entrada-salida en el prompt para anclar el formato de salida y el comportamiento del modelo |
| Chain-of-Thought | "Hazlo pensar paso a paso" | Provocar tokens intermedios de razonamiento que extienden la computación efectiva del modelo antes de producir una respuesta final |
| Self-Consistency | "Ejecútalo varias veces" | Muestrear N rutas de razonamiento diversas a temperatura > 0 y seleccionar la respuesta final más común por voto de mayoría |
| Tree-of-Thought | "Deja que explore opciones" | Búsqueda estructurada sobre ramas de razonamiento donde cada solución parcial se evalúa y solo las rutas prometedoras se expanden |
| ReAct | "Pensar + uso de herramientas" | Intercalar trazas de razonamiento con acciones externas (búsqueda, cómputo, llamadas a API) en un bucle Thought-Action-Observation |
| Prompt chaining | "Divídelo en pasos" | Descomponer una tarea compleja en prompts secuenciales donde cada salida alimenta la siguiente entrada |
| Zero-shot CoT | "Solo añade 'think step by step'" | Añadir una frase desencadenante de razonamiento a un prompt sin ningún ejemplo, confiando en la capacidad latente de razonamiento del modelo |

## Lecturas Adicionales

- [Chain-of-Thought Prompting Elicits Reasoning in Large Language Models](https://arxiv.org/abs/2201.11903) -- Wei et al. 2022. El paper original de CoT de Google Brain. Lee las secciones 2-3 para los resultados principales.
- [Self-Consistency Improves Chain of Thought Reasoning in Language Models](https://arxiv.org/abs/2203.11171) -- Wang et al. 2023. El paper de self-consistency. La Tabla 1 tiene todos los números que necesitas.
- [Tree of Thoughts: Deliberate Problem Solving with Large Language Models](https://arxiv.org/abs/2305.10601) -- Yao et al. 2023. El paper de ToT. Los resultados de Game of 24 en la sección 4 son lo destacado.
- [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629) -- Yao et al. 2022. La base de los agentes de IA modernos. La sección 3 explica el bucle Thought-Action-Observation.
- [Large Language Models are Zero-Shot Reasoners](https://arxiv.org/abs/2205.11916) -- Kojima et al. 2022. El paper de "Let's think step by step". Sorprendentemente efectivo para lo simple que es.
- [DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines](https://arxiv.org/abs/2310.03714) -- Khattab et al. 2023. Trata el prompting como un problema de compilación. Léelo si quieres ir más allá de la ingeniería de prompts manual.
- [OpenAI — Reasoning models guide](https://platform.openai.com/docs/guides/reasoning) -- guía del proveedor sobre cuándo la cadena de pensamiento se convierte en un modo de "razonamiento" interno con precio por token frente a un truco a nivel de prompt.
- [Lightman et al., "Let's Verify Step by Step" (2023)](https://arxiv.org/abs/2305.20050) -- modelos de recompensa por proceso (PRM) que califican cada paso de una cadena; la señal de supervisión del razonamiento que sucede a las recompensas basadas solo en el resultado.
- [Snell et al., "Scaling LLM Test-Time Compute Optimally" (2024)](https://arxiv.org/abs/2408.03314) -- estudio sistemático de la longitud de CoT, el muestreo con self-consistency y MCTS; el destino de "think step by step" cuando la precisión importa más que la latencia.