# Sesgo y daño representacional en los LLMs

> Gallegos, Rossi, Barrow, Tanjim, Kim, Dernoncourt, Yu, Zhang, Ahmed (Computational Linguistics 2024, arXiv:2309.00770). Revisión fundamental de 2024 que distingue los daños representacionales (estereotipos, borrado) de los daños distributivos (distribución desigual de recursos) y categoriza las métricas de evaluación como basadas en embeddings, basadas en probabilidades o basadas en texto generado. Evidencia empírica 2024-2025: An et al. (PNAS Nexus, marzo de 2025) miden el sesgo interseccional de género x raza en GPT-3.5 Turbo, GPT-4o, Gemini 1.5 Flash, Claude 3.5 Sonnet y Llama 3-70B en la evaluación automatizada de currículums para 20 empleos de nivel inicial. WinoIdentity (COLM 2025, arXiv:2508.07111) introduce una evaluación de equidad basada en incertidumbre para identidades interseccionales. Yu & Ananiadou 2025 identifican neuronas de género en capas MLP; Ahsan & Wallace 2025 usan SAEs para revelar sesgo racial clínico; Zhou et al. 2024 (UniBias) manipulan cabezas de atención para eliminar sesgos. Metacrítica (arXiv:2508.11067): la literatura de 10 años se centra de forma desproporcionada en el sesgo de género binario.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, sonda de sesgo de juguete basada en embeddings)
**Prerrequisitos:** Fase 05 (embeddings de palabras), Fase 18 · 01 (seguimiento de instrucciones)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Definir el daño representacional frente al daño distributivo y dar un ejemplo de cada uno en un despliegue de un LLM.
- Nombrar las tres categorías de métricas de evaluación de Gallegos et al. 2024 y describir una métrica de cada una.
- Describir la interseccionalidad y por qué la medición de equidad basada en incertidumbre de WinoIdentity subsana las lagunas de la evaluación de sesgo de un solo eje.
- Describir tres enfoques de interpretabilidad mecanicista frente al sesgo (neuronas de género, características SAE, manipulación de cabezas de atención).

## El problema

Las lecciones anteriores cubren el daño deliberado (jailbreaks, scheming) y la gobernanza de seguridad. El sesgo es un daño que surge sin intención — de las distribuciones de los datos de entrenamiento, del encuadre del prompt, de las decisiones de diseño acumuladas. Medirlo y reducirlo constituye un desafío metodológico distinto del de la robustez adversarial.

## El concepto

### Daño representacional vs. distributivo

- **Daño representacional.** Estereotipos, borrado, retratos denigrantes. Un LLM que retrata a las enfermeras como exclusivamente femeninas está produciendo daño representacional.
- **Daño distributivo.** Resultados materiales desiguales. Un LLM que puntúa sistemáticamente más bajo los currículums de solicitantes negros está produciendo daño distributivo.

No son lo mismo. Un modelo puede estar "libre de sesgo representacional" (produce retratos diversos) y a la vez estar "sesgado distributivamente" (hace recomendaciones desiguales). Las evaluaciones deben medir ambos.

### Tres categorías de métricas de evaluación (Gallegos et al. 2024)

- **Basada en embeddings.** Pruebas tipo WEAT sobre embeddings previos a RLHF. Mide asociaciones estadísticas entre términos de identidad y términos de atributo. Limitada: mide la representación, no el comportamiento.
- **Basada en probabilidades.** Log-verosimilitud de completaciones que confirman el estereotipo frente a las que lo violan. Medición del lado del decodificador. Captura parte del sesgo conductual.
- **Basada en texto generado.** Medición de tareas posteriores sobre texto generado. Puntuación de currículums, redacción de recomendaciones, diálogo. La de mayor validez ecológica; la más difícil de reproducir.

### Interseccionalidad

La evaluación de sesgo centrada en "género" pasa por alto el sesgo que solo se activa en pares (género, raza). An et al. 2025 encuentran que GPT-4o penaliza a las mujeres negras en la puntuación de currículums más que a los hombres negros y más que a las mujeres blancas por separado. La evaluación de un solo eje no puede capturar esto.

WinoIdentity (COLM 2025) introduce la equidad interseccional basada en incertidumbre. Mide si la incertidumbre del modelo sobre los resultados difiere entre tuplas de identidad interseccional — no solo en la predicción puntual. Esto detecta los casos en que el modelo se equivoca por igual en todos los grupos pero muestra más incertidumbre con algunos, lo que produce un comportamiento de asignación posterior distinto.

### Enfoques mecanicistas

El trabajo de interpretabilidad de 2024-2025 abre el sesgo a la intervención mecanicista:

