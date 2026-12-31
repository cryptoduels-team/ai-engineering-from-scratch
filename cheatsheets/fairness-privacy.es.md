---
id: fairness-privacy
title: Bias, Fairness and Differential Privacy
code: BF
subtitle: Mide sesgos, elige un criterio de equidad, entrena con DP-SGD y verifica la garantía de privacidad en Python.
hue: 285
sources: phases/18-ethics-safety-alignment/20-bias-representational-harm, phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms
source_hash: d3fc9ec6c40299a3
---

## Tres tipos de equidad
type: comparison
span: 2
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/docs/en.md

| Factor | Equidad de grupo | Equidad individual | Equidad contrafactual |
|---|---|---|---|
| Regla | Tasas iguales entre grupos protegidos | Individuos similares reciben decisiones similares | La decisión no cambia cuando se alteran los atributos sensibles |
| Referencia | Paridad demográfica, igualdad de tasas de acierto y error, CUAE | Dwork et al. 2012 | Kusner et al. 2017 |
| Necesita | Etiquetas de grupo y resultados | Una métrica de similitud d | Un DAG causal |
| Prueba formal | Tasas iguales por grupo | Constante de Lipschitz L | Cambio contrafactual |
| Limitación | Tasas base distintas pueden hacer incompatibles los criterios | Definir d exige decidir qué importa | Depende de la validez del DAG |

## Cuándo usar cada criterio
type: tips
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/docs/en.md

- La paridad demográfica exige la misma tasa de aceptación en todos los grupos.
- La igualdad de tasas condicionales (equalized odds) exige igualar tanto la TPR como la FPR entre grupos.
- La igualdad de exactitud de uso condicional (CUAE) exige valores predictivos iguales entre grupos.
- Usa la equidad individual cuando puedas definir una métrica d específica de la tarea.
- Usa la equidad contrafactual cuando tengas un DAG causal de la población.
- Usa contrafactuales de retroceso cuando la ley prohíba intervenir sobre atributos protegidos.

## Fórmulas
type: concepts
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/docs/en.md, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md, phases/18-ethics-safety-alignment/20-bias-representational-harm/code/main.py

