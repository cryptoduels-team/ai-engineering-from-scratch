# Modelado de recompensas y RLHF

> Los humanos no pueden escribir una función de recompensa para «buena respuesta de asistente», pero sí pueden comparar dos respuestas y elegir la mejor. Ajusta un modelo de recompensa a esas comparaciones y luego entrena con RL el modelo de lenguaje contra él. Christiano 2017. InstructGPT 2022. La receta que convirtió GPT-3 en ChatGPT. En 2026 DPO la reemplaza en la mayoría de los casos — pero el modelo mental se mantiene.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 5 · 05 (Sentimiento), Fase 9 · 08 (PPO)
**Tiempo:** ~45 minutos

## El problema

Entrenaste un modelo de lenguaje con el objetivo de predicción del siguiente token. Escribe inglés gramatical. También miente, divaga y se niega a negarse. No puedes arreglar esto con más preentrenamiento — el texto web es el problema, no la cura.

Quieres una *recompensa escalar* que diga «la respuesta A es mejor que la respuesta B para la instrucción X». Escribir esa función de recompensa a mano es imposible. «La utilidad» no es una expresión de forma cerrada sobre tokens. Pero los humanos pueden comparar dos salidas y marcar una preferencia. Eso es barato de recopilar a escala.

RLHF (Christiano et al. 2017; Ouyang et al. 2022) convierte las preferencias en un modelo de recompensa, y luego optimiza el LM vía PPO contra esa recompensa. En tres pasos: SFT → RM → PPO. Es la receta con la que salieron ChatGPT, Claude, Gemini y todos los demás LLM alineados en 2023–2025.

En 2026 el paso de PPO está reemplazado en su mayoría por DPO (Fase 10 · 08), porque es más barato y casi tan bueno para el ajuste de alineamiento. Pero la pieza del *modelo de recompensa* sigue sustentando cada muestreador Best-of-N, cada pipeline de RL a partir de recompensas verificables y cada modelo de razonamiento que usa un modelo de recompensa de proceso. Si entiendes RLHF, entiendes todo el stack de alineamiento.

## El concepto

![Tres etapas de RLHF: ajuste supervisado, entrenamiento del modelo de recompensa con pares y PPO con penalización KL](../assets/rlhf.svg)

**Etapa 1: Ajuste fino supervisado (SFT).** Parte de un modelo base preentrenado. Haz ajuste fino sobre demostraciones escritas por humanos del comportamiento objetivo (respuestas que siguen instrucciones, contestaciones útiles, etc.). Resultado: un modelo $\pi_{\text{SFT}}$ que está *sesgado hacia un buen comportamiento* pero que aún tiene un espacio de acciones no acotado.

**Etapa 2: Entrenamiento del modelo de recompensa.**

- Recopila pares de respuestas $(y_+, y_-)$ para prompts $x$, etiquetados por humanos como «y_+ se prefiere sobre y_-».
- Entrena un modelo de recompensa $R_\phi(x, y)$ para que asigne puntuaciones más altas a $y_+$.
- Pérdida: la **logística por pares de Bradley-Terry**:

  $L(\phi) = -\mathbb{E}[ \log \sigma(R_\phi(x, y_+) - R_\phi(x, y_-)) ]$

  $\sigma$ es la sigmoide. La diferencia de recompensas implica el log-odds de la preferencia. BT es el estándar desde 1952 (Bradley-Terry) y es la opción dominante en el RLHF moderno.

- $R_\phi$ normalmente se inicializa a partir del modelo SFT con una cabeza escalar encima. Mismo backbone de transformer; una única capa lineal produce la recompensa.

**Etapa 3: PPO contra el RM con penalización KL.**

