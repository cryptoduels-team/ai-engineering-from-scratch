# Privacidad diferencial para LLMs

> DP-SGD sigue siendo el estándar — las actualizaciones de gradientes con inyección de ruido proporcionan garantías formales (epsilon, delta). La sobrecarga en cómputo, memoria y utilidad es sustancial; el ajuste fino DP con eficiencia de parámetros (LoRA + DP-SGD) es la configuración común de 2025 (ACM 2025). Dos cuerpos de evidencia en tensión: la inferencia de pertenencia basada en canarios (Duan et al., 2024) reporta éxito limitado contra modelos de lenguaje; la extracción de datos de entrenamiento (Carlini et al., 2021; Nasr et al., 2025) recupera una memorización literal sustancial. Resolución (arXiv:2503.06808, marzo de 2025): la discrepancia está en qué se mide — canarios insertados frente a datos «más extraíbles». Los nuevos diseños de canarios habilitan MIA basada en pérdida sin modelos sombra y producen la primera auditoría DP no trivial de un LLM entrenado con datos reales y garantías DP realistas. Alternativas: PMixED (arXiv:2403.15638) — predicción privada en tiempo de inferencia mediante mezcla de expertos sobre distribuciones del siguiente token; generación de datos sintéticos DP (Google Research 2024). Ataque emergente: Differential Privacy Reversal via LLM Feedback — fuga de puntuaciones de confianza.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, inyección de ruido DP-SGD y demostración del contador ε-δ)
**Prerrequisitos:** Fase 01 · 09 (teoría de la información), Fase 10 · 01 (entrenamiento de modelos grandes)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Definir la privacidad diferencial de (epsilon, delta) y enunciar la receta DP-SGD.
- Explicar la tensión de 2024-2025: la MIA con canarios y la extracción de datos de entrenamiento ofrecen imágenes diferentes.
- Describir PMixED y por qué la predicción privada en tiempo de inferencia es una alternativa al entrenamiento DP.
- Describir el ataque Differential Privacy Reversal via LLM Feedback.

## El problema

Los LLMs memorizan. Carlini et al. 2021 mostraron que los modelos de lenguaje de producción reproducen literalmente texto de entrenamiento a demanda. DP es la defensa formal: entrenar de modo que la salida sea demostrablemente insensible a cualquier ejemplo de entrenamiento individual. La evidencia de 2024-2025 muestra que DP-SGD es necesario, pero los valores de ε desplegados pueden no corresponder al modelo de amenaza.

## El concepto

### Privacidad diferencial de (ε, δ)

Un algoritmo aleatorizado $M$ es $(\varepsilon, \delta)$-DP si para cualesquiera dos conjuntos de datos que difieran en un ejemplo y para cualquier evento $S$:

```math
P(M(D) \in S) \le e^{\varepsilon} \cdot P(M(D') \in S) + \delta.
```

Interpretación: la distribución de salida es lo bastante cercana (parametrizada por ε) como para que la contribución de un solo individuo no pueda inferirse de forma fiable, salvo con probabilidad δ.

### DP-SGD

Abadi et al. 2016. La receta estándar:
1. Muestrear un mini-lote.
2. Calcular los gradientes por ejemplo.
3. Recortar cada gradiente por ejemplo a un umbral C.
4. Sumar los gradientes recortados y añadir ruido gaussiano con desviación estándar $\sigma \cdot C$.
5. Usar la suma con ruido para actualizar los parámetros.

El costo de privacidad se registra mediante un contador (Moments Accountant, contador DP de Rényi). Los valores de ε reportados en la literatura de LLMs varían ampliamente según el modelo de amenaza, la sensibilidad de los datos y el objetivo de utilidad; no existe un ε por defecto universalmente «seguro». Los ejemplos publicados abarcan aproximadamente ε ≈ 1–10 en algunos escenarios de entrenamiento de LLMs, pero son ilustrativos — no son valores por defecto recomendados. Un ε más bajo generalmente requiere más ruido y puede aumentar la pérdida de utilidad.

### LoRA + DP-SGD

El DP-SGD completo de un modelo frontera es prohibitivo. LoRA (Hu et al. 2022) limita las actualizaciones de gradientes a un adaptador pequeño, reduciendo el almacenamiento de gradientes por ejemplo. LoRA + DP-SGD es la configuración común de 2025. Las garantías DP se aplican al adaptador; el modelo base se mantiene fijo.

### La tensión de 2024-2025

Dos líneas de evidencia:

- **MIA con canarios (Duan et al. 2024).** Se insertan canarios únicos en los datos de entrenamiento y se mide si un atacante de inferencia de pertenencia puede identificarlos. Reporta éxito limitado en modelos de lenguaje. Sugiere que la MIA es difícil.
- **Extracción de datos de entrenamiento (Carlini 2021, Nasr et al. 2025).** Se llama al modelo con un prefijo; se mide si recupera texto literal del entrenamiento. Reporta memorización sustancial. Sugiere que la MIA es fácil en el sentido relevante.

Resolución de marzo de 2025 (arXiv:2503.06808): las dos miden cosas distintas. La MIA pregunta «¿está el ejemplo e en D?» sobre canarios insertados. La extracción pregunta «¿qué puedo recuperar de D?». El ejemplo «más extraíble» es lo que importa para la privacidad; los canarios lo subestiman porque no están optimizados para ser extraíbles.

