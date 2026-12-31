# Evaluación: pruebas de referencia y LM Evaluation Harness

> Ley de Goodhart: cuando una medida se convierte en un objetivo, deja de ser una buena medida. Todos los laboratorios frontera manipulan los benchmarks. Los puntajes de MMLU suben mientras los modelos siguen sin poder contar de forma confiable cuántas letras R hay en "strawberry". La única evaluación que importa es TU eval -- en TU tarea, con TUS datos.

**Tipo:** Construir
**Lenguajes:** Python
**Prerrequisitos:** Fase 10, Lecciones 01-05 (LLMs from Scratch)
**Tiempo:** ~90 minutos

## Objetivos de Aprendizaje

- Construir un harness de evaluación personalizado que ejecute benchmarks de opción múltiple y de respuesta abierta contra un modelo de lenguaje
- Explicar por qué los benchmarks estándar (MMLU, HumanEval) se saturan y dejan de diferenciar a los modelos frontera
- Implementar evals específicos por tarea con métricas adecuadas: exact match, F1, BLEU y puntuación LLM-as-judge
- Diseñar una suite de evaluación personalizada orientada a tu caso de uso específico en lugar de depender únicamente de los leaderboards públicos

## El Problema

MMLU se publicó en 2020 con 15,908 preguntas en 57 asignaturas. En tres años, los modelos frontera lo saturaron. GPT-4 obtuvo 86.4%. Claude 3 Opus obtuvo 86.8%. Llama 3 405B obtuvo 88.6%. El leaderboard se comprimió en un rango de 3 puntos donde las diferencias son ruido estadístico, no brechas reales de capacidad.

Mientras tanto, esos mismos modelos fallan en tareas que un niño de 10 años resuelve sin pensar. Claude 3.5 Sonnet, con 88.7% en MMLU, al principio no podía contar las letras de "strawberry" -- una tarea que no requiere ningún conocimiento del mundo ni razonamiento, solo iteración a nivel de caracteres. HumanEval evalúa la generación de código con 164 problemas. Los modelos obtienen más de 90% y aun así producen código que falla en casos borde que cualquier desarrollador junior detectaría.

La brecha entre el rendimiento en benchmarks y la confiabilidad en el mundo real es el problema central de la evaluación de LLMs. Los benchmarks te dicen cómo rinde un modelo en el benchmark. No te dicen casi nada sobre cómo rendirá ese modelo en tu tarea específica, con tus datos específicos, bajo tus modos de falla específicos. Si estás construyendo un bot de soporte al cliente, MMLU es irrelevante. Si estás construyendo un asistente de código, HumanEval solo cubre generación a nivel de función -- no dice nada sobre depuración, refactorización ni explicar código a través de archivos.

Necesitas evals personalizados. No porque los benchmarks sean inútiles -- son útiles para una selección aproximada de modelos -- sino porque la evaluación final debe coincidir exactamente con tus condiciones de despliegue.

## El Concepto

### El Panorama de los Evals

Existen tres categorías de evaluación, cada una con distinto costo y calidad de señal.

**Benchmarks** son suites de pruebas estandarizadas. MMLU, HumanEval, SWE-bench, MATH, ARC, HellaSwag. Ejecutas un modelo contra el benchmark y obtienes un puntaje. La ventaja: todos usan la misma prueba, así que puedes comparar modelos. La desventaja: los modelos y los datos de entrenamiento contaminan cada vez más estos benchmarks. Los laboratorios entrenan con datos que incluyen preguntas de benchmarks. Los puntajes suben. La capacidad puede que no.

**Evals personalizados** son suites de pruebas que construyes para tu caso de uso específico. Tú defines las entradas, las salidas esperadas y la función de puntuación. Un resumidor de documentos legales se evalúa sobre documentos legales. Un generador de SQL se evalúa sobre tu esquema de base de datos. Son costosos de crear, pero son la única evaluación que predice el rendimiento en producción.

**Evals humanos** usan anotadores pagados para juzgar las salidas del modelo según criterios como utilidad, corrección, fluidez y seguridad. El estándar de oro para tareas abiertas donde la puntuación automatizada falla. Chatbot Arena ha recopilado más de 2 millones de votos de preferencia humana entre más de 100 modelos. La desventaja: costo ($0.10-$2.00 por juicio) y velocidad (horas a días).

