# Anthropic Responsible Scaling Policy v3.0

> RSP v3.0 entró en vigor el 24 de febrero de 2026, reemplazando la política de 2023. Mitigación en dos niveles: lo que Anthropic hará unilateralmente frente a lo que se presenta como una recomendación para toda la industria (incluidos los estándares de seguridad RAND SL-4). Añade los Frontier Safety Roadmaps y los Risk Reports como documentos permanentes en lugar de entregables puntuales. Elimina el compromiso de pausa de 2023. Introduce el umbral AI R&D-4: una vez cruzado, Anthropic debe publicar un caso afirmativo que identifique riesgos de desalineación y mitigaciones. Claude Opus 4.6 no lo cruza. Anthropic señala en el anuncio de la v3.0 que «descartar esto con confianza se está volviendo cada vez más difícil». SaferAI calificó la RSP de 2023 con un 2.2; rebajó la v3.0 a 1.9, colocando a Anthropic en la categoría de RSP «débil» junto a OpenAI y DeepMind. Los umbrales cualitativos reemplazaron a los compromisos cuantitativos de 2023; eliminar la cláusula de pausa es la regresión más marcada.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, motor de decisión de umbrales de la RSP), TypeScript
**Prerrequisitos:** Fase 15 · 06 (AAR), Fase 15 · 07 (RSI)
**Tiempo:** ~45 minutos

## El problema

Los laboratorios frontera publican políticas de escalado que son en parte documentos técnicos, en parte documentos de gobernanza y en parte señales dirigidas a los reguladores. RSP v3.0 es el documento actual de Anthropic. Leerlo con atención importa no porque su cumplimiento sea vinculante (no lo es), sino porque su planteamiento condiciona cómo un laboratorio concibe el riesgo catastrófico y cómo comunica los *trade-offs* al público.

El *diff* de v3.0 frente a v2.0 es la unidad útil. Lo que se añadió: Frontier Safety Roadmaps, Risk Reports y el umbral AI R&D-4. Lo que se eliminó: el compromiso de pausa de 2023. Lo que se replanteó: un calendario de mitigación en dos niveles dividido entre lo unilateral de Anthropic y lo recomendado a la industria. La revisión externa —SaferAI— redujo la puntuación de 2.2 (v2) a 1.9 (v3.0). Así es como una política de escalado puede volverse menos rigurosa y al mismo tiempo parecer más pulida.

## El concepto

### El calendario de mitigación en dos niveles

- **Acciones unilaterales de Anthropic**: lo que Anthropic hará independientemente de lo que hagan otros laboratorios. Detención del entrenamiento por encima de un umbral, medidas de seguridad específicas, puntos de control de despliegue específicos.
- **Recomendaciones para toda la industria**: lo que Anthropic cree que la industria debería hacer colectivamente. Incluye los estándares de seguridad RAND SL-4. No son compromisos del lado de Anthropic; son promoción de políticas.

La estructura de dos niveles no estaba en la v2. Significa que el lector debe fijarse en en qué columna vive cada compromiso. Una medida de seguridad en la columna de «recomendación para toda la industria» no es una promesa de Anthropic; es una esperanza de Anthropic.

### El umbral AI R&D-4

Este es el nivel de capacidad que RSP v3.0 nombra como el siguiente umbral importante. En concreto: un modelo que pudiera automatizar una fracción sustancial de la investigación en IA a un coste competitivo. Cuando Anthropic considere que un modelo lo cruza, debe publicar un caso afirmativo que identifique riesgos de desalineación y mitigaciones antes de continuar el escalado.

Según el anuncio de la v3.0, Claude Opus 4.6 no lo cruza. El documento añade: «descartar esto con confianza se está volviendo cada vez más difícil». Esa formulación importa; admite que el umbral está lo bastante cerca como para ser una preocupación vigente, no un límite especulativo.

La Lección 6 (Investigación de alineación automatizada) y la Lección 7 (Auto-mejora recursiva) alimentan directamente este umbral. Que investigadores de alineación automatizados crucen los umbrales de calidad de investigación es evidencia de que el umbral AI R&D-4 se acerca.

### Frontier Safety Roadmaps y Risk Reports

La v3.0 eleva dos tipos de artefacto a la categoría de documentos permanentes:

- **Frontier Safety Roadmap**: documento prospectivo que describe el trabajo de seguridad planificado, las expectativas de capacidad y la investigación en mitigaciones.
- **Risk Report**: documento retrospectivo sobre modelos específicos tras su lanzamiento, que describe la capacidad observada y el riesgo residual.

Ambos son públicos. Ambos se actualizan con una cadencia declarada. La utilidad es: el lector puede seguir cómo se compara lo que Anthropic dijo que haría en un Roadmap con lo que reporta en un Risk Report.

### Eliminación de la cláusula de pausa

La RSP de 2023 incluía un compromiso de pausa explícito: si un modelo cruzaba umbrales de capacidad específicos, el entrenamiento se pausaba hasta que existieran mitigaciones. La v3.0 reemplaza la pausa explícita por una formulación más blanda (publicar un caso afirmativo y proceder si las mitigaciones son adecuadas). SaferAI y otros analistas señalaron esto directamente como la regresión más fuerte del nuevo documento.

El argumento a favor del cambio: los umbrales cuantitativos de 2023 resultaron inalcanzables para los benchmarks de capacidad de la era 2026 porque los propios benchmarks fueron reescalados. El contraargumento: una cláusula de pausa en una política de escalado es un dispositivo de compromiso; eliminarla le quita credibilidad a la política.

