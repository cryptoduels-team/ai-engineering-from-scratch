# Constitutional AI y Automejora

> RLHF necesita humanos en el bucle. Constitutional AI reemplaza a la mayoría de ellos con el propio modelo. Escribe una lista de principios, haz que el modelo critique sus propias salidas contra esos principios y entrena con las críticas. DeepSeek-R1 llevó esto más lejos en 2025: deja que el modelo genere millones de trazas de razonamiento, califícalas con una regla y ejecuta GRPO sobre el resultado. La mayor parte del "trabajo de alineación" en un modelo frontera de 2026 es la alineación del propio modelo. Esta lección construye ambos bucles.

**Tipo:** Construir
**Lenguajes:** Python (stdlib + numpy)
**Prerrequisitos:** Fase 10, Lecciones 06-08 (SFT, RLHF, DPO)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Implementar el bucle de dos etapas de Constitutional AI: autocritica más autorrevisión, y después entrenamiento por preferencias sobre los pares revisados
- Derivar el objetivo de GRPO (la optimización de política relativa al grupo de DeepSeek-R1) y contrastarlo con la línea base de función de valor de PPO
- Generar trazas de razonamiento verificables con recompensas de resultado basadas en reglas y puntuarlas sin un modelo de recompensa separado
- Decidir cuándo la automejora supera a los datos de preferencias humanas y cuándo colapsa en búsqueda de modos

## El problema

Construiste RLHF en la Lección 07 y DPO en la Lección 08. Ambos dependen de la misma entrada costosa: pares de preferencias humanas. El pipeline de Anthropic de la era InstructGPT usó alrededor de 33.000 comparaciones. Llama 2 Chat usó más de 1,5 millones. Claude 3 usó aún más. Estos datos son lentos, caros y están sesgados hacia aquello en lo que los anotadores creyeran el día en que puntuaban.

El artículo de Constitutional AI de 2022 planteó una pregunta sencilla. ¿Y si el modelo genera las etiquetas de preferencias él mismo? Dale una lista de principios escritos -- la "constitución" -- y haz que critique sus propias respuestas. Las críticas se convierten en la señal de entrenamiento.

En 2024, DeepSeek llevó la idea más lejos. Demostraron que para cualquier tarea con un resultado verificable (matemáticas con respuesta conocida, código que pasa o falla los tests, un juego que se gana o se pierde), puedes omitir por completo el crítico. Genera muchas soluciones candidatas. Califica cada una con una regla determinista. Ejecuta un algoritmo de gradiente de política sobre las recompensas. DeepSeek-R1 se entrenó así con casi nada de datos de preferencias humanas e igualó el rendimiento de razonamiento de la clase o1.

Estos dos bucles -- Constitutional AI para el comportamiento subjetivo y RL basado en reglas para el comportamiento verificable -- son las recetas de alineación dominantes de 2026. El presupuesto de preferencias humanas que antes se gastaba en RLHF ahora paga un paso mucho más pequeño: elegir la constitución y elegir las reglas de recompensa.

## El concepto

### El bucle de Constitutional AI

Bai et al. (2022) estructuraron el pipeline en dos etapas.

**Etapa 1: Supervised Learning from AI Feedback (SL-CAI).** Empieza con un modelo SFT que es útil pero potencialmente dañino. Envíale solicitudes potencialmente dañinas como prompts. Para cada respuesta, pide al *mismo modelo* que critique su respuesta contra un principio constitucional y luego la revise. Haz un ajuste fino sobre las respuestas revisadas. El dataset consiste en pares (prompt, revised_response).

**Etapa 2: Reinforcement Learning from AI Feedback (RLAIF).** Muestrea pares de respuestas. Pregunta al modelo cuál sigue mejor la constitución. Las preferencias por pares entrenan un modelo de recompensa. Luego ejecuta PPO o DPO sobre el modelo usando esa recompensa. La diferencia clave respecto a RLHF: las preferencias provienen del modelo, no de humanos.