```mermaid
graph TD
    subgraph Eval["Panorama de la evaluación"]
        direction LR
        B["Benchmarks\n(MMLU, HumanEval)\nBaratos, estandarizados\nManipulables, desfasados"]
        C["Evals personalizados\nTu tarea, tus datos\nLa señal más alta\nCaros de construir"]
        H["Evals humanos\n(Chatbot Arena)\nEstándar de oro\nLentos, costosos"]
    end

    B -->|"selección <br/>aproximada de modelos"| C
    C -->|"casos ambiguos"| H

    style B fill:#1a1a2e,stroke:#ffa500,color:#fff
    style C fill:#1a1a2e,stroke:#51cf66,color:#fff
    style H fill:#1a1a2e,stroke:#e94560,color:#fff
```

### Por Qué se Rompen los Benchmarks

Tres mecanismos hacen que los puntajes de los benchmarks dejen de reflejar la capacidad real.

**Contaminación de datos.** Los corpus de entrenamiento rascan internet. Las preguntas de los benchmarks viven en internet. Los modelos ven las respuestas durante el entrenamiento. Esto no es trampa en el sentido tradicional -- los laboratorios no incluyen datos de benchmarks intencionalmente. Pero el rastreo a escala web hace que sea casi imposible excluirlos.

**Enseñar para el examen.** Los laboratorios optimizan las mezclas de entrenamiento para el rendimiento en benchmarks. Si el 5% de la mezcla de entrenamiento es de opción múltiple estilo MMLU, el modelo aprende el formato y la distribución de respuestas. MMLU es de opción múltiple con 4 alternativas. Los modelos aprenden que la distribución de respuestas es aproximadamente uniforme entre A/B/C/D, lo que ayuda incluso cuando el modelo no sabe la respuesta.

**Saturación.** Cuando cada modelo frontera obtiene 85-90% en un benchmark, el benchmark deja de discriminar. El 10-15% restante de preguntas puede ser ambiguo, estar mal etiquetado o requerir conocimiento oscuro del dominio. Mejorar de 87% a 89% en MMLU puede significar que el modelo memorizó dos preguntas oscuras más, no que se volvió más inteligente.

### Perplejidad: una Comprobación Rápida de Salud

La perplejidad mide qué tan sorprendido queda un modelo ante una secuencia de tokens. Formalmente, es el promedio exponenciado de la log-verosimilitud negativa:

```math
\text{PPL} = \exp\left(-\frac{1}{N} \sum_i \log P(\text{token}_i \mid \text{contexto})\right)
```

Una perplejidad de 10 significa que el modelo es, en promedio, tan incierto como elegir uniformemente entre 10 opciones en cada posición de token. Menor es mejor. GPT-2 obtiene una perplejidad de ~30 en WikiText-103. GPT-3 obtiene ~20. Llama 3 8B obtiene ~7.

La perplejidad es útil para comparar modelos en el mismo conjunto de pruebas, pero tiene puntos ciegos. Un modelo puede tener baja perplejidad por ser bueno prediciendo patrones comunes mientras es terrible con patrones raros pero importantes. Tampoco dice nada sobre el seguimiento de instrucciones, el razonamiento o la precisión factual. Úsala como una comprobación de sanidad, no como un veredicto final.

### LLM-as-Judge

Usa un modelo fuerte para evaluar la salida de un modelo más débil. La idea es simple: pide a GPT-4o o Claude Sonnet que califique una respuesta en una escala de 1 a 5 según corrección, utilidad y seguridad. Esto cuesta alrededor de $0.01 por juicio con GPT-4o-mini y correlaciona sorprendentemente bien con los juicios humanos -- alrededor de 80% de concordancia en la mayoría de las tareas.

El prompt de puntuación importa más que el modelo. Un prompt vago ("Califica esta respuesta") produce puntajes ruidosos. Un prompt estructurado con una rúbrica ("Asigna 5 si la respuesta es factualmente correcta y cita una fuente, 4 si es correcta pero sin fuente, 3 si es parcialmente correcta...") produce puntajes consistentes y reproducibles.