- Inicializa la política entrenable $\pi_\theta$ a partir de $\pi_{\text{SFT}}$. Mantén una *referencia* congelada $\pi_{\text{ref}} = \pi_{\text{SFT}}$.
- Recompensa al final de una respuesta $y$:

  $r_{\text{total}}(x, y) = R_\phi(x, y) - \beta \cdot \mathrm{KL}(\pi_\theta(\cdot \mid x) \Vert \pi_{\text{ref}}(\cdot \mid x))$

  La penalización KL evita que $\pi_\theta$ se desvíe arbitrariamente de $\pi_{\text{SFT}}$ — es un *regularizador*, no una región de confianza dura. $\beta$ típicamente 0.01-0.05.
- Ejecuta PPO (Lección 08) con esta recompensa. Las ventajas se calculan sobre la trayectoria a nivel de token, pero el RM solo puntúa la respuesta completa.

**¿Por qué la KL?** Sin ella, PPO encontrará encantado estrategias de reward hacking — el RM solo se entrenó con completions in-distribution. Una respuesta fuera de distribución podría puntuar más alto que cualquier respuesta escrita por humanos. La KL mantiene $\pi_\theta$ cerca de la variedad donde se entrenó el RM. Es el ajuste más importante de todo el RLHF.

**Estado en 2026:**

- **DPO** (Rafailov 2023): álgebra en forma cerrada que colapsa las Etapas 2+3 en una única pérdida supervisada sobre datos de preferencia. Sin RM, sin PPO. La misma calidad en benchmarks de alineamiento por una fracción del cómputo. Se cubre en la Fase 10 · 08.
- **GRPO** (DeepSeek 2024–2025): PPO con una línea base relativa al grupo en lugar de un crítico, y recompensa de un *verificador* (el código se ejecuta / la respuesta de matemáticas coincide) en lugar de un RM entrenado por humanos. Dominante para modelos de razonamiento. Se cubre en la Fase 9 · 12.
- **Modelos de recompensa de proceso (PRMs):** puntúan soluciones parciales (cada paso de razonamiento); se usan tanto en variantes de RLHF como de GRPO para razonamiento.
- **Constitutional AI / RLAIF:** usan un LLM alineado para generar preferencias en lugar de humanos. Escala el presupuesto de preferencias.

```figure
reward-model
```

## Constrúyelo

Esta lección usa pequeños «prompts» y «respuestas» sintéticos representados como cadenas. El RM es un puntuador lineal sobre una representación de bolsa de tokens. Ningún LLM real — importa la *forma* del pipeline, no la escala. Ver `code/main.py`.

### Paso 1: datos de preferencia sintéticos

```python
PROMPTS = ["help me", "answer me", "explain this"]
GOOD_WORDS = {"clear", "specific", "kind", "thorough"}
BAD_WORDS = {"vague", "rude", "wrong", "short"}

def make_pair(rng):
    x = rng.choice(PROMPTS)
    y_good = rng.choice(list(GOOD_WORDS)) + " " + rng.choice(list(GOOD_WORDS))
    y_bad = rng.choice(list(BAD_WORDS)) + " " + rng.choice(list(BAD_WORDS))
    return (x, y_good, y_bad)
```

En RLHF real esto lo reemplazan etiquetadores humanos. La forma — `(prompt, preferred_response, rejected_response)` — es idéntica.

### Paso 2: modelo de recompensa Bradley-Terry

Puntuación lineal: `R(x, y) = w · bag(y)`. Entrena para minimizar la log-loss por pares de BT:

```python
def rm_train_step(w, x, y_pos, y_neg, lr):
    r_pos = dot(w, bag(y_pos))
    r_neg = dot(w, bag(y_neg))
    p = sigmoid(r_pos - r_neg)
    for tok, cnt in bag(y_pos).items():
        w[tok] += lr * (1 - p) * cnt
    for tok, cnt in bag(y_neg).items():
        w[tok] -= lr * (1 - p) * cnt
```

Después de unos pocos cientos de actualizaciones, `w` asigna pesos positivos a los tokens de palabras buenas y negativos a los de palabras malas.

### Paso 3: política tipo PPO sobre el RM

