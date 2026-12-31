# Criterios de equidad — grupal, individual y contrafáctica

> Tres familias estructuran la literatura sobre equidad. La equidad de grupo: paridad demográfica, igualación de probabilidades, igualdad de precisión de uso condicional — tasas iguales entre grupos protegidos en promedio. La equidad individual (Dwork et al. 2012): individuos similares reciben decisiones similares; condición de Lipschitz sobre el mapa de decisión. La equidad contrafáctica (Kusner et al. 2017): una decisión es equitativa para un individuo si no cambia cuando los atributos sensibles se alteran contrafácticamente. Resultado teórico de 2024 (NeurIPS 2024): existe un compromiso inherente entre la equidad contrafáctica (CF) y la precisión; un método independiente del modelo convierte un predictor óptimo pero injusto en uno CF con una pérdida de precisión acotada. Contrafácticos de backtracking (arXiv:2401.13935, enero de 2024): nuevo paradigma que evita exigir intervenciones sobre atributos legalmente protegidos. Reconciliación filosófica (ICLR Blogposts 2024): con grafos causales, satisfacer ciertas medidas de equidad de grupo implica la equidad contrafáctica.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, comparación de los tres criterios)
**Prerrequisitos:** Fase 18 · 20 (sesgo), Fase 02 (ML clásico)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enunciar los tres criterios de equidad de grupo (paridad demográfica, igualación de probabilidades, igualdad de precisión de uso condicional) y un resultado de imposibilidad.
- Describir la equidad individual mediante la formulación de Lipschitz de Dwork et al. 2012.
- Describir la equidad contrafáctica y su dependencia del grafo causal.
- Explicar los contrafácticos de backtracking y por qué sortean el problema de la intervención sobre atributos protegidos.

## El problema

La lección 20 trataba sobre la medición del sesgo. La lección 21 trata sobre definir el estándar de equidad que la medición debe servir. Las tres familias proporcionan estándares estructuralmente distintos — un modelo puede ser justo a nivel de grupo e injusto a nivel individual, o contrafácticamente justo e injusto a nivel de grupo. Elegir un estándar es una decisión de política; ningún estándar es universalmente óptimo.

## El concepto

### Equidad de grupo