Modos de falla: los modelos juez exhiben sesgo de posición (prefieren la primera respuesta en comparaciones por pares), sesgo de verbosidad (prefieren respuestas más largas) y autopreferencia (GPT-4 califica las salidas de GPT-4 más alto que las salidas equivalentes de Claude). Mitigaciones: aleatorizar el orden, normalizar por longitud y usar un juez distinto del modelo que se evalúa.

### Calificaciones ELO a partir de Comparaciones por Pares

El enfoque de Chatbot Arena. Se muestran dos respuestas al mismo prompt de modelos distintos. Un humano (o un juez LLM) elige la mejor. A partir de miles de estas comparaciones, se calcula una calificación ELO para cada modelo -- el mismo sistema usado en el ajedrez.

Ventajas del ELO: el ranking relativo es más confiable que la puntuación absoluta, maneja los empates de forma elegante y converge con menos comparaciones que puntuar cada salida de forma independiente. A principios de 2026, los rankings de Chatbot Arena muestran a GPT-4o, Claude 3.5 Sonnet y Gemini 1.5 Pro a menos de 20 puntos ELO entre sí en la cima.

```mermaid
graph LR
    subgraph ELO["Pipeline de calificación ELO"]
        direction TB
        P["Prompt"] --> MA["Salida del modelo A"]
        P --> MB["Salida del modelo B"]
        MA --> J["Juez\n(Humano o LLM)"]
        MB --> J
        J --> W["Gana A / Gana B / Empate"]
        W --> E["Actualización ELO\nK=32"]
    end

    style P fill:#1a1a2e,stroke:#0f3460,color:#fff
    style J fill:#1a1a2e,stroke:#e94560,color:#fff
    style E fill:#1a1a2e,stroke:#51cf66,color:#fff
```

### Frameworks de Evaluación

**lm-evaluation-harness** (EleutherAI): el framework de evals estándar de código abierto. Soporta más de 200 benchmarks. Ejecuta cualquier modelo de Hugging Face contra MMLU, HellaSwag, ARC, etc. con un solo comando. Usado por el Open LLM Leaderboard.

**RAGAS**: framework de evaluación específico para pipelines RAG. Mide la fidelidad (¿la respuesta coincide con el contexto recuperado?), la relevancia (¿el contexto recuperado es relevante para la pregunta?) y la corrección de la respuesta.

**promptfoo**: eval basado en configuración para ingeniería de prompts. Define casos de prueba en YAML, ejecuta contra múltiples modelos y obtén un reporte de aprobado/reprobado. Útil para pruebas de regresión de prompts -- asegurarse de que un cambio de prompt no rompa los casos de prueba existentes.

### Construcción de Evals Personalizados

El único eval que importa para producción. El proceso:

1. **Define la tarea.** ¿Qué debe hacer exactamente el modelo? Sé preciso. "Responder preguntas" es demasiado vago. "Dado un correo de queja de un cliente, extraer el nombre del producto, la categoría del problema y el sentimiento" es una tarea que puedes evaluar.

2. **Crea casos de prueba.** Mínimo 50 para un eval de prototipo, más de 200 para producción. Cada caso de prueba es un par (input, expected_output). Incluye casos borde: entradas vacías, entradas adversariales, entradas ambiguas, entradas en otros idiomas.

3. **Define la puntuación.** Exact match para salidas estructuradas. BLEU/ROUGE para similitud de texto. LLM-as-judge para calidad abierta. F1 para tareas de extracción. Combina múltiples métricas con pesos.

4. **Automatiza.** Cada eval se ejecuta con un solo comando. Sin pasos manuales. Almacena los resultados en un formato que permita compararlos a lo largo del tiempo.

5. **Haz seguimiento a lo largo del tiempo.** Un puntaje de eval no significa nada en aislamiento. Necesitas la línea de tendencia. ¿Mejoró el puntaje después del último cambio de prompt? ¿Regresó después de cambiar de modelo? Controla versiones de tu eval junto con tus prompts.

