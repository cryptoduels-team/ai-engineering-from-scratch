# Evaluación — FID, CLIP Score y preferencia humana

> Todo leaderboard de modelos generativos cita FID, CLIP score y una tasa de victorias de una arena de preferencia humana. Cada número tiene un modo de fallo que un investigador decidido puede manipular. Si no conoces los modos de fallo, no puedes distinguir una mejora real de una ejecución manipulada.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 8 · 01 (Taxonomía), Fase 2 · 04 (Métricas de evaluación)
**Tiempo:** ~45 minutos

## El problema

Un modelo generativo se juzga por la *calidad de las muestras* y la *adherencia al condicionamiento*. Ninguna de las dos tiene una medida en forma cerrada. Tu modelo tiene que generar 10.000 imágenes; algo tiene que asignarles números; y tienes que confiar en esos números entre familias de modelos, entre resoluciones, entre arquitecturas. Tres métricas sobrevivieron a la prueba de fuego de 2014-2026:

- **FID (Fréchet Inception Distance).** La distancia entre dos distribuciones — la real y la generada — en el espacio de características de una red Inception. Menor es mejor.
- **CLIP score.** Similitud de coseno entre el embedding CLIP-imagen de una imagen generada y el embedding CLIP-texto de un prompt. Mayor es mejor. Mide la adherencia al prompt.
- **Preferencia humana.** Enfrenta dos modelos de frente sobre el mismo prompt, haz que humanos (o un modelo de clase GPT-4) elijan el mejor y agrega las victorias en una puntuación Elo.

También verás: IS (inception score, en gran parte retirado), KID, CMMD, ImageReward, PickScore, HPSv2, MJHQ-30k. Cada uno corrige un fallo del anterior.

## El concepto

![FID, CLIP y preferencias: tres dimensiones que revelan fallos distintos](../assets/evaluation.svg)

### FID — calidad de las muestras

Heusel et al. (2017). Pasos:

1. Extrae las características de Inception-v3 (2048-D) para N imágenes reales y N generadas.
2. Ajusta una gaussiana a cada conjunto: calcula la media $\mu_r, \mu_g$ y la covarianza $\Sigma_r, \Sigma_g$.
3. $\text{FID} = \lVert \mu_r - \mu_g \rVert^2 + \mathop{\mathrm{Tr}}\left(\Sigma_r + \Sigma_g - 2 \cdot (\Sigma_r \cdot \Sigma_g)^{0.5}\right)$.

Interpretación: distancia de Fréchet entre dos gaussianas multivariantes en el espacio de características. Menor = distribuciones más similares.

Modos de fallo:
- **Sesgado con N pequeño.** El FID es un error cuadrático medio sobre la distribución de características — un N pequeño subestima la covarianza y produce un FID falsamente bajo. Usa siempre $N \ge 10{,}000$.
- **Dependiente de Inception.** Inception-v3 fue entrenado en ImageNet. Los dominios alejados de ImageNet (rostros, arte, imágenes de texto) producen un FID sin sentido. Usa un extractor de características específico del dominio.
- **Manipulación.** Sobreajustar al prior de Inception produce un FID bajo sin mejora en la calidad visual. Contrarresta esa manipulación con CMMD (más abajo).

### CLIP score — adherencia al prompt

Radford et al. (2021). Para una imagen generada + prompt:

```
clip_score = cos_sim( CLIP_image(x_gen), CLIP_text(prompt) )
```

Promedia sobre 30k imágenes generadas → un escalar comparable entre modelos.

Modos de fallo:
- **Los puntos ciegos del propio CLIP.** CLIP tiene un razonamiento composicional débil ("un cubo rojo sobre una esfera azul" suele fallar). Los modelos pueden quedar bien posicionados en CLIP score sin seguir de verdad prompts complejos.
- **Sesgo por prompts cortos.** Los prompts cortos tienen más coincidencias CLIP-imagen en el mundo real. Los prompts más largos obtienen, de forma mecánica, puntuaciones CLIP más bajas.
- **Manipulación vía prompt.** Incluir "high quality, 4k, masterpiece" en el prompt infla el CLIP score sin mejorar la vinculación imagen-texto.

CMMD (Jayasumana et al., 2024) corrige algunos de estos problemas: usa características CLIP en lugar de Inception y maximum mean discrepancy en lugar de Fréchet. Detecta mejor las diferencias sutiles de calidad.

### Preferencia humana — el ground truth

Elige un conjunto de prompts. Genera con el modelo A y el modelo B. Muestra las parejas a humanos (o a un juez LLM potente). Agrega las victorias en una puntuación Elo o Bradley-Terry. Benchmarks:

