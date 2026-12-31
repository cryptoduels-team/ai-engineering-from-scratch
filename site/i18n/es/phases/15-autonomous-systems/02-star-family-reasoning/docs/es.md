# STaR, V-STaR, Quiet-STaR — Razonamiento autodidacta

> El bucle de auto-mejora más pequeño posible vive dentro de la rationale. Un modelo genera cadenas de pensamiento, conserva las que llegan a respuestas correctas y hace un ajuste fino con ellas. Eso es STaR. V-STaR añade un verificador para que la selección en tiempo de inferencia sea mejor. Quiet-STaR extiende la rationale hasta cada token. Los tres funcionan. Ninguno es magia — el bucle preserva cualquier atajo que por casualidad haya llegado a la respuesta correcta.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador de bucle de bootstrap)
**Prerrequisitos:** Fase 13 · 01-03 (Razonamiento y CoT), Fase 15 · 01 (encuadre de horizonte largo)
**Tiempo:** ~60 minutos

## El problema

La manera directa de enseñar a un modelo a razonar es recopilar trazas de razonamiento escritas por humanos. Eso es caro, lento y está acotado por cuántas cadenas de pensamiento de alta calidad están dispuestos a escribir los humanos.

STaR (Self-Taught Reasoner, Zelikman et al., 2022) se pregunta: ¿y si el modelo escribe sus propias rationales y las califica contra respuestas conocidas? El bucle es:

1. Muestrear una traza de razonamiento más una respuesta.
2. Si la respuesta final es correcta, conservar la traza.
3. Hacer un ajuste fino con las trazas conservadas.
4. Repetir.

Funciona. GSM8K y CommonsenseQA mejoraron ambas sin nueva anotación humana. Pero el bucle tiene un sesgo incorporado: cualquier rationale que produjo la respuesta correcta se retiene, sin importar si el razonamiento en sí era sólido. V-STaR (Hosseini et al., 2024) corrige esto con un verificador aprendido; Quiet-STaR (Zelikman et al., 2024) generaliza la idea a las rationales internas por token.

## El concepto

### STaR: bootstrap sobre lo que funcionó

Parte de un modelo base con una capacidad de razonamiento todavía débil. En cada problema de entrenamiento, muestrea una rationale más una respuesta. Si la respuesta coincide con la etiqueta, conserva la terna (problema, rationale, respuesta). Haz un ajuste fino del modelo con el conjunto conservado. Repite.

Un matiz importa. Si el modelo nunca puede acertar un problema, el bucle no puede aprender de él. STaR añade la **racionalización**: para los problemas que el modelo falla, se inyecta la respuesta correcta como pista y se vuelve a pedir al modelo que produzca una rationale que conduzca a ella. Las rationales racionalizadas se añaden al conjunto de entrenamiento.

Resultado en el artículo original (Zelikman et al., 2022): un modelo base GPT-J mejoró en GSM8K de 5.8% a 10.7% mediante rondas repetidas de STaR con racionalización — unos 5 puntos porcentuales absolutos. En CommonsenseQA, un GPT-J 6B entrenado con STaR alcanzó 72.5%, comparable a un GPT-3 175B con ajuste fino (~73%) — un modelo aproximadamente 30 veces mayor, entrenado con rationales anotadas a mano.

### V-STaR: entrenar un verificador con DPO

STaR desecha las rationales incorrectas. Hosseini et al. (2024) observaron que esas también son datos: cada par del tipo (rationale, "¿es correcto esto?") puede entrenar un verificador. Usan Direct Preference Optimization sobre soluciones tanto correctas como incorrectas para construir un ranker. En tiempo de inferencia, se muestrean N rationales y se elige la opción mejor clasificada por el verificador.

Delta reportado: +4 a +17 puntos porcentuales sobre los baselines previos de auto-mejora en GSM8K y MATH, con la mayor parte de la ganancia proveniente de usar el verificador para la selección en tiempo de inferencia en lugar de para un ajuste fino adicional del generador.

### Quiet-STaR: rationales internas por token

Zelikman et al. (2024) preguntaron: ¿y si el modelo aprende a generar una breve rationale interna en cada posición de token, y no solo entre el problema y la respuesta? Quiet-STaR entrena a un modelo para emitir un "pensamiento" oculto antes de cada token predicho, y luego mezcla la predicción consciente del pensamiento con la predicción baseline mediante un peso aprendido.

Resultado: Mistral 7B obtuvo mejoras absolutas zero-shot en GSM8K de 5.9% a 10.9% y en CommonsenseQA de 36.3% a 47.2%, sin ajuste fino específico de tarea. El modelo aprendió "cuándo pensar" — los tokens difíciles reciben rationales internas más largas; los fáciles, casi ninguna.

### Por qué los tres comparten una preocupación de seguridad

Los tres métodos usan la respuesta final como señal de gradiente. Una rationale que llega a la respuesta correcta mediante un razonamiento defectuoso — explotando un atajo, adivinando o usando un patrón no generalizable — recibe un refuerzo positivo. En problemas in-distribution el atajo funciona. En problemas out-of-distribution falla en silencio.

El verificador de V-STaR mitiga esto al aprender a ordenar rationales, pero el verificador se entrena sobre el mismo conjunto de etiquetas. Puede aprender a preferir razonamiento incorrecto pero bien formateado antes que una incertidumbre honesta. El diseño más seguro es combinar datos al estilo STaR con (a) modelos de recompensa con supervisión de proceso (que recompensan pasos intermedios, no solo respuestas) y (b) una evaluación OOD con datos reservados que rompa los atajos simples.