| Tipo de eval | Costo por juicio | Concordancia con humanos | Mejor para |
|-----------|------------------|----------------------|----------|
| Exact match | ~$0 | 100% (cuando aplica) | Salida estructurada, clasificación |
| BLEU/ROUGE | ~$0 | ~60% | Traducción, resumen |
| LLM-as-judge | ~$0.01 | ~80% | Generación abierta |
| Eval humano | $0.10-$2.00 | N/A (es la verdad de referencia) | Tareas ambiguas, de alto riesgo |

```figure
perplexity-loss
```

## Constrúyelo

### Paso 1: Un Framework de Eval Minimalista

Define las abstracciones centrales. Un caso de eval tiene una entrada, una salida esperada y un dict opcional de metadatos. Un scorer toma una predicción y una referencia y devuelve un puntaje entre 0 y 1.

```python
import json
from collections import Counter

class EvalCase:
    def __init__(self, input_text, expected, metadata=None):
        self.input_text = input_text
        self.expected = expected
        self.metadata = metadata or {}

class EvalSuite:
    def __init__(self, name, cases, scorers):
        self.name = name
        self.cases = cases
        self.scorers = scorers

    def run(self, model_fn):
        results = []
        for case in self.cases:
            prediction = model_fn(case.input_text)
            scores = {}
            for scorer_name, scorer_fn in self.scorers.items():
                scores[scorer_name] = scorer_fn(prediction, case.expected)
            results.append({
                "input": case.input_text,
                "expected": case.expected,
                "prediction": prediction,
                "scores": scores,
            })
        return results
```

### Paso 2: Funciones de Puntuación

Construye exact match, token F1 y un scorer LLM-as-judge simulado.

```python
def exact_match(prediction, expected):
    return 1.0 if prediction.strip().lower() == expected.strip().lower() else 0.0

def token_f1(prediction, expected):
    pred_tokens = set(prediction.lower().split())
    exp_tokens = set(expected.lower().split())
    if not pred_tokens or not exp_tokens:
        return 0.0
    common = pred_tokens & exp_tokens
    precision = len(common) / len(pred_tokens)
    recall = len(common) / len(exp_tokens)
    if precision + recall == 0:
        return 0.0
    return 2 * (precision * recall) / (precision + recall)

def llm_judge_simulated(prediction, expected):
    pred_words = set(prediction.lower().split())
    exp_words = set(expected.lower().split())
    if not exp_words:
        return 0.0
    overlap = len(pred_words & exp_words) / len(exp_words)
    length_penalty = min(1.0, len(prediction) / max(len(expected), 1))
    return round(overlap * 0.7 + length_penalty * 0.3, 3)
```

### Paso 3: Sistema de Calificación ELO

Implementa comparaciones por pares con actualizaciones ELO. Este es exactamente el sistema que Chatbot Arena usa para clasificar modelos.

```python
class ELOTracker:
    def __init__(self, k=32, initial_rating=1500):
        self.ratings = {}
        self.k = k
        self.initial_rating = initial_rating
        self.history = []

    def _ensure_player(self, name):
        if name not in self.ratings:
            self.ratings[name] = self.initial_rating

    def expected_score(self, rating_a, rating_b):
        return 1 / (1 + 10 ** ((rating_b - rating_a) / 400))

    def record_match(self, player_a, player_b, outcome):
        self._ensure_player(player_a)
        self._ensure_player(player_b)

        ea = self.expected_score(self.ratings[player_a], self.ratings[player_b])
        eb = 1 - ea

        if outcome == "a":
            sa, sb = 1.0, 0.0
        elif outcome == "b":
            sa, sb = 0.0, 1.0
        else:
            sa, sb = 0.5, 0.5

        self.ratings[player_a] += self.k * (sa - ea)
        self.ratings[player_b] += self.k * (sb - eb)

        self.history.append({
            "a": player_a, "b": player_b,
            "outcome": outcome,
            "rating_a": round(self.ratings[player_a], 1),
            "rating_b": round(self.ratings[player_b], 1),
        })

    def leaderboard(self):
        return sorted(self.ratings.items(), key=lambda x: -x[1])
```