- **PartiPrompts (Google)**: 1.600 prompts diversos, 12 categorías.
- **HPSv2**: 107k anotaciones humanas, ampliamente usado como proxy automatizado.
- **ImageReward**: 137k pares de preferencia prompt-imagen, con licencia MIT.
- **PickScore**: entrenado con 2,6 M de preferencias de Pick-a-Pic.
- **Arenas de imágenes al estilo Chatbot Arena**: https://imagearena.ai/ y otras.

Modos de fallo:
- **Varianza del juez.** Los no expertos tienen preferencias distintas a las de los expertos. Usa ambos.
- **Distribución de prompts.** Los prompts escogidos a dedo favorecen a una familia. Documenta siempre.
- **Reward hacking del juez LLM.** El juez GPT-4 se deja engañar por salidas bonitas pero erróneas. Triangula con humanos.

## Uso en conjunto

Un informe de evaluación de producción debería incluir:

1. FID con 10-30k muestras frente a una distribución real held-out (calidad de las muestras).
2. CLIP score / CMMD sobre las mismas muestras frente a sus prompts (adherencia).
3. Tasa de victorias en una arena a ciegas contra el modelo anterior (preferencia general).
4. Análisis de modos de fallo: 50 salidas muestreadas al azar, marcadas por problemas conocidos (anatomía de las manos, renderizado de texto, conteo consistente de objetos).

Cualquier métrica aislada es una mentira. Tres métricas que se corroboran entre sí + una revisión cualitativa son una afirmación.

```figure
gx-fid-distributions
```

## Constrúyelo

`code/main.py` implementa FID, un análogo del CLIP score y la agregación Elo sobre "vectores de características" sintéticos (usamos vectores 4-D como sustitutos de las características de Inception). Verás:

- Cálculo del FID con un N pequeño y con un N grande — el sesgo.
- "CLIP score" como similitud de coseno entre conjuntos de características.
- La regla de actualización de Elo a partir de un flujo de preferencias sintético.

### Paso 1: FID en cuatro líneas

```python
def fid(real_features, gen_features):
    mu_r, cov_r = mean_and_cov(real_features)
    mu_g, cov_g = mean_and_cov(gen_features)
    mean_diff = sum((a - b) ** 2 for a, b in zip(mu_r, mu_g))
    trace_term = trace(cov_r) + trace(cov_g) - 2 * sqrt_cov_product(cov_r, cov_g)
    return mean_diff + trace_term
```

### Paso 2: Similitud de coseno estilo CLIP

```python
def clip_like(image_feat, text_feat):
    dot = sum(a * b for a, b in zip(image_feat, text_feat))
    norm = math.sqrt(dot_self(image_feat) * dot_self(text_feat))
    return dot / max(norm, 1e-8)
```

### Paso 3: Agregación Elo

```python
def elo_update(r_a, r_b, winner, k=32):
    expected_a = 1 / (1 + 10 ** ((r_b - r_a) / 400))
    actual_a = 1.0 if winner == "a" else 0.0
    r_a_new = r_a + k * (actual_a - expected_a)
    r_b_new = r_b - k * (actual_a - expected_a)
    return r_a_new, r_b_new
```

## Errores comunes

- **FID con N=1000.** La heurística no es confiable por debajo de N=10k. Los papers que reportan FID con N bajo están jugando con la métrica.
- **Comparar FID entre resoluciones.** El redimensionado a 299×299 de Inception cambia la distribución de características. Compara únicamente a resolución emparejada.
- **Reportar una sola semilla.** Ejecuta un mínimo de 3 semillas. Reporta la desviación estándar.
- **Inflado del CLIP score mediante prompts negativos.** Algunos pipelines elevan el CLIP sobreajustando el prompt. Revisa si hay saturación visual.
- **Sesgo de Elo por superposición de prompts.** Si ambos modelos vieron un prompt del benchmark durante el entrenamiento, el Elo no significa nada. Usa conjuntos de prompts held-out.
- **Sesgo del crowdsourcing pagado en la evaluación humana.** Los anotadores de Prolific y MTurk tienden a ser más jóvenes y afines a la tecnología. Combínalos con expertos en arte/diseño reclutados.

## Úsalo

Protocolo de evaluación de producción en 2026:

| Pilar | Mínimo | Recomendado |
|--------|---------|-------------|
| Calidad de muestras | FID en 10k vs real held-out | + CMMD en 5k + FID en un subconjunto por categoría |
| Adherencia al prompt | CLIP score en 30k | + HPSv2 + ImageReward + preguntas y respuestas estilo VQA |
| Preferencia | 200 pares a ciegas vs baseline | + 2000 pares con evaluación humana + juez LLM + Chatbot Arena |
| Análisis de fallos | 50 marcados a mano | 500 marcados a mano + clasificador de seguridad automatizado |

