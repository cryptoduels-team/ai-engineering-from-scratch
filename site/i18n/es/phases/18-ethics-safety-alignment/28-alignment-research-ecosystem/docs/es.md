# Ecosistema de investigación en alineación — MATS, Redwood, Apollo, METR

> Cinco organizaciones definen en 2026 la capa de investigación en alineación fuera de los laboratorios. MATS (ML Alignment & Theory Scholars): más de 527 investigadores desde finales de 2021, más de 180 artículos, más de 10K citas, índice h 47; la cohorte del verano de 2024 se constituyó como 501(c)(3) con ~90 becarios y 40 mentores; el 80% de los exalumnos anteriores a 2025 trabaja en seguridad, con más de 200 en Anthropic, DeepMind, OpenAI, UK AISI, RAND, Redwood, METR y Apollo. Redwood Research: laboratorio de alineación aplicada fundado por Buck Shlegeris; introdujo AI Control (Lección 10); colabora con el UK AISI en safety cases de control. Apollo Research: evaluaciones de scheming previas al despliegue para laboratorios de frontera; autores de In-Context Scheming (Lección 8) y de Towards Safety Cases for AI Scheming. METR (Model Evaluation and Threat Research): evaluaciones de capacidades basadas en tareas, estudios de horizonte temporal de tareas autónomas; "Common Elements of Frontier AI Safety Policies" compara los marcos de los laboratorios. Eleos AI Research: evaluaciones de bienestar de modelos previas al despliegue (Lección 19); realizó la evaluación de bienestar de Claude Opus 4.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 18 · 01-27 (lecciones previas de la Fase 18)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Identificar las cinco organizaciones del ecosistema de investigación en alineación fuera de los laboratorios y su producto principal.
- Describir la escala de MATS (becarios, artículos, índice h) y su papel como canal de talento.
- Describir la agenda de AI Control de Redwood y su colaboración con el UK AISI.
- Describir la metodología de evaluación basada en tareas de METR.

## El problema

Los laboratorios de frontera (Lección 18) producen evaluaciones de seguridad internamente y publican resultados seleccionados. El ecosistema fuera de los laboratorios es donde las evaluaciones se validan, donde se descubren por primera vez modos de fallo novedosos y donde se forma el talento. Comprender el ecosistema ayuda a interpretar qué hallazgos de investigación son considerados fiables y por quién.

## El concepto

### MATS (ML Alignment & Theory Scholars)

Comenzó a finales de 2021. Programa de mentoría de investigación; los becarios pasan 10-12 semanas con un investigador sénior sobre un problema específico de alineación.

Escala (2026):
- Más de 527 investigadores desde su creación.
- Más de 180 artículos publicados.
- Más de 10K citas.
- Índice h 47.
- Verano de 2024: 90 becarios + 40 mentores; se constituyó como 501(c)(3).

Resultados profesionales: ~80% de los exalumnos anteriores a 2025 trabaja en seguridad. Más de 200 en Anthropic, DeepMind, OpenAI, UK AISI, RAND, Redwood, METR y Apollo.

### Redwood Research

Laboratorio de alineación aplicada. Fundado por Buck Shlegeris. Introdujo la agenda de AI Control (Lección 10). Colabora con el UK AISI en safety cases de control. Asesora a DeepMind y Anthropic en el diseño de evaluaciones.

Artículos canónicos: Greenblatt, Shlegeris et al., "AI Control" (arXiv:2312.06942, ICML 2024); Alignment Faking (Greenblatt, Denison, Wright et al., arXiv:2412.14093, en colaboración con Anthropic).

Estilo: modelos de amenaza específicos, adversarios en el peor caso, protocolos concretos que pueden someterse a pruebas de estrés.

### Apollo Research

Evaluaciones de scheming previas al despliegue para laboratorios de frontera. Autores de In-Context Scheming (Lección 8, arXiv:2412.04984). Socio en la colaboración de 2025 con OpenAI sobre entrenamiento anti-scheming. Produce Towards Safety Cases for AI Scheming (2024).

Estilo: evaluaciones en entornos agénticos donde puede emerger la decepción; descomposición en tres pilares (desalineación, orientación a objetivos, conciencia situacional).

### METR (Model Evaluation and Threat Research)

Evaluaciones de capacidades basadas en tareas. Estudios de horizonte temporal de finalización de tareas autónomas. "Common Elements of Frontier AI Safety Policies" (metr.org/common-elements, 2025) compara los marcos de los laboratorios.

Coautor, junto a Apollo, del borrador de safety case sobre AI Scheming.