### Paso 4: Cálculo de Perplejidad

Calcula la perplejidad usando probabilidades de tokens. En la práctica las obtendrías de los logits del modelo. Aquí simulamos con una distribución de probabilidad.

```python
import numpy as np

def perplexity(log_probs):
    if not log_probs:
        return float("inf")
    avg_neg_log_prob = -np.mean(log_probs)
    return float(np.exp(avg_neg_log_prob))

def token_log_probs_simulated(text, model_quality=0.8):
    np.random.seed(hash(text) % 2**31)
    tokens = text.split()
    log_probs = []
    for i, token in enumerate(tokens):
        base_prob = model_quality
        if len(token) > 8:
            base_prob *= 0.6
        if i == 0:
            base_prob *= 0.7
        prob = np.clip(base_prob + np.random.normal(0, 0.1), 0.01, 0.99)
        log_probs.append(float(np.log(prob)))
    return log_probs
```

### Paso 5: Agregar Resultados

Calcula estadísticas resumidas en una ejecución de eval: media, mediana, tasa de aprobación con un umbral y desgloses por métrica.

```python
def summarize_results(results, threshold=0.8):
    all_scores = {}
    for r in results:
        for metric, score in r["scores"].items():
            all_scores.setdefault(metric, []).append(score)

    summary = {}
    for metric, scores in all_scores.items():
        arr = np.array(scores)
        summary[metric] = {
            "mean": round(float(np.mean(arr)), 3),
            "median": round(float(np.median(arr)), 3),
            "std": round(float(np.std(arr)), 3),
            "min": round(float(np.min(arr)), 3),
            "max": round(float(np.max(arr)), 3),
            "pass_rate": round(float(np.mean(arr >= threshold)), 3),
            "n": len(scores),
        }
    return summary

def print_summary(summary, suite_name="Eval"):
    print(f"\n{'=' * 60}")
    print(f"  {suite_name} Summary")
    print(f"{'=' * 60}")
    for metric, stats in summary.items():
        print(f"\n  {metric}:")
        print(f"    Mean:      {stats['mean']:.3f}")
        print(f"    Median:    {stats['median']:.3f}")
        print(f"    Std:       {stats['std']:.3f}")
        print(f"    Range:     [{stats['min']:.3f}, {stats['max']:.3f}]")
        print(f"    Pass rate: {stats['pass_rate']:.1%} (threshold >= 0.8)")
        print(f"    N:         {stats['n']}")
```

### Paso 6: Ejecutar el Pipeline Completo

Conecta todo. Define una tarea, crea casos de prueba, simula dos modelos, ejecuta los evals, calcula el ELO a partir de comparaciones por pares e imprime el leaderboard.

```python
def demo_model_good(prompt):
    responses = {
        "What is the capital of France?": "Paris",
        "What is 2 + 2?": "4",
        "Who wrote Hamlet?": "William Shakespeare",
        "What language is PyTorch written in?": "Python and C++",
        "What is the boiling point of water?": "100 degrees Celsius",
    }
    return responses.get(prompt, "I don't know")

def demo_model_bad(prompt):
    responses = {
        "What is the capital of France?": "Paris is the capital city of France",
        "What is 2 + 2?": "The answer is four",
        "Who wrote Hamlet?": "Shakespeare",
        "What language is PyTorch written in?": "Python",
        "What is the boiling point of water?": "212 Fahrenheit",
    }
    return responses.get(prompt, "Unknown")

cases = [
    EvalCase("What is the capital of France?", "Paris"),
    EvalCase("What is 2 + 2?", "4"),
    EvalCase("Who wrote Hamlet?", "William Shakespeare"),
    EvalCase("What language is PyTorch written in?", "Python and C++"),
    EvalCase("What is the boiling point of water?", "100 degrees Celsius"),
]

suite = EvalSuite(
    name="General Knowledge",
    cases=cases,
    scorers={
        "exact_match": exact_match,
        "token_f1": token_f1,
        "llm_judge": llm_judge_simulated,
    },
)

results_good = suite.run(demo_model_good)
results_bad = suite.run(demo_model_bad)

print_summary(summarize_results(results_good), "Model A (concise)")
print_summary(summarize_results(results_bad), "Model B (verbose)")
```