Los cuatro pilares en un mismo informe = afirmación. Uno solo = marketing.

## Ponlo en producción

Guarda `outputs/skill-eval-report.md`. La skill toma un nuevo checkpoint de modelo + un baseline y produce un plan de evaluación completo: tamaños de muestra, métricas, sondas de modos de fallo y criterios de aprobación.

## Ejercicios

1. **Fácil.** Ejecuta `code/main.py`. Compara el FID con N=100 vs N=1000 sobre las mismas distribuciones sintéticas. Reporta la magnitud del sesgo.
2. **Medio.** Implementa CMMD a partir de características sintéticas estilo CLIP (hazte a la fórmula en Jayasumana et al., 2024). Compara su sensibilidad ante diferencias de calidad frente al FID.
3. **Difícil.** Replica el montaje de HPSv2: toma 1000 pares imagen-prompt de un subconjunto de Pick-a-Pic, haz un ajuste fino de un pequeño scorer basado en CLIP sobre las preferencias y mide su concordancia con un conjunto held-out.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|-----------------------|
| FID | "Fréchet Inception Distance" | Distancia de Fréchet entre ajustes gaussianos de las características Inception de datos reales vs generados. |
| CLIP score | "Similitud texto-imagen" | Similitud de coseno entre los embeddings de imagen y de texto de CLIP. |
| CMMD | "El reemplazo del FID" | MMD sobre características CLIP; menos sesgado, sin supuesto gaussiano. |
| IS | "Inception score" | Exp KL(p(y|x) || p(y)); correlaciona mal en modelos modernos, retirado. |
| HPSv2 / ImageReward / PickScore | "Proxies de preferencia aprendidos" | Modelos pequeños entrenados con preferencias humanas; usados como jueces automáticos. |
| Elo | "Rating de ajedrez" | Agregación Bradley-Terry de victorias por parejas. |
| PartiPrompts | "El conjunto de prompts de referencia" | 1.600 prompts curados por Google en 12 categorías. |
| FD-DINO | "El reemplazo autosupervisado" | FD con características de DINOv2; mejor en dominios fuera de ImageNet. |

## Nota de producción: la evaluación también es una carga de inferencia

Ejecutar el FID sobre 10k muestras implica generar 10k imágenes. Para un SDXL base de 50 pasos a 1024² en una única L4, eso son ~11 horas de inferencia con una sola petición a la vez. Los budgets de evaluación son reales, y el planteamiento es exactamente el escenario de inferencia offline (maximizar el rendimiento, ignorar el TTFT):

- **Lotes grandes, olvídate de la latencia.** La evaluación offline = batching estático al mayor tamaño que quepa en memoria. `pipe(...).images` con `num_images_per_prompt=8` en una H100 de 80 GB corre 4-6× más rápido en tiempo de reloj (wall-clock) que una sola petición a la vez.
- **Cachea las características reales.** La extracción de características con Inception (FID) o CLIP (CLIP score, CMMD) sobre el conjunto real de referencia se ejecuta *una vez* y se guarda como `.npz`. No la recomputes en cada evaluación.

Para las puertas de CI / de regresión: ejecuta FID + CLIP score sobre un subconjunto de 500 muestras en cada PR (~30 min); ejecuta el FID completo de 10k + HPSv2 + Elo cada noche.

## Lecturas adicionales

- [Heusel et al. (2017). GANs Trained by a Two Time-Scale Update Rule Converge to a Local Nash Equilibrium (FID)](https://arxiv.org/abs/1706.08500) — el paper de FID.
- [Jayasumana et al. (2024). Rethinking FID: Towards a Better Evaluation Metric for Image Generation (CMMD)](https://arxiv.org/abs/2401.09603) — CMMD.
- [Radford et al. (2021). Learning Transferable Visual Models from Natural Language Supervision (CLIP)](https://arxiv.org/abs/2103.00020) — CLIP.
- [Wu et al. (2023). HPSv2: A Comprehensive Human Preference Score](https://arxiv.org/abs/2306.09341) — HPSv2.
- [Xu et al. (2023). ImageReward: Learning and Evaluating Human Preferences for Text-to-Image Generation](https://arxiv.org/abs/2304.05977) — ImageReward.
- [Yu et al. (2023). Scaling Autoregressive Models for Content-Rich Text-to-Image Generation (Parti + PartiPrompts)](https://arxiv.org/abs/2206.10789) — PartiPrompts.
- [Stein et al. (2023). Exposing flaws of generative model evaluation metrics](https://arxiv.org/abs/2306.04675) — encuesta de modos de fallo.