Estilo: evaluaciones de tareas de horizonte largo, medición empírica de capacidades, síntesis de marcos.

### Eleos AI Research

Evaluaciones de bienestar de modelos previas al despliegue. Realizó la evaluación de bienestar de Claude Opus 4 documentada en la sección 5.3 de la system card. Aporta la verificación metodológica externa de las afirmaciones de la Lección 19 relevantes para el bienestar.

### El flujo

MATS forma investigadores. Los graduados van a Anthropic, DeepMind, OpenAI (equipos de seguridad de laboratorio) o a Redwood, Apollo, METR, Eleos (evaluación externa). Los evaluadores externos colaboran con los laboratorios y con el UK AISI / CAISI. Las publicaciones retroalimentan al ecosistema de vuelta a MATS para la siguiente cohorte.

### Por qué importa esta capa

Las evaluaciones de fuente única no son fiables: los laboratorios que evalúan sus propios modelos tienen un conflicto de interés estructural. Los evaluadores externos pueden plantear y validar modos de fallo que el laboratorio puede subnotificar. El artículo de 2024 Sleeper Agents (Lección 7) fue de Anthropic + Redwood; Alignment Faking fue de Anthropic + Redwood; In-Context Scheming fue de Apollo; Anti-Scheming fue de Apollo + OpenAI. La estructura multiorganización es el control de calidad.

### Dónde encaja esto en la Fase 18

Las Lecciones 7-11 hacen referencia a trabajos de Redwood y Apollo; la Lección 18 hace referencia a la comparación de marcos de METR; la Lección 19 hace referencia a Eleos. La Lección 28 es el mapa organizativo explícito del ecosistema del que depende el resto de la Fase.

```figure
sae-features
```

## Úsalo

Sin código. Lee "Common Elements of Frontier AI Safety Policies" de METR como ejemplo de cómo la síntesis externa aporta valor al trabajo de políticas interno de los laboratorios.

## Entrégalo

Esta lección produce `outputs/skill-ecosystem-map.md`. Dada una afirmación sobre alineación o una evaluación, identifica la organización, el lugar de publicación y el estilo metodológico, y lo contrasta con organizaciones homólogas conocidas.

## Ejercicios

1. Elige un artículo de las Lecciones 7-15 e identifica las organizaciones implicadas. Contrasta a los autores con los exalumnos de MATS y las afiliaciones actuales del ecosistema.

2. Lee "Common Elements of Frontier AI Safety Policies" de METR. Identifica las tres convergencias entre laboratorios que destacan y las dos divergencias más grandes.

3. Los resultados profesionales de MATS son ~80% seguridad. Argumenta si esta presión de selección es adaptativa (entrena al campo) o sesgada (filtra posiciones heterodoxas).

4. Redwood y Apollo trabajan ambos en control/scheming, pero con estilos distintos. Elige un modo de fallo y describe cómo lo investigaría cada uno.

5. Eleos AI es la única organización dedicada puramente al bienestar de los modelos. Diseña una segunda organización hipotética centrada en una cuestión distinta adyacente al bienestar (libertad cognitiva, embodiment robótico, etc.) y articula su metodología.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| MATS | "el programa de mentoría" | ML Alignment & Theory Scholars; más de 527 investigadores desde 2021 |
| Redwood Research | "el laboratorio de control" | Alineación aplicada; autores de AI Control; socio del UK AISI |
| Apollo Research | "las evals de scheming" | Evaluaciones de scheming previas al despliegue para laboratorios de frontera |
| METR | "las evals de horizonte de tareas" | Evaluaciones de capacidades basadas en tareas; síntesis de marcos |
| Eleos AI | "el laboratorio de bienestar" | Evaluaciones de bienestar de modelos previas al despliegue |
| Canal de talento | "MATS -> labs" | Los graduados de MATS fluyen hacia Anthropic, DM, OpenAI, Redwood, Apollo, METR |
| Evaluación externa | "el control externo" | Evaluación no realizada por el productor del modelo; aporta credibilidad |

## Lecturas complementarias

- [MATS (ML Alignment & Theory Scholars)](https://www.matsprogram.org/) — el programa de mentoría
- [Redwood Research](https://www.redwoodresearch.org/) — artículos de AI Control
- [Apollo Research](https://www.apolloresearch.ai/) — evaluaciones de scheming
- [METR — Common Elements of Frontier AI Safety Policies](https://metr.org/blog/2025-03-26-common-elements-of-frontier-ai-safety-policies/) — comparación de marcos
- [Eleos AI Research](https://www.eleosai.org/research) — metodología de bienestar de modelos