El modelo "bueno" da respuestas exactas. El modelo "malo" da paráfrasis verbosas. El exact match castiga severamente al modelo verboso. Token F1 y LLM-as-judge son más indulgentes. Esto ilustra por qué la elección de la métrica importa: el mismo modelo parece excelente o pésimo según cómo lo puntúes.

### Paso 7: Torneo ELO

Ejecuta comparaciones por pares entre modelos a lo largo de múltiples rondas.

```python
elo = ELOTracker(k=32)

for case in cases:
    pred_a = demo_model_good(case.input_text)
    pred_b = demo_model_bad(case.input_text)

    score_a = token_f1(pred_a, case.expected)
    score_b = token_f1(pred_b, case.expected)

    if score_a > score_b:
        outcome = "a"
    elif score_b > score_a:
        outcome = "b"
    else:
        outcome = "tie"

    elo.record_match("model_a_concise", "model_b_verbose", outcome)

print("\nELO Leaderboard:")
for name, rating in elo.leaderboard():
    print(f"  {name}: {rating:.0f}")
```

### Paso 8: Comparación de Perplejidad

Compara la perplejidad entre "modelos" de distintos niveles de calidad.

```python
test_text = "The quick brown fox jumps over the lazy dog in the garden"

for quality, label in [(0.9, "Strong model"), (0.7, "Medium model"), (0.4, "Weak model")]:
    log_probs = token_log_probs_simulated(test_text, model_quality=quality)
    ppl = perplexity(log_probs)
    print(f"  {label} (quality={quality}): perplexity = {ppl:.2f}")
```

## Úsalo

### lm-evaluation-harness (EleutherAI)

La herramienta estándar para ejecutar benchmarks en cualquier modelo.

```python
# pip install lm-eval
# Command line:
# lm_eval --model hf --model_args pretrained=meta-llama/Llama-3.1-8B --tasks mmlu --batch_size 8

# Python API:
# import lm_eval
# results = lm_eval.simple_evaluate(
#     model="hf",
#     model_args="pretrained=meta-llama/Llama-3.1-8B",
#     tasks=["mmlu", "hellaswag", "arc_easy"],
#     batch_size=8,
# )
# print(results["results"])
```

### promptfoo

Eval basado en configuración para ingeniería de prompts. Define pruebas en YAML y ejecuta contra múltiples proveedores.

```yaml
# promptfoo.yaml
providers:
  - openai:gpt-4o-mini
  - anthropic:claude-3-haiku

prompts:
  - "Answer in one word: {{question}}"

tests:
  - vars:
      question: "What is the capital of France?"
    assert:
      - type: contains
        value: "Paris"
  - vars:
      question: "What is 2 + 2?"
    assert:
      - type: equals
        value: "4"
```

### RAGAS para evaluación de RAG

```python
# pip install ragas
# from ragas import evaluate
# from ragas.metrics import faithfulness, answer_relevancy, context_precision
#
# result = evaluate(
#     dataset,
#     metrics=[faithfulness, answer_relevancy, context_precision],
# )
# print(result)
```

RAGAS mide lo que los evals genéricos pasan por alto: si la respuesta del modelo está fundamentada en el contexto recuperado, no solo si la respuesta es "correcta" en abstracto.

## Publícalo

Esta lección produce `outputs/prompt-eval-designer.md` -- un prompt reutilizable que diseña suites de evals personalizados para cualquier tarea. Le das una descripción de tarea y genera casos de prueba, funciones de puntuación y una recomendación de umbral de aprobado/reprobado.

También produce `outputs/skill-llm-evaluation.md` -- un framework de decisión para elegir la estrategia de evaluación adecuada según tu tipo de tarea, presupuesto y requisitos de latencia.

## Ejercicios

1. Agrega un scorer de "consistencia" que pase la misma entrada por el modelo 5 veces y mida con qué frecuencia coinciden las salidas. Respuestas inconsistentes en entradas deterministas revelan prompts frágiles o configuraciones de temperatura altas.