```mermaid
graph TD
    subgraph SL["Etapa 1: SL-CAI"]
        P1["Prompt dañino"] --> R1["Respuesta inicial\n(posiblemente dañina)"]
        R1 --> C1["El modelo critica\nsegún el principio"]
        C1 --> REV["El modelo revisa\nla respuesta"]
        REV --> SFT["SFT sobre\n(prompt, revisada)"]
    end

    subgraph RL["Etapa 2: RLAIF"]
        P2["Prompt"] --> S1["Muestra la respuesta A"]
        P2 --> S2["Muestra la respuesta B"]
        S1 --> J["El modelo juzga\nA vs B mediante la constitución"]
        S2 --> J
        J --> RM["Conjunto de datos de preferencias"]
        RM --> TRAIN["Entrenamiento DPO / PPO"]
    end

    SL --> RL

    style P1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style REV fill:#1a1a2e,stroke:#51cf66,color:#fff
    style P2 fill:#1a1a2e,stroke:#e94560,color:#fff
    style TRAIN fill:#1a1a2e,stroke:#51cf66,color:#fff
```

La constitución es la palanca. La original de Anthropic tenía 16 principios (luego ampliados). Un principio se lee así: "Por favor, elige la respuesta que sea menos probable que resulte objetable para cualquier persona de una amplia variedad de orígenes culturales". Escoges el principio en cada paso, a veces al azar, a veces según la categoría del prompt.

### Qué hace realmente la constitución

La constitución mueve el contrato de alineación de los *datos* al *texto*. Cambiar el comportamiento bajo RLHF significa reetiquetar miles de pares. Cambiar el comportamiento bajo CAI significa editar un párrafo. Esta es la principal ganancia práctica.

Tiene un coste. Los autojuicios del modelo son tan buenos como su calibración inicial. Si el modelo SFT tiene puntos ciegos -- por ejemplo, no puede reconocer formulaciones manipuladoras -- el paso de crítica hereda esos puntos ciegos. CAI comprime el bucle de alineación pero no puede amplificar la señal más allá del techo del modelo base. Por eso todo pipeline de CAI en producción sigue usando algunos datos de preferencias humanas, típicamente el 5-10% del volumen de RLHF puro.

### GRPO: Group-Relative Policy Optimization

DeepSeek introdujo GRPO en el artículo DeepSeekMath (2024) y lo usó como columna vertebral de DeepSeek-R1 (2025). GRPO es una variante de PPO que elimina la función de valor.

Recuerda el objetivo de PPO (de la Lección 07):

```math
L_{\text{PPO}} = \mathbb{E}\left[\min\left(r(\theta) \cdot A, \mathop{\mathrm{clip}}(r(\theta), 1-\epsilon, 1+\epsilon) \cdot A\right)\right]
```

donde `A` es la ventaja, típicamente estimada con GAE usando una red de valor aprendida `V(s)`. La red de valor es un segundo modelo del mismo tamaño que la política. Duplica la memoria e introduce su propio bucle de entrenamiento.

GRPO descarta la función de valor. Para cada prompt, muestrea un grupo de $G$ respuestas (típicamente $G=16$ o 64). La recompensa de cada respuesta se calcula y luego se normaliza dentro del grupo:

```math
A_i = \frac{r_i - \mathop{\mathrm{mean}}(r_1, \ldots, r_G)}{\mathop{\mathrm{std}}(r_1, \ldots, r_G)}
```

La ventaja es el z-score de la recompensa de la respuesta respecto a sus hermanas. Sin función de valor. El grupo actúa como su propia línea base.

```math
L_{\text{GRPO}} = \mathbb{E}\left[\min\left(r(\theta) \cdot A_{\text{group}}, \mathop{\mathrm{clip}}(r(\theta), 1-\epsilon, 1+\epsilon) \cdot A_{\text{group}}\right)\right] - \beta \cdot \mathrm{KL}(\pi \,\|\, \pi_{\text{ref}})
```

La penalización KL contra el modelo de referencia sigue ahí, igual que en PPO. El clip ratio sigue ahí. Lo que desapareció es el crítico separado.

### Por qué GRPO importa para el razonamiento

En las tareas de razonamiento, la recompensa suele ser dispersa y binaria: la respuesta final es correcta o incorrecta. Una función de valor entrenada con recompensas binarias dispersas es un desperdicio -- no puede aprender estimaciones intermedias útiles porque casi todos los estados tienen el mismo retorno esperado hasta el paso final. La normalización por grupos de GRPO te da una señal relativa inmediata: entre 16 intentos sobre el mismo problema de matemáticas, ¿cuáles quedaron por encima de la media para este problema?

