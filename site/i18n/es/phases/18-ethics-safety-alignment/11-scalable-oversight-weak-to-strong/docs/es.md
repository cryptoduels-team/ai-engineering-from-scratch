# Supervisión escalable y generalización de débil a fuerte

> Burns et al. (OpenAI Superalignment, "Weak-to-Strong Generalization", 2023) propusieron un proxy del problema de superalineación: ajustar finamente un modelo fuerte usando etiquetas producidas por un modelo más débil. Si el modelo fuerte generaliza correctamente a partir de una supervisión débil imperfecta, los métodos actuales de alineación a escala humana podrían extenderse a sistemas superhumanos. La supervisión escalable y la W2SG son complementarias. La supervisión escalable (debate, modelado recursivo de recompensas, descomposición de tareas) aumenta la capacidad efectiva del supervisor para que pueda seguir el ritmo del modelo bajo supervisión. La W2SG garantiza que el modelo fuerte generalice correctamente a partir de la supervisión imperfecta que el supervisor proporcione. Debate Helps W2SG (arXiv:2501.13124, enero de 2025) las combina.

**Tipo:** Aprender
**Lenguajes:** Python (stdlib, simulador de brecha W2SG), TypeScript
**Prerrequisitos:** Fase 18 · 01 (seguimiento de instrucciones), Fase 18 · 10 (AI Control), Fase 09 (fundamentos de RL)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Definir la supervisión escalable y la generalización de débil a fuerte (W2SG) y explicar cómo son complementarias.
- Describir el montaje experimental de Burns et al. 2023: ajustar finamente GPT-4 con etiquetas de GPT-2.
- Explicar la métrica de brecha de rendimiento recuperada (Performance Gap Recovered, PGR) y qué mide.
- Enunciar los tres mecanismos principales de supervisión escalable (debate, modelado recursivo de recompensas, descomposición de tareas) y una fortaleza de cada uno.

## El problema

Todas las técnicas de alineación vistas hasta ahora en la Fase 18 asumen que el supervisor puede evaluar el comportamiento del modelo. Cuando el modelo es superhumano, el supervisor es el eslabón débil. La pregunta de la superalineación: ¿puede un supervisor más débil producir de forma fiable un modelo más fuerte y alineado?

Burns et al. reducen esto a un montaje experimental operacionalizado: supervisar lo fuerte con lo débil y medir cuánta de la capacidad del modelo fuerte sobrevive a la supervisión débil. Esto no es una solución a la superalineación — es un proxy que nos permite medir el progreso.

## El concepto

### W2SG: el montaje experimental de Burns et al.

- Modelo débil: de la clase de GPT-2.
- Modelo fuerte: de la clase de GPT-4.
- Objetivo: el techo del GPT-4 fuerte en la tarea.

Procedimiento:
1. Obtener las predicciones zero-shot del modelo débil en una tarea.
2. Ajustar finamente el modelo fuerte con datos etiquetados por el modelo débil.
3. Medir la exactitud del modelo fuerte tras el ajuste fino.

Líneas base: la exactitud del propio modelo débil y el techo supervisado del modelo fuerte con etiquetas gold (de referencia).

Métrica de brecha: Performance Gap Recovered (PGR) = (ajustado - débil) / (techo - débil). Un PGR de 1.0 significa que la supervisión débil cierra la brecha por completo; un PGR de 0 significa que la supervisión débil no ayudó.

### Hallazgos empíricos de Burns et al.

En las tareas de NLP, de problemas de ajedrez y de modelado de recompensas, el PGR fue consistentemente positivo: el modelo fuerte generalizó más allá de los errores del supervisor débil. El PGR por tarea varió de ~20% a ~80%. El modelo fuerte "entiende" la tarea pretendida a partir de etiquetas imperfectas y la completa con sus priors preentrenados.

Limitaciones que Burns et al. señalan:
- La brecha de débil a fuerte aquí es de capacidad, no de alineación. El modelo débil está alineado; un modelo verdaderamente superhumano podría estar alineado por un humano, pero con una brecha de capacidad mucho mayor.
- La generalización del modelo fuerte puede deberse más a los priors de la tarea que a la recuperación de la intención real (ground truth).
- Extraer el conocimiento latente del modelo fuerte es el verdadero problema; el PGR mide una operacionalización específica.

### Supervisión escalable: tres mecanismos

- **Debate (Irving et al. 2018).** Dos instancias de U argumentan lados opuestos; el juez débil decide. El supuesto: encontrar una respuesta verdadera convincente es más fácil que encontrar una respuesta falsa convincente. El trabajo reciente de 2024-2025 (Khan et al., Michael et al.) muestra que el debate a veces ayuda y a veces no, y que si ayuda depende de la estructura de la tarea.
- **Modelado recursivo de recompensas (Leike et al. 2018).** U ayuda al humano a entrenar el modelo de recompensas para U+1. La capacidad efectiva del supervisor crece junto con la del modelo.
- **Descomposición de tareas (Christiano, Shlegeris, Amodei 2018).** Descomponer una tarea difícil en subtareas que el humano pueda verificar, recursivamente. Supone que la tarea es descomponible.

Cada mecanismo supone algo sobre la estructura de la tarea o sobre la alineación de los componentes intermedios.