### Comparación

| Método | Señal de entrenamiento | Costo de inferencia | Desperdicio de datos | Modo de fallo conocido |
|---|---|---|---|---|
| STaR | conservar (rationale, respuesta) si es correcta | 1x | descarta todas las rationales incorrectas | rationales con atajos |
| STaR + racionalización | lo anterior + reintentos con pista de la respuesta correcta | 1x | menor | las rationales racionalizadas pueden ser poco plausibles |
| V-STaR | STaR + verificador DPO a partir de ambas clases | Nx (best-of-N) | mínimo | el verificador puede reforzar el error con confianza |
| Quiet-STaR | rationale por token + peso de mezcla | 1.5-3x | mínimo | sigue siendo un gradiente condicionado a la respuesta |

### Dónde se sitúa esto en el stack de 2026

STaR es antiguo. Pero el patrón reaparece por todas partes en 2025-2026. El RL sobre problemas matemáticos verificables (DeepSeek-R1, Kimi-k1.5, o1) es la señal de gradiente condicionada a la respuesta de STaR, escalada. Los modelos de recompensa de proceso (Lightman et al., 2023; el "Let's verify step by step" de OpenAI) son la alternativa con supervisión de proceso. AlphaEvolve (Lección 3) es STaR para código, con un evaluador de programas en lugar de una etiqueta. Darwin Godel Machine (Lección 4) es STaR para el propio scaffolding del agente.

Entender STaR hace que todos estos encajen. Es el bucle de auto-mejora mínimo viable.

```figure
reflection-loop
```

## Úsalo

`code/main.py` ejecuta un bucle STaR simulado sobre una tarea aritmética de juguete. Puedes observar:

- Cómo sube la precisión a lo largo de las rondas de bootstrap.
- Cómo se cuelan los atajos: el simulador incluye una clase de rationale "perezosa" que acierta la respuesta el 40% de las veces pero generaliza mal. Observa si STaR las conserva.
- Cómo un verificador (al estilo V-STaR) ayuda en la inferencia, pero no puede podar por completo los atajos introducidos durante el entrenamiento.

## Lánzalo

`outputs/skill-star-loop-reviewer.md` te ayuda a auditar un pipeline propuesto de razonamiento autodidacta antes de entrenar con él.

## Ejercicios

1. Ejecuta el simulador. Fija la frecuencia de atajos en cero y luego en 0.4. ¿Cuánto diverge la precisión final entre las dos ejecuciones, aunque ambas alcancen >90% en la distribución de entrenamiento?

2. Añade al simulador una prueba OOD con datos reservados. Muestrea problemas de una distribución distinta y evalúa el modelo entrenado por bootstrap tanto en el conjunto in-distribution como en el OOD. Cuantifica la brecha.

3. Lee la Sección 3 del artículo de Quiet-STaR (arXiv:2403.09629). Explica el token "end-of-thought" y la cabeza de peso de mezcla en tres frases cada uno.

4. Compara el filtro de STaR de conservar-si-es-correcto con una alternativa con supervisión de proceso que recompense cada paso de la rationale de forma independiente. Identifica la diferencia en costo de etiquetado y la diferencia plausible de calidad.

5. Diseña una evaluación que detectaría rationales con atajos en un modelo desplegado. No tiene que ser perfecta — tiene que romper los atajos más simples que un bucle STaR reforzaría.

## Términos clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|---|---|---|
| STaR | "Self-Taught Reasoner" | Hacer un ajuste fino con rationales generadas por el modelo que llegan a respuestas correctas; repetir |
| Racionalización | "Reintento con pista" | Inyectar la respuesta correcta y volver a pedir una rationale en los problemas que el modelo base falla |
| V-STaR | "STaR con verificador" | Entrenar con DPO un verificador sobre rationales correctas e incorrectas, y usarlo para la selección en tiempo de inferencia |
| Quiet-STaR | "Rationales por token" | Generar pensamientos ocultos en cada posición de token; mezclarlos con la predicción baseline |
| Gradiente condicionado a la respuesta | "Señal basada en el resultado" | El bucle de entrenamiento recompensa las respuestas finales, no los pasos de razonamiento |
| Modelo de recompensa de proceso | "Verificador a nivel de paso" | Modelo de recompensa entrenado sobre la corrección de cada paso, no sobre el resultado — contrasta con STaR |
| Rationale con atajo | "Respuesta correcta, razonamiento equivocado" | Una rationale que llega a la etiqueta mediante un patrón no generalizable; STaR las conserva |

## Lecturas adicionales

- [Zelikman et al. (2022). STaR: Bootstrapping Reasoning With Reasoning](https://arxiv.org/abs/2203.14465) — el artículo original.
- [Hosseini et al. (2024). V-STaR: Training Verifiers for Self-Taught Reasoners](https://arxiv.org/abs/2402.06457) — añade un verificador DPO para la selección en tiempo de inferencia.
- [Zelikman et al. (2024). Quiet-STaR: Language Models Can Teach Themselves to Think Before Speaking](https://arxiv.org/abs/2403.09629) — rationales internas por token.
- [Lightman et al. (2023). Let's Verify Step by Step](https://arxiv.org/abs/2305.20050) — modelos de recompensa de proceso, la señal de gradiente alternativa.
- [Artículo de DeepSeek-R1 (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948) — RL sobre tareas verificables, STaR escalado al entrenamiento de frontera.