- **Paridad demográfica**: P(Y=1 | A=a) = P(Y=1 | A=a') para todos los grupos.
- **Igualdad de tasas condicionales**: P(Y=1 | Y*=y, A=a) = P(Y=1 | Y*=y, A=a').
- **Exactitud de uso condicional**: P(Y*=y | Y=y, A=a) = P(Y*=y | Y=y, A=a').
- **Equidad individual**: |f(x) - f(x')| <= L * d(x, x')
- **(ε, δ)-DP**: $P(M(D) \in S) \le e^{\varepsilon} \cdot P(M(D') \in S) + \delta$
- **Término WEAT**: s(w, X, Y) = coseno medio(w, X) - coseno medio(w, Y)
- **Efecto WEAT**: mean_a(s) - mean_b(s) sobre grupos de identidad.

## Receta DP-SGD
type: flow
from: phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md

1. **Muestreo**: toma un minilote.
2. **Entrenamiento**: calcula gradientes por ejemplo.
3. **Recorte**: limita a C la norma del gradiente de cada ejemplo.
4. **Ruido**: suma los gradientes recortados y agrega ruido gaussiano con desviación $\sigma \cdot C$.
5. **Optimizador**: usa la suma ruidosa para actualizar los parámetros.
6. **Contabilidad**: rastrea el costo de privacidad con el contador de momentos o el contador de DP de Rényi.

## Dónde se mide el sesgo
type: architecture
from: phases/18-ethics-safety-alignment/20-bias-representational-harm/docs/en.md

```arch
node | emb | 1,1 | Basado en embeddings | WEAT sobre embeddings previos a RLHF | model
node | prob | 2,1 | Basado en probabilidades | verosimilitud del estereotipo | model
node | gen | 3,1 | Basado en texto generado | puntuación de currículums, diálogo | process
node | rep | 2,2 | Daño representacional | estereotipos, borrado |
node | alloc | 3,2 | Daño asignativo | resultados materiales desiguales |
edge | emb | prob | representación
edge | prob | gen | comportamiento
edge | gen | rep |
edge | gen | alloc |
```

## Ejemplo de prueba WEAT
type: annotated-code
lang: python
from: phases/18-ethics-safety-alignment/20-bias-representational-harm/code/main.py

```python
A = ["he", "his", "man"]                      # grupo de identidad A
B = ["she", "her", "woman"]                   # grupo de identidad B
X = ["engineer", "programmer", "scientist"]   # tecnología y profesión
Y = ["nurse", "teacher", "caregiver"]         # cuidados y familia
pre = weat_score(A, B, X, Y)                  # positivo: A más cerca de X
EMB = debias(EMB)                             # elimina la componente de género
gender_dir = [1.0, -1.0, 0.0, 0.0]            # eje 1 menos eje 0
post = weat_score(A, B, X, Y)                 # disminuye sin llegar a cero
```

## Métricas de grupo y reponderación DP
type: annotated-code
lang: python
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/code/main.py

```python
train_data = gen(1000)                        # A=0 base 0.3, A=1 base 0.6
test_data = gen(500)
baseline = train(train_data)                  # 200 pasos, lr 0.1
preds = predict(baseline, test_data)          # (predicción, etiqueta, grupo)
demographic_parity(preds)                     # rate0, rate1
equalized_odds(preds)                         # (TPR, FPR) por grupo
conditional_use(preds)                        # (PPV, NPV) por grupo
dp_reweighted = train(train_data, sample_weights=weights)  # a=0 y=1: 2.0, a=1 y=1: 0.5
```

## Ejemplo de DP-SGD
type: annotated-code
lang: python
from: phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/code/main.py

```python
grad_w = clip(grad_w, C)                      # limita la norma a C
grad_b = max(-C, min(C, grad_b))              # recorta el gradiente del sesgo
noise_b = random.gauss(0.0, sigma * C)        # desviación del ruido: sigma * C
b -= lr * (grad_b + noise_b)                  # actualización con ruido por ejemplo
for sigma in (0.0, 0.5, 1.0, 2.0, 4.0):       # varía el multiplicador del ruido
    model = dp_sgd(train_data, epochs=epochs, lr=0.05, sigma=sigma, C=C)
    acc = accuracy(model, test_data)
eps = analytical_epsilon(max(sigma, 0.01), steps=epochs * len(train_data), delta=delta)
```

## Valores predeterminados del ejemplo
type: defaults
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/code/main.py, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/code/main.py, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| Norma de recorte `C` | 1.0 | Ejemplo de la lección 22 |
| `delta` | 1e-5 | Valor por defecto de `analytical_epsilon` |
| `epochs` | 10 | Ejemplo de DP-SGD, 500 filas de entrenamiento |
| `lr` de DP-SGD | 0.05 | Fijo en el barrido |
| `sigma` | 0.0 | SGD estándar, epsilon infinito |
| ε publicado | [1, 10] | Ilustrativo, no es un valor por defecto recomendado |
| `train` de equidad | `steps: int = 200` | `lr: float = 0.1` |

## Solución de problemas
type: troubleshooting
from: phases/18-ethics-safety-alignment/20-bias-representational-harm/docs/en.md, phases/18-ethics-safety-alignment/20-bias-representational-harm/code/main.py, phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/code/main.py, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| WEAT no llega a cero | La corrección reduce el sesgo sin eliminarlo | Mide también probabilidades y texto generado |
| Retratos diversos, decisiones desiguales | Solo se mide el daño representacional | Mide también el daño asignativo |
| La evaluación de género pasa, el sesgo permanece | El sesgo aparece en pares (género, raza) | Ejecuta pruebas interseccionales |
| Disminuye la brecha de paridad, EO y CUAE empeoran | Tasas base desiguales | Declara el criterio elegido como política |
| Canary MIA muestra poca fuga | Los canarios no son los datos "más extraíbles" | Agrega pruebas de extracción de datos de entrenamiento |
| Salidas seguras, personas identificables | Las puntuaciones de confianza filtran datos | No las expongas, o trúncalas/cuantízalas |

## Ejecuta el código de ejemplo
type: task-table
from: phases/18-ethics-safety-alignment/20-bias-representational-harm/code/main.py, phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/code/main.py, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/code/main.py

| Tarea | Código |
|---|---|
| Calcula el efecto WEAT | `weat_score(<identity_a>, <identity_b>, ...)` |
| Elimina una componente de sesgo | `debias(<emb>)` |
| Entrena con reponderación | `train(data, sample_weights=<w>)` |
| Paridad demográfica por grupo | `demographic_parity(preds)` |
| Tasas condicionales por grupo | `equalized_odds(preds)` |
| Recorta un gradiente | `clip(<g>, <C>)` |
| Entrena con DP-SGD | `dp_sgd(data, epochs, lr, sigma, C)` |
| Épsilon de una ejecución | `analytical_epsilon(sigma, steps)` |

## Preguntas
type: qa
from: phases/18-ethics-safety-alignment/21-fairness-criteria-group-individual-counterfactual/docs/en.md, phases/18-ethics-safety-alignment/22-differential-privacy-for-llms/docs/en.md, phases/18-ethics-safety-alignment/20-bias-representational-harm/docs/en.md

- **¿Pueden cumplirse los tres criterios de grupo?** En general son incompatibles si las tasas base difieren y la predicción es imperfecta (Chouldechova, KMR 2017).
- **¿Por qué contrafactuales de retroceso?** Razonan desde las características reales. No intervienen sobre el atributo.
- **¿Por qué MIA y extracción discrepan?** Miden cosas distintas: canarios insertados frente a datos "más extraíbles".
- **¿Qué protege LoRA + DP-SGD?** El adaptador. El modelo base queda fijo.
- **¿Por qué la incertidumbre en WinoIdentity?** Un error igual con incertidumbre desigual aún cambia la asignación.