Nuestra política de juguete produce un único token a partir de un vocabulario. Puntuamos el token con el RM, calculamos $\log \pi_\theta(\text{token} \mid \text{prompt})$, añadimos una penalización KL respecto a la referencia y aplicamos el sustituto recortado de PPO.

```python
def rlhf_step(theta, ref, w, prompt, rng, eps=0.2, beta=0.1, lr=0.05):
    logits_theta = policy_logits(theta, prompt)
    probs = softmax(logits_theta)
    token = sample(probs, rng)
    logits_ref = policy_logits(ref, prompt)
    probs_ref = softmax(logits_ref)
    reward = dot(w, bag([token])) - beta * kl(probs, probs_ref)
    # actualiza theta como en PPO usando la recompensa como retorno
    ...
```

### Paso 4: monitorizar la KL

Registra la media de $\mathrm{KL}(\pi_\theta \Vert \pi_{\text{ref}})$ en cada actualización. Si se cuela por encima de `~5-10` (KL por respuesta en nats, sumada sobre los tokens, la unidad que registra TRL), la política se ha alejado demasiado de $\pi_{\text{SFT}}$: o $\beta$ es demasiado bajo (auméntalo para retraer la política) o está empezando el reward hacking. Este es el diagnóstico principal en RLHF real.

### Paso 5: la receta de producción con TRL