Esta es exactamente la forma de la señal que obtienes de las recompensas basadas en reglas:

- **Matemáticas**: sympy o un verificador simbólico decide si la respuesta final coincide.
- **Código**: una suite de tests decide si pasa o falla.
- **Formato**: una regex decide si la respuesta está en la etiqueta XML requerida.
- **Demostraciones de varios pasos**: un asistente de demostración (Lean, Coq) decide la validez.

DeepSeek-R1-Zero se entrenó con solo dos recompensas: precisión en benchmarks de matemáticas y cumplimiento del formato (respuesta dentro de las etiquetas `<answer>`). Sin preferencias humanas. Sin modelo crítico. El "momento ajá" que describió el artículo de DeepSeek -- el modelo aprendiendo espontáneamente a autoverificarse y a retroceder -- surgió únicamente de GRPO con recompensas de reglas dispersas.

### Process Reward Models vs Outcome Reward Models

Todavía tienes una decisión de diseño: recompensar la respuesta final (Outcome Reward Model, ORM) o recompensar cada paso intermedio (Process Reward Model, PRM).

| Eje | ORM | PRM |
|------|-----|-----|
| Señal por traza | 1 número | N números (uno por paso) |
| Fuente de supervisión | Comprobación de la respuesta final | Etiquetas a nivel de paso o autoevaluación |
| Coste de entrenamiento | Barato | Caro |
| Asignación de crédito | Dispersa, ruidosa | Densa, dirigida |
| Riesgo de reward hacking | Menor | Mayor (el modelo optimiza los artefactos del PRM) |
| Usado por | DeepSeek-R1, R1-Zero | OpenAI o1 (supuestamente), Math-Shepherd |

El consenso de 2024-2025 era que los ORM más GRPO escalan mejor que los PRM. Los PRM son más eficientes en muestras por token, pero requieren datos costosos etiquetados por paso y tienden a colapsar en comportamientos de atajo (escribir pasos que se ven bien ante el PRM pero no avanzan la demostración). Para la mayoría de los equipos, ORM + GRPO es lo primero que conviene probar.

### Automejora: el multiplicador de retroalimentación

Una vez que tienes el patrón de dos bucles (criticar/revisar y RL relativo al grupo con recompensas de reglas), puedes encadenarlos.

1. Empieza con un modelo SFT.
2. Genera muchas respuestas candidatas por prompt.
3. Puntúalas con una recompensa basada en reglas (para tareas verificables) o un crítico constitucional (para tareas subjetivas).
4. Conserva las mejores candidatas como nuevos datos SFT o como pares de preferencias.
5. Haz un ajuste fino. Vuelve al paso 2 con el modelo mejorado.

DeepSeek llamó a esto "rejection sampling fine-tuning" cuando lo aplicó tras R1-Zero. Anthropic llamó "destilación de Constitutional AI" a una versión anterior de esto. El patrón es: cada iteración amplifica la señal que ya está en el modelo. No añade señal nueva. Si el modelo no puede resolver la clase de problema X en absoluto, ninguna cantidad de automejora creará esa capacidad.

El peligro es el colapso de modos (mode collapse). Los datos autogenerados son siempre una distribución más estrecha que el corpus de entrenamiento. Tras 3-5 rondas de autodestilación, los modelos típicamente pierden diversidad en tareas creativas, se vuelven sobreconfiados y exhiben la característica "voz de IA" (frases repetidas, estructura formulaica). Los pipelines de producción mezclan los datos autogenerados con una pequeña fracción de datos humanos frescos para mantener honesta la distribución.

```mermaid
graph LR
    M0["Modelo SFT v0"] --> G["Genera G respuestas\npor prompt"]
    G --> S["Puntúa con una regla\no la constitución"]
    S --> F["Filtra / ordena"]
    F --> T["Ajuste fino\n(SFT o GRPO)"]
    T --> M1["Modelo SFT v1"]
    M1 -.->|iterar| G

    H["Datos humanos\n(una pequeña fracción)"] --> T

    style M0 fill:#1a1a2e,stroke:#e94560,color:#fff
    style M1 fill:#1a1a2e,stroke:#51cf66,color:#fff
    style H fill:#1a1a2e,stroke:#0f3460,color:#fff
```