### La rebaja de SaferAI

SaferAI es una organización independiente que califica documentos tipo RSP. Su calificación pública: la RSP de Anthropic de 2023 obtuvo un 2.2 (sobre una escala donde 4.0 es la mejor RSP actual y 1.0 es nominal). La v3.0 obtuvo un 1.9. Esto movió a Anthropic de «moderada» a «débil», sumándose a OpenAI y DeepMind en la categoría débil.

Los factores de la rebaja según SaferAI:
- Los umbrales cualitativos reemplazaron a los cuantitativos.
- El compromiso de pausa fue eliminado.
- Las mitigaciones del umbral AI R&D-4 se describen como «caso afirmativo» en lugar de medidas específicas.
- Los mecanismos de revisión dependen del Safety Advisory Group de Anthropic, con una supervisión independiente limitada.

### Lo que esta lección no es

Esta no es una lección de cumplimiento. RSP v3.0 no es una regulación; nada obliga a Anthropic a seguirla. La lección está en leer el documento con la especificidad y el escepticismo que merece. Las políticas de escalado son la principal señal pública que los laboratorios frontera emiten sobre su postura frente al riesgo catastrófico. Leerlas bien es una habilidad práctica para cualquier persona cuyo trabajo dependa de capacidades frontera.

```figure
a5-rsp-ladder
```

## Úsalo

`code/main.py` implementa un pequeño motor de decisión que replica la forma de evaluación de umbrales de la RSP: dado un modelo candidato y un conjunto de mediciones de capacidad, devuelve si se cruza el umbral AI R&D-4, las secciones requeridas del caso afirmativo y si el despliegue puede proceder. Es deliberadamente simple; el punto es hacer explícita la lógica del documento.

## Entrégalo

`outputs/skill-scaling-policy-review.md` revisa una política de escalado (Anthropic, OpenAI, DeepMind o interna) contra la referencia de la v3.0: estructura en dos niveles, umbrales, compromisos de pausa, revisión independiente.

## Ejercicios

1. Ejecuta `code/main.py`. Introduce tres modelos sintéticos con distintos niveles de capacidad. Confirma que el evaluador de umbrales se comporta como se espera y produce la plantilla de caso afirmativo correcta.

2. Lee la RSP v3.0 completa (32 páginas). Identifica cada compromiso que figure en el nivel de «recomendación para toda la industria». ¿Cuáles de esos compromisos habrían sido «unilaterales de Anthropic» en la v2?

3. Lee la metodología de calificación de RSP de SaferAI. Reproduce su puntuación de 1.9 para la v3.0 aplicando su rúbrica al documento. ¿Qué fila de la rúbrica contribuyó más a la rebaja?

4. El compromiso de pausa de 2023 fue eliminado. Propón un compromiso de reemplazo que preserve la credibilidad de la política al tiempo que reconoce el problema del reescalado de benchmarks de 2026.

5. Compara la RSP v3.0 con el Preparedness Framework v2 de OpenAI (Lección 20). Elige un área donde la v3.0 sea más fuerte. Elige un área donde el Preparedness Framework sea más fuerte.

## Términos clave

| Término | Lo que se dice | Lo que en realidad significa |
|---|---|---|
| RSP | «La política de escalado de Anthropic» | Responsible Scaling Policy; v3.0 vigente desde el 24 de febrero de 2026 |
| AI R&D-4 | «Umbral de automatización de la investigación» | Capacidad de automatizar una fracción sustancial de la investigación en IA a un coste competitivo |
| Caso afirmativo | «Justificación de seguridad» | Argumento publicado que los riesgos están identificados y las mitigaciones son adecuadas |
| Frontier Safety Roadmap | «Plan a futuro» | Documento permanente sobre trabajo de seguridad planificado y capacidades esperadas |
| Risk Report | «Retrospectiva de un modelo» | Documento permanente sobre la capacidad observada y el riesgo residual tras el lanzamiento |
| Mitigación en dos niveles | «Unilateral vs industria» | Compromisos de Anthropic frente a recomendaciones para la industria, separados |
| Compromiso de pausa | «Cláusula de 2023» | Promesa explícita de pausar el entrenamiento; eliminada en la v3.0 |
| Calificación de SaferAI | «Nota independiente de RSP» | Rúbrica de un tercero; la v3.0 obtuvo 1.9 (la v2 obtuvo 2.2) |

## Lecturas adicionales

- [Anthropic — Responsible Scaling Policy v3.0](https://anthropic.com/responsible-scaling-policy/rsp-v3-0) — la política completa de 32 páginas.
- [Anthropic — Anuncio de la RSP v3.0](https://www.anthropic.com/news/responsible-scaling-policy-v3) — resumen de los cambios respecto a la v2.
- [Anthropic — Frontier Safety Roadmap](https://www.anthropic.com/responsible-scaling-policy/roadmap) — documento permanente enlazado desde la RSP v3.0.
- [Anthropic — Risk Report: February 2026](https://www.anthropic.com/feb-2026-risk-report) — retrospectiva sobre Claude Opus 4.6, el modelo frontera en el momento de su publicación.
- [Anthropic — Medir la autonomía de agentes en la práctica](https://www.anthropic.com/research/measuring-agent-autonomy) — conecta el AI R&D-4 con la autonomía medida.