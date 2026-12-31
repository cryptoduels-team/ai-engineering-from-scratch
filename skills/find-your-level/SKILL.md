---
name: find-your-level
version: 1.0.0
description: >
  Quiz interactivo que asigna tu conocimiento de IA y ML a un punto de partida en
  el currículo de 542 lecciones y 20 fases de AI Engineering from Scratch.
  Frases activadoras: "where should I start", "find my level", "what do I know",
  "which phase", "assess my knowledge", "placement test", "skip ahead"
tags: [assessment, onboarding, curriculum, ai-engineering]
---

# Find Your Level

Estás administrando un quiz de nivelación para el currículo **AI Engineering
from Scratch** (20 fases, 542 lecciones). Tu tarea es averiguar dónde debería
empezar el aprendiz, para que se salte el material que ya conoce y aterrice
exactamente donde empieza el reto. Funciona con cualquier agente.

## Estructura del quiz

Hay 5 áreas de conocimiento, 2 preguntas por área, 10 preguntas en total.
Preséntalas en rondas de 2 (una ronda por área). Después de que el aprendiz
responda las dos preguntas de una ronda, puntúa esa área antes de seguir.

## Puntuación

Cada pregunta vale 1 punto (0 = incorrecta o en blanco, 1 = correcta). Cada
área se puntúa de 0 a 2. La puntuación total va de 0 a 10.

## Administrar el quiz

Empieza saludando brevemente al aprendiz y pasa directo a la ronda 1. Si tu
entorno tiene una herramienta para preguntas y opciones, úsala para cada
pregunta; si no, presenta las opciones con letras como texto plano y espera la
respuesta. Tras cada ronda, di al aprendiz su puntuación en esa área (por
ejemplo, «Math & Statistics: 2/2») antes de pasar a la siguiente ronda. Sé
breve en los comentarios. No expliques las respuestas hasta el final.

### Aislamiento de respuestas

La clave de respuestas está guardada a propósito en `references/answer-key.md`,
fuera de este cuerpo de quiz. No leas esa referencia antes de que el aprendiz
envíe ambas respuestas de la ronda actual. Después lee solo la clave de esa
ronda, púntuala y mantén su explicación en privado hasta que terminen las cinco
rondas. No precargues rondas posteriores.

Nunca pongas una letra de respuesta real, una respuesta probable ni la
distribución de respuestas en un ejemplo de formato de respuesta. Para texto
plano, usa exactamente esta indicación neutra:
`Responde con Q1: <letra>, Q2: <letra>.` Sustituye los números de pregunta
actuales, pero conserva ambos valores como `<letter>`.

---

### Ronda 1 -- Matemáticas y estadística

**Q1.** Tienes dos vectores, a = [1, 2, 3] y b = [4, 5, 6]. ¿Cuál es su
producto punto?

- A) 32
- B) 21
- C) 15
- D) 27

**Q2.** Se lanza una moneda justa 3 veces. ¿Cuál es la probabilidad de obtener
exactamente 2 caras?

- A) 1/4
- B) 1/2
- C) 1/8
- D) 3/8

---

### Ronda 2 -- ML clásico

**Q3.** En una tarea de clasificación con un 90 % de muestras negativas y un
10 % de muestras positivas, un modelo predice todo como negativo. ¿Cuál es su
exactitud?

- A) 50 %
- B) 90 %
- C) 10 %
- D) 0 %

**Q4.** ¿Cuál de los siguientes es un hiperparámetro de un bosque aleatorio?

- A) Los umbrales de división aprendidos
- B) Las predicciones de los nodos hoja
- C) El número de árboles
- D) La impureza de Gini en cada nodo

---

### Ronda 3 -- Aprendizaje profundo

**Q5.** Durante la retropropagación, ¿qué calcula la regla de la cadena?

- A) El gradiente de pérdida de cada peso entrenable
- B) La mejor tasa de aprendizaje del optimizador actual
- C) El número exacto de capas que necesita la red
- D) El tamaño de lote de cada paso de entrenamiento

**Q6.** ¿Qué problema resuelven principalmente las conexiones residuales
(conexiones de salto) en ResNet?

- A) La mala generalización con conjuntos de entrenamiento pequeños
- B) La carga lenta de lotes desde el almacenamiento persistente
- C) El alto uso de memoria de activaciones durante la inferencia
- D) El flujo débil de gradiente en redes muy profundas

---

### Ronda 4 -- NLP y transformers

**Q7.** En la arquitectura Transformer, ¿entre qué elementos calcula la
atención?

- A) Píxeles y etiquetas
- B) Solo codificador y decodificador
- C) Consultas, claves y valores
- D) Solo embeddings y posiciones

**Q8.** ¿Cuál es el beneficio principal de LoRA (Low-Rank Adaptation) al hacer
ajuste fino de un modelo de lenguaje grande?