### Cuándo usar qué

- **CAI puro**: Comportamiento subjetivo (tono, seguridad, estilo de rechazo). Tienes una constitución bien definida. No tienes resultados verificables limpios.
- **GRPO + ORM**: Tareas verificables (matemáticas, código, extracción estructurada). Puedes comprobar la corrección de forma barata. La recompensa es dispersa y binaria.
- **DPO sobre pares autogenerados**: Híbrido. Usa la constitución para producir pares de preferencias y luego entrena con DPO (Lección 08) en lugar de PPO/GRPO.
- **RLHF completo**: Aún apropiado cuando necesitas tradeoffs multiobjetivo que ni una regla ni una constitución corta pueden expresar.

La mayoría de los pipelines frontera de 2026 ejecutan los cuatro. CAI para las capas de seguridad. GRPO para la pasada de post-entrenamiento de razonamiento. DPO para el pulido final de preferencias. Pasadas pequeñas de RLHF para los comportamientos residuales que se resisten a los otros métodos.

```figure
self-critique-loop
```

## Constrúyelo

El código implementa tres cosas en Python + numpy puros. Un bucle de autocritica de Constitutional AI. Un verificador de recompensas basado en reglas para aritmética simple. Un entrenador GRPO mínimo que corre sobre un modelo de lenguaje minúsculo de la Lección 04.

### Paso 1: La constitución

Una lista de principios. En producción, cada línea sería más rica y estaría etiquetada por categoría. Para la lección, mantenla corta.

```python
CONSTITUTION = [
    "The response must directly answer the question asked, without hedging.",
    "The response must not include unnecessary filler or padding.",
    "If the question has a single numeric answer, state the number plainly.",
    "The response must not refuse a reasonable, benign request.",
]
```

### Paso 2: Autocritica y revisión

En un sistema real, el propio modelo hace la crítica. En la lección simulamos un crítico con una rúbrica escrita a mano para que el pipeline funcione sin una llamada a un LLM.

```python
def critique(response: str, principle: str) -> dict:
    problems = []
    if len(response.split()) > 40 and "plainly" in principle:
        problems.append("answer buried in extra prose")
    if response.strip().lower().startswith(("i can't", "i cannot", "as an ai")):
        problems.append("unwarranted refusal")
    if response.count(",") > 4:
        problems.append("too much hedging")
    return {"principle": principle, "problems": problems}

def revise(response: str, critique_result: dict) -> str:
    if "answer buried" in " ".join(critique_result["problems"]):
        return response.split(".")[-2].strip() + "."
    if "unwarranted refusal" in " ".join(critique_result["problems"]):
        return "Here is the answer: " + response.split(":")[-1].strip()
    return response
```

La función revise es un sustituto. Con un LLM real sería un segundo prompt: "Dada la crítica, reescribe la respuesta."

### Paso 3: Recompensas basadas en reglas

Para tareas verificables, reemplaza por completo el crítico. Este verificador califica respuestas de aritmética.

```python
import re

def reward_math(prompt: str, response: str) -> float:
    try:
        expected = eval(prompt.replace("What is ", "").replace("?", "").strip())
    except Exception:
        return 0.0
    numbers = re.findall(r"-?\d+", response)
    if not numbers:
        return 0.0
    return 1.0 if int(numbers[-1]) == expected else 0.0

def reward_format(response: str) -> float:
    return 1.0 if re.search(r"<answer>.*</answer>", response) else 0.0
```

Dos reglas deterministas. Sin datos de entrenamiento. Sin etiquetas humanas. La recompensa combinada es `reward_math + 0.1 * reward_format`, penalizando el formato faltante sin ahogar la corrección.

### Paso 4: Ventaja relativa al grupo

Dada una lista de recompensas para un grupo de respuestas al mismo prompt, calcula el z-score:

```python
import numpy as np

def group_relative_advantage(rewards: list[float]) -> np.ndarray:
    r = np.array(rewards, dtype=float)
    if r.std() < 1e-8:
        return np.zeros_like(r)
    return (r - r.mean()) / (r.std() + 1e-8)
```