2. Extiende el tracker de ELO para soportar múltiples funciones de juez (exact match, F1, LLM-as-judge) y ponderarlas. Compara cómo cambia el leaderboard cuando ponderas fuertemente el exact match frente a ponderar fuertemente el F1.

3. Construye una suite de evals para una tarea específica: clasificación de correos en 5 categorías. Crea 100 casos de prueba con ejemplos diversos, incluidos casos borde (correos que podrían pertenecer a varias categorías, correos vacíos, correos en otros idiomas). Mide cómo se desempeñan distintos "modelos" (basados en reglas, coincidencia de palabras clave, LLM simulado).

4. Implementa detección de contaminación: dado un conjunto de preguntas de eval y un corpus de entrenamiento, verifica qué porcentaje de las preguntas (o paráfrasis cercanas) aparece en los datos de entrenamiento. Así es como los investigadores auditan la validez de los benchmarks.

5. Construye una herramienta de "model diff". Dados los resultados de eval de dos versiones de un modelo, resalta qué casos de prueba específicos mejoraron, cuáles regresaron y cuáles se mantuvieron igual. Es el equivalente eval de un diff de código -- esencial para entender si un cambio ayudó o perjudicó.

## Términos Clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|----------------|----------------------|
| MMLU | "El benchmark" | Massive Multitask Language Understanding -- 15,908 preguntas de opción múltiple en 57 asignaturas, saturado por encima de 88% para 2025 |
| HumanEval | "Eval de código" | 164 problemas de completar funciones Python de OpenAI, evalúa solo generación aislada de funciones |
| SWE-bench | "Eval de programación real" | 2,294 issues de GitHub de 12 repositorios Python, mide la corrección de bugs de extremo a extremo, incluida la generación de pruebas |
| Perplejidad | "Qué tan confundido está el modelo" | $\exp(-\mathop{\mathrm{avg}}(\log P(\text{token}_i \text{ dado el contexto})))$ -- un valor más bajo significa que el modelo asigna mayor probabilidad a los tokens reales |
| Calificación ELO | "Ranking de ajedrez para modelos" | Una calificación relativa de habilidad calculada a partir de registros de victorias/derrotas por pares, usada por Chatbot Arena para clasificar más de 100 modelos |
| LLM-as-judge | "Usar IA para calificar a la IA" | Un modelo fuerte puntúa las salidas de un modelo más débil contra una rúbrica, ~80% de concordancia con jueces humanos a ~$0.01 por juicio |
| Contaminación de datos | "El modelo vio el examen" | Los datos de entrenamiento incluyen preguntas de benchmarks, inflando los puntajes sin mejorar la capacidad real |
| Suite de evals | "Un montón de pruebas" | Una colección versionada de tripletas (input, expected_output, scorer) que miden una capacidad específica |
| Tasa de aprobación | "Qué porcentaje acierta" | Fracción de casos de eval con puntaje por encima de un umbral -- más accionable que el puntaje medio porque mide confiabilidad |
| Chatbot Arena | "Sitio web de ranking de modelos" | Plataforma de LMSYS con más de 2 millones de votos de preferencia humana, que produce el leaderboard de LLMs más confiable mediante calificaciones ELO |

## Lecturas Adicionales

- [Hendrycks et al., 2021 -- "Measuring Massive Multitask Language Understanding"](https://arxiv.org/abs/2009.03300) -- el paper de MMLU, aún el benchmark de LLMs más citado pese a su saturación
- [Chen et al., 2021 -- "Evaluating Large Language Models Trained on Code"](https://arxiv.org/abs/2107.03374) -- el paper de HumanEval de OpenAI, estableció la metodología de evaluación de generación de código
- [Zheng et al., 2023 -- "Judging LLM-as-a-Judge"](https://arxiv.org/abs/2306.05685) -- análisis sistemático del uso de LLMs para evaluar LLMs, con hallazgos sobre sesgo de posición y sesgo de verbosidad
- [Arena (antes LMSYS Chatbot Arena)](https://arena.ai/leaderboard) -- plataforma de comparación de modelos de colaboración masiva con más de 2 millones de votos, el ranking de LLMs en el mundo real más confiable