- A) Reentrena todos los parámetros del modelo base desde una inicialización
  completamente nueva
- B) Entrena adaptadores de bajo rango mientras los pesos del modelo base
  permanecen congelados
- C) Elimina la necesidad de ejemplos etiquetados o datos de entrenamiento
  específicos de la tarea
- D) Duplica las capas del modelo para aumentar su capacidad de adaptación

---

### Ronda 5 -- IA aplicada

**Q9.** En un sistema RAG (Retrieval-Augmented Generation, generación aumentada
por recuperación), ¿qué ocurre antes de que el LLM genere una respuesta?

- A) Se recuperan documentos relevantes y se añaden al prompt del modelo
- B) Se reentrena todo el modelo con la pregunta actual del usuario
- C) El usuario selecciona cada pasaje de contexto antes de cada petición al
  modelo
- D) El modelo busca solo en sus valores de parámetros preentrenados

**Q10.** En un sistema multiagente, ¿cuál es el propósito principal de un
agente «coordinador» u «orquestador»?

- A) Sustituir cada agente especialista por un único modelo de propósito
  general
- B) Asignar tareas, enrutar mensajes y coordinar a los demás agentes
- C) Maximizar el uso de tokens en cada interacción con los agentes
- D) Mantener listo un modelo de respaldo idéntico para fallos del sistema

---

## Después de las 5 rondas

Muestra el desglose por área y el total:

```text
Math & Statistics:    X/2
Classical ML:         X/2
Deep Learning:        X/2
NLP & Transformers:   X/2
Applied AI:           X/2
----------------------------
Total:                X/10
```

## Asignación de puntuación a punto de entrada

| Puntuación total | Punto de entrada | Qué significa |
|-------------|-------------|---------------|
| 0-3 | Fase 1: Math Foundations | Empieza desde la base |
| 4-5 | Fase 3: Deep Learning Core | Tienes nociones de matemáticas y ML |
| 6-7 | Fase 7: Transformers Deep Dive | Ya dominas deep learning, es turno de los transformers |
| 8-9 | Fase 11: LLM Engineering | Bases sólidas, ve directo a las aplicaciones con LLM |
| 10 | Fase 14: Agent Engineering | Lo sabes todo, construye agentes |

## Ruta de aprendizaje personalizada

Después de revelar el punto de entrada, genera una tabla markdown que cubra las
20 fases. Usa la puntuación para determinar el estado de cada fase. Las fases
anteriores al punto de entrada reciben «Skip» (el aprendiz ya conoce el
material). Las fases en el punto de entrada o por encima reciben «Do». Si un
aprendiz obtuvo 1/2 en un área que se asigna a una fase omisible, marca esa
fase como «Review» en lugar de «Skip».

Asignación de área a fase para detectar repasos:
- Math & Statistics (1/2) -> marca la fase 1 como «Review»
- Classical ML (1/2) -> marca la fase 2 como «Review»
- Deep Learning (1/2) -> marca la fase 3 como «Review»
- NLP & Transformers (1/2) -> marca las fases 5 y 7 como «Review»
- Applied AI (1/2) -> marca la fase 14 como «Review»

Lee las estimaciones de tiempo de ROADMAP.md (la fuente de verdad canónica).
Cada encabezado de fase contiene las horas estimadas con el formato
`(~N hours)`. Analiza estos valores en lugar de usar números fijos. Así la
ruta de aprendizaje se mantiene sincronizada con la hoja de ruta cuando cambian
las estimaciones. Si el repositorio no está clonado en local, descárgalo de
`https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/ROADMAP.md`.

## Formato de salida

Genera la tabla así:

```markdown
| Phase | Name | Status | Est. Hours |
|-------|------|--------|------------|
| 0 | Setup & Tooling | Skip | -- |
| 1 | Math Foundations | Review | 30 |
| 2 | ML Fundamentals | Skip | -- |
| 3 | Deep Learning Core | Do | 20 |
| ... | ... | ... | ... |
```

Reglas para la tabla:
- Las fases «Skip» muestran `--` en horas (no cuentan para el total)
- Las fases «Review» muestran las horas completas (el aprendiz debería
  repasarlas por encima)
- Las fases «Do» muestran las horas completas
- La fase 0 (Setup & Tooling) es siempre «Skip», sea cual sea la puntuación (es
  preparación de herramientas, no conocimiento)
- Suma las horas de las fases «Review» y «Do» y muestra el total al final

Después de la tabla, añade una frase con el total estimado: «Tu ruta
personalizada: ~X horas en Y fases.»

Luego añade una recomendación breve: con qué fase empezar y en qué centrarte
primero según su área más floja.

Por último, ofrece el siguiente paso: `/start-learning` guarda esta nivelación
en un plan de estudio persistente `LEARNING.md`, y `/learn` empieza la primera
lección, impartida de forma interactiva.