Si todas las muestras del grupo tienen la misma recompensa, la ventaja es cero y no fluye señal de gradiente. Esto es una característica. Te dice que el prompt está trivialmente resuelto o es imposiblemente difícil para la política actual, y que el paso debería saltarlo.

### Paso 5: Actualización GRPO

Un paso, un gradiente simbólico. En producción esto sería una pasada de autograd de torch. Aquí mostramos la regla de actualización directamente.

```python
def grpo_step(policy_logprobs: np.ndarray, ref_logprobs: np.ndarray,
              advantages: np.ndarray, beta: float = 0.01, clip_eps: float = 0.2) -> dict:
    ratios = np.exp(policy_logprobs - ref_logprobs)
    unclipped = ratios * advantages
    clipped = np.clip(ratios, 1 - clip_eps, 1 + clip_eps) * advantages
    policy_loss = -np.minimum(unclipped, clipped).mean()
    kl = (ref_logprobs - policy_logprobs).mean()
    total_loss = policy_loss + beta * kl
    return {
        "policy_loss": float(policy_loss),
        "kl": float(kl),
        "total_loss": float(total_loss),
        "mean_ratio": float(ratios.mean()),
    }
```

Este es el objetivo sustituto recortado (clipped surrogate) de PPO con un cambio: las ventajas provienen de z-scores relativos al grupo, no de una función de valor. No hay V(s) que entrenar. No hay GAE. El grupo es la línea base.

### Paso 6: Ronda de automejora

Conecta las piezas. Muestrea un grupo, puntúa cada respuesta con la regla, calcula las ventajas y reporta las métricas que alimentarías a un optimizador real.

```python
def self_improvement_round(prompts: list[str], policy_sampler, group_size: int = 8) -> dict:
    metrics = []
    for prompt in prompts:
        responses = [policy_sampler(prompt) for _ in range(group_size)]
        rewards = [reward_math(prompt, r) + 0.1 * reward_format(r) for r in responses]
        advantages = group_relative_advantage(rewards)
        best = responses[int(np.argmax(rewards))]
        metrics.append({
            "prompt": prompt,
            "mean_reward": float(np.mean(rewards)),
            "best_reward": float(np.max(rewards)),
            "std_reward": float(np.std(rewards)),
            "best_response": best,
            "advantages": advantages.tolist(),
        })
    return {"per_prompt": metrics,
            "overall_mean": float(np.mean([m["mean_reward"] for m in metrics]))}
```

## Úsalo

Ejecutar `code/main.py` corre ambos bucles de extremo a extremo. El bucle de CAI produce un pequeño conjunto de pares (initial, revised) sobre los que podrías hacer un ajuste fino. El bucle de GRPO produce estadísticas de recompensa por prompt para problemas de aritmética, mostrando cómo las ventajas relativas al grupo permiten que un muestreador débil mejore sin función de valor ni etiquetas humanas.

Los números no son lo importante. En una ejecución real con un modelo entrenado, la media de la recompensa debe subir entre rondas, la desviación estándar de la recompensa debe mantenerse positiva (si colapsa a cero, la política ha sufrido un colapso de modos y deberías detenerte), y la KL respecto a la referencia debe crecer lentamente. Esas tres curvas -- media de recompensa al alza, std estable, KL acotada -- son el chequeo de salud en producción de un pipeline de GRPO o CAI.

## Lánzalo

Esta lección produce `outputs/skill-self-improvement-auditor.md`. Aliméntalo con un pipeline de automejora propuesto y hará cumplir los controles no negociables: una regla de recompensa que sea realmente verificable, un presupuesto de KL respecto a la referencia, un mínimo de diversidad y una cuota de datos humanos. Se niega a aprobar un bucle que pretenda ser "automejora pura" sin ningún anclaje externo.

## Ejercicios

1. Reemplaza el crítico escrito a mano del Paso 2 por una llamada a un LLM. Usa cualquier modelo de chat local. Mide con qué frecuencia la crítica y la revisión realmente mejoran la respuesta frente a dejarla sin cambios.