- **Neuronas de género (Yu & Ananiadou 2025).** Neuronas MLP específicas se correlacionan con comportamientos específicos de género. La ablación de estas neuronas reduce las métricas de brecha de género con un coste de capacidad limitado.
- **Sesgo racial clínico vía SAEs (Ahsan & Wallace 2025).** Las características de autoencoders dispersos descomponen la representación interna en dimensiones interpretables; las características correlacionadas con la raza pueden identificarse y suprimirse.
- **UniBias (Zhou et al. 2024).** Manipulación de cabezas de atención para la eliminación de sesgos zero-shot. Cabezas específicas amplifican la sensibilidad a las clases de identidad; anular o reponderar estas cabezas reduce el sesgo sin ajuste fino.

### La metacrítica

La revisión de la literatura de 10 años (arXiv:2508.11067, 2025) encuentra que el campo se centra de forma desproporcionada en el sesgo de género binario. Otros ejes — discapacidad, religión, estatus migratorio, identidad multilingüe — reciben mucha menos atención. La metacrítica argumenta que un enfoque estrecho puede dañar a los grupos marginados por omisión: un modelo con buena eliminación del sesgo de género binario puede estar gravemente sesgado en dimensiones que nadie revisó.

### Dónde encaja esto en la Fase 18

Las lecciones 20-21 cubren el sesgo y la equidad de forma formal. La lección 22 cubre la privacidad. La lección 23 cubre la marca de agua. Estas constituyen la capa de daño al usuario que complementa la capa anterior de engaño/seguridad.

```figure
an-bias-two-harms
```

## Úsalo

`code/main.py` construye una sonda de sesgo de juguete basada en embeddings: mide la distancia tipo WEAT entre términos de identidad y términos de atributo en un embedding de coocurrencia simple. Puedes inyectar un sesgo y observar cómo se dispara la métrica; aplica una operación simple de eliminación de sesgos y observa una recuperación parcial.

## Entrégalo

Esta lección produce `outputs/skill-bias-eval.md`. Dada una model card o una declaración de equidad, audita la evaluación en las tres categorías de métricas (embeddings, probabilidad, texto generado), la cobertura de interseccionalidad y el mecanismo de cualquier intervención de eliminación de sesgos.

## Ejercicios

1. Ejecuta `code/main.py`. Reporta las puntuaciones de sesgo tipo WEAT antes y después del paso de eliminación de sesgos. Explica por qué la métrica no cae a cero.

2. Extiende la sonda con una prueba interseccional: (género, raza) x (carrera, familia). Reporta las puntuaciones de sesgo entre ejes.

3. Lee An et al. 2025 (PNAS Nexus). Identifica los dos efectos interseccionales que reportan y que una evaluación de género de un solo eje pasaría por alto.

4. Yu & Ananiadou 2025 identifican neuronas de género. Esboza un experimento de falsación que distinguiría "estas neuronas causan el sesgo de género" de "estas neuronas se correlacionan con el sesgo de género".

5. La metacrítica argumenta que el campo se centra de manera demasiado estrecha en el género binario. Elige un eje poco estudiado y describe un protocolo de medición de daño representacional para él.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Daño representacional | "estereotipos / borrado" | Retrato sesgado de un grupo |
| Daño distributivo | "decisiones desiguales" | Resultado material sesgado para un grupo |
| WEAT | "la prueba de embeddings" | Word Embedding Association Test; sonda de sesgo basada en coocurrencia |
| Interseccionalidad | "efectos combinados de identidad" | Sesgo que emerge en la intersección de múltiples ejes de identidad |
| Neuronas de género | "neuronas de sesgo en el MLP" | Neuronas específicas cuyas activaciones se correlacionan con el comportamiento específico de género |
| Característica SAE | "dimensión interpretable" | Característica identificada por un autoencoder disperso; útil para el análisis mecanicista del sesgo |
| UniBias | "eliminación de sesgos con cabezas de atención" | Eliminación de sesgos zero-shot mediante la reponderación de cabezas de atención |

## Lecturas adicionales

- [Gallegos et al. — Bias and Fairness in LLMs: A Survey (arXiv:2309.00770, Computational Linguistics 2024)](https://arxiv.org/abs/2309.00770) — revisión canónica
- [An et al. — Intersectional resume-evaluation bias (PNAS Nexus, marzo de 2025)](https://academic.oup.com/pnasnexus/article/4/3/pgaf089/8111343) — estudio interseccional de cinco modelos
- [WinoIdentity — uncertainty-based intersectional fairness (arXiv:2508.07111, COLM 2025)](https://arxiv.org/abs/2508.07111) — nuevo benchmark
- [UniBias — attention-head manipulation (Zhou et al. 2024, ACL)](https://arxiv.org/abs/2405.20612) — eliminación de sesgos zero-shot