Una vez entiendes el pipeline de juguete, este es el mismo bucle tal como lo escribiría un usuario real de la biblioteca. El [TRL](https://huggingface.co/docs/trl) de Hugging Face es la implementación de referencia — `RewardTrainer` para la Etapa 2 y `PPOTrainer` (con una KL respecto a la referencia incorporada) para la Etapa 3.

```python
# Etapa 2: modelo de recompensa a partir de preferencias por pares
from trl import RewardTrainer, RewardConfig
from transformers import AutoModelForSequenceClassification, AutoTokenizer

tok = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B-Instruct")
rm = AutoModelForSequenceClassification.from_pretrained(
    "meta-llama/Llama-3.1-8B-Instruct", num_labels=1
)

# dataset rows: {"prompt", "chosen", "rejected"} — Bradley-Terry format
trainer = RewardTrainer(
    model=rm,
    tokenizer=tok,
    train_dataset=preference_data,
    args=RewardConfig(output_dir="./rm", num_train_epochs=1, learning_rate=1e-5),
)
trainer.train()
```

```python
# Etapa 3: PPO con el modelo de recompensa y penalización KL respecto a la referencia de SFT
from trl import PPOTrainer, PPOConfig, AutoModelForCausalLMWithValueHead

policy = AutoModelForCausalLMWithValueHead.from_pretrained("./sft-checkpoint")
ref    = AutoModelForCausalLMWithValueHead.from_pretrained("./sft-checkpoint")  # frozen

ppo = PPOTrainer(
    config=PPOConfig(learning_rate=1.41e-5, batch_size=64, init_kl_coef=0.05,
                     target_kl=6.0, adap_kl_ctrl=True),
    model=policy, ref_model=ref, tokenizer=tok,
)

for batch in dataloader:
    responses = ppo.generate(batch["query_ids"], max_new_tokens=128)
    rewards   = rm(torch.cat([batch["query_ids"], responses], dim=-1)).logits[:, 0]
    stats     = ppo.step(batch["query_ids"], responses, rewards)
    # stats incluye mean_kl, clip_frac y value_loss, los tres indicadores de diagnóstico de PPO
```

Tres cosas que la biblioteca hace por ti. `adap_kl_ctrl=True` implementa el esquema de β adaptativa: si la KL observada excede `target_kl`, β se duplica; si está por debajo de la mitad, β se reduce a la mitad. El modelo de referencia queda congelado por convención — no debes compartir parámetros por accidente con `policy`. Y la cabeza de valor vive en el mismo backbone que la política (`AutoModelForCausalLMWithValueHead` acopla una cabeza MLP escalar), por eso TRL reporta `policy/kl` y `value/loss` por separado.

## Errores comunes

- **Sobreoptimización / reward hacking.** El RM es imperfecto; $\pi_\theta$ encuentra completions adversarias que puntúan alto pero son malas. Síntomas: la recompensa sube indefinidamente mientras la puntuación de la evaluación humana se estanca o cae. Solución: parar antes, subir $\beta$, ampliar los datos de entrenamiento del RM.
- **Length hacking.** Los RM entrenados sobre respuestas útiles suelen premiar implícitamente la longitud. La política aprende a rellenar las respuestas. Remedio: recompensa normalizada por longitud, o RLAIF con un RM que tenga en cuenta la longitud.
- **RM demasiado pequeño.** El RM necesita ser al menos tan grande como la política. Un RM diminuto no puede puntuar fielmente las salidas de la política.
- **Calibración de la KL.** β demasiado bajo → deriva y reward hacking. β demasiado alto → la política apenas cambia. El truco estándar es una β *adaptativa* que apunta a una KL fija por paso.
- **Ruido en los datos de preferencia.** ~30% de las etiquetas humanas son ruidosas o ambiguas. Calibra entrenando el RM con datos filtrados por acuerdo o usa una temperatura sobre BT.
- **Problemas off-policy.** Los datos de PPO quedan ligeramente off-policy tras la primera época. Monitoriza la fracción de recorte como en la Lección 08.

## Cuándo usarlo

RLHF en 2026 se organiza en capas:

| Capa | Objetivo | Método |
|-------|--------|--------|
| Seguimiento de instrucciones, utilidad, inofensividad | Alineamiento | DPO (Fase 10 · 08) preferido sobre RLHF-PPO. |
| Corrección del razonamiento (matemáticas, código) | Capacidades | GRPO con recompensa de verificador (Fase 9 · 12). |
| Tareas multipaso de horizonte largo | Agéntico | PPO / GRPO con modelos de recompensa de proceso sobre los pasos. |
| Seguridad / conducta de rechazo | Seguridad | RLHF-PPO con un RM de seguridad aparte, o Constitutional AI. |
| Best-of-N en inferencia | Alineamiento rápido | Usa el RM en tiempo de decodificación; no hace falta entrenar política. |
| Destilación de recompensa | Cómputo de inferencia | Entrena una pequeña «cabeza de recompensa» sobre un LM congelado. |

RLHF fue *el* método en 2022–2024. En 2026, los pipelines de alineamiento en producción usan primero DPO y dejan PPO solo para los pasos intensivos en RM o críticos de seguridad.

## Puesta en producción

Guarda como `outputs/skill-rlhf-architect.md`:

```markdown
---
name: rlhf-architect
description: Diseña una canalización de alineación RLHF / DPO / GRPO para un modelo de lenguaje, incluidos RM, KL y estrategia de datos.
version: 1.0.0
phase: 9
lesson: 9
tags: [rl, rlhf, alignment, llm]
---

Dados un LM base, un comportamiento objetivo (alineación / razonamiento / rechazo / agente) y un presupuesto de preferencias o de verificador, produce:

1. Etapa. ¿SFT? ¿RM? ¿DPO? ¿GRPO? Con justificación.
2. Fuente de preferencias o del verificador. Humanos, retroalimentación de IA, basada en reglas, superación de pruebas unitarias o destilación de recompensas.
3. Estrategia de KL. β fija, β adaptativa o DPO (KL implícita).
4. Diagnósticos. KL media, estabilidad de la recompensa, salvaguarda contra la sobreoptimización (evaluación humana reservada).
5. Puerta de seguridad. Conjunto de red team, tasa de rechazo, RM de seguridad separado del RM de utilidad.

Rechaza entregar RLHF-PPO sin un monitor de KL. Rechaza usar un RM más pequeño que la política objetivo. Rechaza recompensas basadas solo en la longitud. Señala cualquier canalización que no reserve un conjunto de evaluación humana a ciegas como carente de protección contra la sobreoptimización.
```

## Ejercicios

1. **Fácil.** Entrena el modelo de recompensa Bradley-Terry de `code/main.py` sobre 500 pares de preferencia sintéticos. Mide la precisión por pares en 100 pares reservados (held-out). Debería superar el 90%.
2. **Medio.** Ejecuta el bucle PPO-RLHF de juguete con $\beta \in \lbrace 0.0, 0.1, 1.0 \rbrace$. Para cada uno, grafica la puntuación del RM frente a la KL respecto a la referencia a lo largo de las actualizaciones. ¿Cuáles hacen reward hacking?
3. **Difícil.** Implementa DPO (la pérdida de verosimilitud de preferencia en forma cerrada) sobre los mismos datos de preferencia y compáralo con el pipeline RLHF-PPO en cómputo utilizado y en la puntuación final del RM alcanzada.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|-----------------------|
| RLHF | «RL de alineamiento» | Pipeline de tres etapas: SFT + RM + PPO (Christiano 2017, Ouyang 2022). |
| Modelo de recompensa (RM) | «La red que puntúa» | Función escalar aprendida que se ajusta a preferencias por pares vía Bradley-Terry. |
| Bradley-Terry | «Pérdida logística por pares» | $P(y_+ \succ y_-) = \sigma(R(y_+) - R(y_-))$; el objetivo estándar del RM. |
| Penalización KL | «Quédate cerca de la referencia» | $\beta \cdot \mathrm{KL}(\pi_\theta \Vert \pi_{\text{ref}})$ en la recompensa; el regularizador contra el reward hacking. |
| Reward hacking | «Ley de Goodhart» | La política explota los fallos del RM; síntomas: la recompensa sube, la evaluación humana se estanca. |
| RLAIF | «Preferencias etiquetadas por IA» | RLHF donde las etiquetas provienen de otro LM en lugar de humanos. |
| PRM | «Process Reward Model» | Puntúa pasos parciales de razonamiento; se usa en pipelines de razonamiento. |
| Constitutional AI | «El método de Anthropic» | Preferencias generadas por IA guiadas por reglas explícitas. |

## Lecturas recomendadas

- [Christiano et al. (2017). Deep Reinforcement Learning from Human Preferences](https://arxiv.org/abs/1706.03741) — el artículo que inició el RLHF.
- [Ouyang et al. (2022). InstructGPT — Training language models to follow instructions with human feedback](https://arxiv.org/abs/2203.02155) — la receta detrás de ChatGPT.
- [Stiennon et al. (2020). Learning to summarize with human feedback](https://arxiv.org/abs/2009.01325) — RLHF temprano aplicado al resumen.
- [Rafailov et al. (2023). Direct Preference Optimization](https://arxiv.org/abs/2305.18290) — DPO; el estándar post-RLHF en 2026.
- [Bai et al. (2022). Constitutional AI: Harmlessness from AI Feedback](https://arxiv.org/abs/2212.08073) — RLAIF y el bucle de autocrítica.
- [Anthropic RLHF paper (Bai et al. 2022). Training a Helpful and Harmless Assistant](https://arxiv.org/abs/2204.05862) — el artículo de HH.
- [Biblioteca TRL de Hugging Face](https://huggingface.co/docs/trl) — `RewardTrainer` y `PPOTrainer` de producción. Lee el código fuente del trainer para los detalles de la KL adaptativa y de la cabeza de valor.
- [Hugging Face — Illustrating Reinforcement Learning from Human Feedback](https://huggingface.co/blog/rlhf) de Lambert, Castricato, von Werra, Havrilla — la guía canónica del pipeline de tres etapas, con diagramas.
- [von Werra et al. (2020). TRL: Transformer Reinforcement Learning](https://github.com/huggingface/trl) — la biblioteca; `examples/` tiene scripts de RLHF de extremo a extremo para Llama, Mistral y Qwen.
- [Sutton & Barto (2018). Ch. 17.4 — Designing Reward Signals](http://incompleteideas.net/book/RLbook2020.pdf) — la visión de la hipótesis de la recompensa; prerrequisito esencial para pensar en el reward hacking.