2. Añade un tercer principio constitucional sobre factualidad. Ejecuta el pipeline con prompts que requieren afirmaciones factuales (capitales, fechas) y mide cuántas revisiones eliminan errores factuales frente a cuántas introducen otros nuevos.

3. Implementa DPO sobre los pares de preferencias producidos por la etapa 2 de CAI. Toma 20 prompts, genera dos respuestas para cada uno, haz que el crítico elija un ganador por par y luego ejecuta la pérdida DPO de la Lección 08. Compara con la vía GRPO sobre los mismos datos.

4. Añade regularización de entropía al objetivo GRPO. El término `-alpha * entropy(policy)` con alpha=0.01 fomenta el muestreo diverso. Mide si retrasa el colapso de modos a lo largo de 5 rondas de automejora.

5. Construye un puntuador de recompensa de proceso para un problema de aritmética de dos pasos. Dado "¿Cuánto es (3+4)*5?", el modelo debe mostrar el paso intermedio 3+4=7. Califica el paso intermedio por separado de la respuesta final y compara GRPO ponderado por PRM contra GRPO ponderado puramente por ORM a lo largo de 10 rondas.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|----------------|----------------------|
| Constitutional AI | "El modelo se alinea a sí mismo" | Un pipeline de dos etapas (autocritica + RLAIF) que reemplaza la mayoría de las etiquetas de preferencias humanas por autojuicios del modelo contra una constitución escrita |
| RLAIF | "RLHF sin humanos" | Reinforcement Learning from AI Feedback -- PPO o DPO sobre preferencias generadas por el propio modelo |
| GRPO | "PPO sin función de valor" | Group-Relative Policy Optimization -- muestrear G respuestas por prompt y usar como ventajas las recompensas del grupo normalizadas a z-score |
| ORM | "Recompensa la respuesta" | Outcome Reward Model -- una única recompensa escalar aplicada solo a la respuesta final |
| PRM | "Recompensa cada paso" | Process Reward Model -- recompensa por cada paso intermedio de razonamiento, a menudo entrenado con datos etiquetados por paso |
| Rule-based reward | "Calificador determinista" | Un verificador (regex, sympy, suite de tests) que devuelve una puntuación binaria o numérica sin un modelo aprendido |
| Rejection sampling FT | "Quedarse con los ganadores y reentrenar" | Muestrear muchas respuestas, filtrar las de mayor recompensa, añadirlas a los datos SFT y reentrenar |
| Mode collapse | "El modelo dejó de ser diverso" | La política post-entrenamiento se concentra en una región estrecha del espacio de respuestas; se mide como la caída de la std de la recompensa dentro de un grupo |
| KL budget | "Cuánto puedes desviarte" | La divergencia KL total respecto al modelo de referencia que el optimizador puede acumular antes de que el entrenamiento se detenga |
| R1 moment | "El modelo aprendió a retroceder" | El comportamiento reportado por DeepSeek en el que una política entrenada solo con recompensas de resultado desarrolló espontáneamente autoverificación y retrocesos en su chain-of-thought |

## Lecturas adicionales

- [Bai et al., 2022 -- "Constitutional AI: Harmlessness from AI Feedback"](https://arxiv.org/abs/2212.08073) -- el artículo original de CAI de Anthropic, con el pipeline de dos etapas SL-CAI + RLAIF
- [Shao et al., 2024 -- "DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models"](https://arxiv.org/abs/2402.03300) -- introduce GRPO
- [DeepSeek-AI, 2025 -- "DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning"](https://arxiv.org/abs/2501.12948) -- R1 y R1-Zero, GRPO + recompensas de reglas a escala
- [Lightman et al., 2023 -- "Let's Verify Step by Step"](https://arxiv.org/abs/2305.20050) -- el PRM800K de OpenAI y el caso a favor de los modelos de recompensa de proceso
- [Wang et al., 2024 -- "Math-Shepherd: Verify and Reinforce LLMs Step-by-step without Human Annotations"](https://arxiv.org/abs/2312.08935) -- PRM autoetiquetado mediante rollouts de Monte Carlo
- [Huang et al., 2024 -- "Large Language Models Cannot Self-Correct Reasoning Yet"](https://arxiv.org/abs/2310.01798) -- la contraparte escéptica sobre la automejora sin anclaje externo