### Por qué la supervisión escalable y la W2SG son complementarias

La supervisión escalable aumenta la calidad efectiva de la señal del supervisor.
La W2SG cierra la brecha a partir de la señal imperfecta que el supervisor pueda proporcionar.

Lang et al. — Debate Helps Weak-to-Strong Generalization (arXiv:2501.13124) las combina: un protocolo de debate proporciona mejores etiquetas débiles, y el modelo fuerte se entrena con esas etiquetas. Se reportan ganancias de PGR en tareas de NLP.

### El drama organizacional

El equipo de Superalignment de OpenAI se disolvió en mayo de 2024 tras la salida de Jan Leike hacia Anthropic. La agenda (supervisión escalable, W2SG, investigación automatizada de alineación) continuó en Anthropic y en laboratorios académicos — MATS (Lección 28), Redwood (Lección 10), Apollo (Lección 8), METR (Lección 28). La estructura organizacional cambió; las preguntas de investigación no.

### Dónde encaja esto en la Fase 18

Las lecciones 6-10 describen la amenaza y el paradigma defensivo bajo el supuesto de que U no es fiable. La lección 11 es el paradigma ofensivo: hacer que el supervisor sea lo bastante fuerte para verificar la alineación de U. Las lecciones 12-16 pasan luego a las herramientas prácticas de la evaluación adversarial.

```figure
scalable-oversight
```

## Utilízalo

`code/main.py` simula un ajuste fino W2SG sobre una tarea sintética. El etiquetador débil tiene un 70% de exactitud con errores estructurados; el modelo fuerte tiene un techo del 95% sobre etiquetas gold. Ajustas finamente el modelo fuerte con etiquetas débiles, mides el PGR y lo comparas con fuerte-sobre-gold y débil-solo.

## Entrégalo

Esta lección produce `outputs/skill-w2sg-pgr.md`. Dada una descripción de un montaje de supervisión, identifica el supervisor débil, el modelo fuerte, la calidad de la supervisión, y calcula (o solicita) el PGR. Indica si la afirmación es "el débil puede supervisar al fuerte" o "el débil + un mecanismo de supervisión pueden supervisar al fuerte".

## Ejercicios

1. Ejecuta `code/main.py`. Reporta el PGR para weak_accuracy = 0.60, 0.70, 0.80. Explica la forma de la curva del PGR.

2. Modifica el etiquetador débil para que tenga un error estructurado (p. ej., siempre equivocado en una clase específica de entradas). ¿Aumenta el PGR, disminuye o se mantiene igual? Explica.

3. Lee la Sección 4.3 de Burns et al. 2023 (tareas de NLP). Reproduce la intuición de la "confidence auxiliary loss" (pérdida auxiliar de confianza): cuando el modelo fuerte muestra más confianza que las etiquetas débiles, ¿quién gana?

4. Diseña un protocolo de supervisión escalable que combine debate y descomposición de tareas para una tarea de ingeniería de software. Nombra un modo de fallo de cada componente y explica cómo la combinación aborda o deja de abordar cada uno.

5. Articula qué falsaría la afirmación de que "la generalización de débil a fuerte es una vía viable hacia la superalineación". Sé específico sobre la firma empírica que necesitarías observar.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| Supervisión escalable | "hacer el supervisor más fuerte" | Mecanismos que aumentan la capacidad de un supervisor para evaluar un modelo más capaz |
| W2SG | "el débil supervisa al fuerte" | Ajustar finamente un modelo fuerte con etiquetas débiles y medir la capacidad recuperada |
| PGR | "brecha de rendimiento recuperada" | (ajustado - débil) / (techo - débil); 1.0 = cerrada por completo, 0 = sin ayuda |
| Debate | "dos instancias de U discuten" | Mecanismo de supervisión escalable en el que un juez débil elige entre dos defensores U |
| RRM | "modelado recursivo de recompensas" | U ayuda a entrenar el modelo de recompensas para U+1; la capacidad del supervisor sigue a U |
| Descomposición de tareas | "subtareas que el humano verifica" | Dividir una tarea difícil en subtareas que el humano pueda verificar, recursivamente |
| Superalignment | "alinear IA superhumana" | La agenda de investigación que se ocupa de alinear modelos que el humano no puede evaluar directamente |

## Lecturas adicionales

- [Burns et al. — Weak-to-Strong Generalization (OpenAI 2023)](https://openai.com/index/weak-to-strong-generalization/) — el artículo de W2SG
- [Irving, Christiano, Amodei — AI safety via debate (arXiv:1805.00899)](https://arxiv.org/abs/1805.00899) — el mecanismo de debate
- [Leike et al. — Scalable agent alignment via reward modeling (arXiv:1811.07871)](https://arxiv.org/abs/1811.07871) — modelado recursivo de recompensas
- [Khan et al. — Debating with More Persuasive LLMs Leads to More Truthful Answers (arXiv:2402.06782)](https://arxiv.org/abs/2402.06782) — estudio empírico de 2024 del debate con debatientes más fuertes
- [Lang et al. — Debate Helps Weak-to-Strong Generalization (arXiv:2501.13124)](https://arxiv.org/abs/2501.13124) — la combinación de debate + W2SG (2025)