- **Paridad demográfica (demographic parity).** P(Y=1 | A=a) = P(Y=1 | A=a') para todos los grupos. Tasas de aceptación iguales.
- **Igualación de probabilidades (equalized odds).** P(Y=1 | Y*=y, A=a) = P(Y=1 | Y*=y, A=a'). TPR y FPR iguales entre grupos.
- **Igualdad de precisión de uso condicional (conditional use accuracy equality).** P(Y*=y | Y=y, A=a) = P(Y*=y | Y=y, A=a'). Valor predictivo igual entre grupos.

Imposibilidad (Chouldechova, Kleinberg-Mullainathan-Raghavan 2017): estos tres criterios no pueden satisfverse simultáneamente bajo tasas base desiguales.

### Equidad individual

Dwork et al. 2012. Un mapa de decisión f es individualmente equitativo con respecto a una métrica de similitud d específica de la tarea si |f(x) - f(x')| <= L * d(x, x') para alguna constante de Lipschitz L. Individuos similares reciben decisiones similares.

Requiere definir d. Es una cuestión de política, no estadística.

### Equidad contrafáctica

Kusner et al. 2017. Una decisión es contrafácticamente justa para el individuo i si, bajo un modelo causal de la población, la decisión no cambia cuando los atributos sensibles de i se alteran contrafácticamente.

Requiere un DAG causal. El DAG es una elección de modelado. La equidad contrafáctica está tan justificada como lo esté el DAG.

### El compromiso entre CF y precisión

Resultado teórico de NeurIPS 2024: existe un compromiso inherente entre la equidad contrafáctica y la precisión predictiva. Un método independiente del modelo puede convertir un predictor óptimo pero injusto en uno CF, con un costo de precisión acotado. El costo de precisión depende de la magnitud del coeficiente del atributo sensible en el predictor injusto óptimo.

### Contrafácticos de backtracking

arXiv:2401.13935 (enero de 2024). Los contrafácticos tradicionales requieren intervenciones sobre el atributo sensible — «¿cambiaría la decisión si esta persona hubiera sido de otro género?». Legalmente, esto es problemático: los atributos protegidos no pueden ser objeto de intervención en el derecho de clasificación.

Los contrafácticos de backtracking invierten la dirección: en lugar de intervenir sobre el atributo, preguntan qué combinación de las características reales del individuo habría producido el resultado contrafáctico. Esto sortea la objeción legal.

### Reconciliación filosófica

ICLR Blogposts 2024. Con un grafo causal a mano, satisfacer ciertas medidas de equidad de grupo implica la equidad contrafáctica. Las tres familias no son ortogonales; son facetas diferentes de una misma estructura causal subyacente.

Esto no resuelve los teoremas de imposibilidad (las tasas base desiguales siguen impidiendo la equidad de grupo simultánea). Pero muestra que la aparente oposición entre «grupo» e «individual / contrafáctico» es en parte un artefacto de no ser explícito acerca del modelo causal.

### Dónde encaja esto en la Fase 18

La lección 20 es medición de sesgo. La lección 21 es definición de equidad. La lección 22 es privacidad (privacidad diferencial). La lección 23 es marca de agua (watermarking). Estas son las lecciones adyacentes a la asignación que complementan las lecciones 7-11, adyacentes al engaño.

```figure
an-fairness-trilemma
```

## Úsalo

`code/main.py` construye un conjunto de datos de juguete para clasificación binaria con un atributo sensible y tasas base desiguales. Calcula la paridad demográfica, la igualación de probabilidades y la igualdad de precisión de uso condicional sobre un clasificador simple. Observa cómo las tres métricas discrepan. Aplica una reponderación para la paridad demográfica y observa su costo en las otras dos.

## Entrega

Esta lección produce `outputs/skill-fairness-criterion.md`. Dada una afirmación de equidad o una política, identifica qué criterio se está afirmando, si el modelo puede satisfacer los criterios restantes bajo las tasas base desiguales afirmadas y de qué DAG causal depende la afirmación.

## Ejercicios

1. Ejecuta `code/main.py`. Reporta las tres métricas de grupo sobre los datos por defecto. Aplica la reponderación dirigida a la paridad demográfica y vuelve a reportar.

2. Implementa la métrica de equidad individual de Dwork et al. 2012 usando L2 sobre las características no sensibles. Reporta cuántos pares violan la condición de Lipschitz con constante L=1.

3. Lee Kusner et al. 2017. Construye un DAG causal simple de dos características para la puntuación de currículums e identifica la condición de equidad contrafáctica que implica.

4. El artículo de 2024 sobre contrafácticos de backtracking evita la intervención sobre atributos protegidos. Describe un escenario en el que esto importa para el cumplimiento legal.

5. La reconciliación de ICLR 2024 argumenta que la equidad de grupo y la contrafáctica son facetas de una misma estructura. Elige dos de los tres criterios en `code/main.py` y enuncia el supuesto causal que los haría equivalentes.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Paridad demográfica | «tasas iguales» | P(Y=1 | A=a) igual entre grupos |
| Igualación de probabilidades (equalized odds) | «TPR/FPR iguales» | Tasas de verdaderos positivos y de falsos positivos iguales entre grupos |
| Precisión de uso condicional (conditional use accuracy) | «PPV/NPV iguales» | Valores predictivos iguales entre grupos |
| Equidad individual | «condición de Lipschitz» | Individuos similares reciben decisiones similares |
| Equidad contrafáctica | «invariancia ante alteración causal» | Decisión inalterada ante la alteración contrafáctica de atributos |
| Contrafáctico de backtracking | «explicar vía valores reales» | Contrafáctico razonado hacia atrás desde el resultado, no hacia adelante desde el atributo |
| Teorema de imposibilidad | «los tres entran en conflicto» | Chouldechova / KMR 2017: los criterios de grupo son mutuamente excluyentes con tasas base desiguales |

## Lecturas adicionales

- [Dwork et al. — Fairness through Awareness (arXiv:1104.3913)](https://arxiv.org/abs/1104.3913) — equidad individual
- [Kusner, Loftus, Russell, Silva — Counterfactual Fairness (arXiv:1703.06856)](https://arxiv.org/abs/1703.06856) — equidad contrafáctica
- [Chouldechova — Fair prediction with disparate impact (arXiv:1703.00056)](https://arxiv.org/abs/1703.00056) — imposibilidad
- [Backtracking Counterfactuals (arXiv:2401.13935)](https://arxiv.org/abs/2401.13935) — nuevo paradigma para las intervenciones sobre atributos protegidos