Nuevos diseños de canarios. MIA basada en pérdida sin modelos sombra. Primera auditoría DP no trivial de un LLM sobre datos reales con garantías DP realistas.

### Alternativas al entrenamiento DP

- **PMixED (arXiv:2403.15638).** Predicción privada en tiempo de inferencia. Mezcla de expertos sobre distribuciones del siguiente token; cada experto ve un fragmento de los datos de entrenamiento; la agregación añade ruido para DP. Evita por completo el entrenamiento DP.
- **Generación de datos sintéticos DP (Google Research 2024).** Ajuste fino con LoRA usando DP-SGD, muestreo de datos sintéticos y entrenamiento de un clasificador downstream sobre los datos sintéticos.

Ambas eluden el costo de utilidad del entrenamiento DP completo, a costa de un modelo de amenaza distinto.

### Differential Privacy Reversal via LLM Feedback

Ataque emergente de 2025. Usa las puntuaciones de confianza de un modelo entrenado con DP como oráculo para reidentificar individuos. Incluso cuando las salidas no filtran información, las distribuciones de confianza sí pueden hacerlo.

La defensa: no exponer las confianzas, o truncarlas/cuantizarlas antes de exponerlas. Este es un requisito adicional al entrenamiento DP de (ε, δ).

### Dónde encaja esto en la Fase 18

Las lecciones 20-21 son de sesgo/equidad. La lección 22 es de privacidad. La lección 23 es de procedencia mediante marca de agua. La lección 27 cubre la capa regulatoria de procedencia de datos.

```figure
an-dp-clip-noise
```

## Úsalo

`code/main.py` simula DP-SGD sobre un conjunto de datos de clasificación binaria de juguete. Puedes hacer un barrido del multiplicador de ruido σ y de la norma de recorte C, y seguir el presupuesto (ε, δ) y el costo en exactitud. Un «ataque de canario» inserta un ejemplo único de entrenamiento y mide si una prueba de log-loss puede detectarlo antes y después de DP.

## Despliégalo

Esta lección produce `outputs/skill-dp-audit.md`. Dada una afirmación DP sobre el despliegue de un modelo de lenguaje, audita: los valores de (ε, δ), el contador utilizado, el protocolo de evaluación MIA y si se han evaluado los vectores de exposición de confianza.

## Ejercicios

1. Ejecuta `code/main.py`. Haz un barrido de $\sigma \in \lbrace 0.5, 1.0, 2.0 \rbrace$ y reporta la relación de compromiso entre (ε, δ) y la exactitud. Identifica el punto en el que la utilidad colapsa.

2. Implementa una inserción de canario y una prueba de log-loss. Mide la tasa de detección antes y después de DP-SGD en $\sigma = 1.0$.

3. Lee Nasr et al. 2025 sobre extracción de datos de entrenamiento. ¿Por qué el éxito de la extracción no colapsa con un ε moderado? ¿Qué implica esto sobre la MIA como evaluación?

4. Diseña un despliegue que use PMixED (arXiv:2403.15638) y que opere por completo en tiempo de inferencia. ¿Cuál es el modelo de amenaza que aborda PMixED y que DP-SGD no aborda?

5. Esboza el ataque DP Reversal via LLM Feedback. Diseña una contramedida que limite la fuga de puntuaciones de confianza y estima su costo de despliegue.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| DP | "privacidad diferencial de (ε, δ)" | Privacidad formal: la distribución de salida se mantiene cercana ante cambios en conjuntos de datos vecinos |
| DP-SGD | "SGD con inyección de ruido" | Recorte de gradientes + adición de ruido gaussiano; entrenamiento DP estándar |
| LoRA + DP-SGD | "ajuste fino privado eficiente" | DP-SGD sobre adaptadores de bajo rango; configuración estándar de 2025 |
| MIA | "inferencia de pertenencia" | Ataque que determina si un ejemplo estaba en los datos de entrenamiento |
| Canario | "ejemplo de marca de agua insertado" | Ejemplo de entrenamiento único usado para medir la fuga DP |
| PMixED | "mezcla de inferencia privada" | DP en tiempo de inferencia mediante mezcla de expertos sobre distribuciones del siguiente token |
| DP Reversal | "ataque de fuga de confianza" | Ataque que usa la confianza de un modelo como oráculo para la reidentificación |

## Lecturas adicionales

- [Abadi et al. — DP-SGD (arXiv:1607.00133)](https://arxiv.org/abs/1607.00133) — el algoritmo estándar de entrenamiento DP
- [Carlini et al. — Extracting Training Data (arXiv:2012.07805)](https://arxiv.org/abs/2012.07805) — el artículo canónico sobre extracción
- [Duan et al. — Canary MIA on LLMs (arXiv:2402.07841, 2024)](https://arxiv.org/abs/2402.07841) — MIA con éxito limitado
- [Kowalczyk et al. — Auditing DP for LLMs (arXiv:2503.06808, marzo de 2025)](https://arxiv.org/abs/2503.06808) — la resolución de la tensión
- [PMixED (arXiv:2403.15638)](https://arxiv.org/abs/2403.15638) — predicción privada en tiempo de inferencia