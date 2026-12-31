---
name: check-understanding
version: 1.0.0
description: Quiz de fase de AI Engineering from Scratch. Actívalo con "quiz me", "test phase", "check my understanding", "do I know phase 3" o `/check-understanding <phase>`.
---

# Check Understanding

Comprueba tu conocimiento de una fase completada del curso AI Engineering
from Scratch.

## Activación

Esta skill se activa cuando el usuario dice cosas como:
- `/check-understanding 3` o `/check-understanding deep-learning`
- «hazme un quiz de la fase 2»
- «evalúa la fase 1»
- «comprueba mi comprensión de transformers»
- «¿sé la fase 3?»
- «¿estoy listo para la siguiente fase?»

## Entrada

Acepta un número de fase (0-19) o un nombre de fase como argumento. Si no se
proporciona argumento, pregunta al usuario sobre qué fase quiere ser evaluado,
enumerando las 20 fases.

## Mapa de fases

Asigna el argumento al directorio de fase correcto bajo `phases/`:

| Entrada | Directorio | Nombre de la fase |
|-------|-----------|------------|
| 0, setup, tooling | `00-setup-and-tooling` | Setup & Tooling |
| 1, math, math-foundations | `01-math-foundations` | Math Foundations |
| 2, ml, ml-fundamentals | `02-ml-fundamentals` | ML Fundamentals |
| 3, deep-learning, dl | `03-deep-learning-core` | Deep Learning Core |
| 4, cv, computer-vision, vision | `04-computer-vision` | Computer Vision |
| 5, nlp | `05-nlp-foundations-to-advanced` | NLP -- Foundations to Advanced |
| 6, speech, audio | `06-speech-and-audio` | Speech & Audio |
| 7, transformers | `07-transformers-deep-dive` | Transformers Deep Dive |
| 8, generative, gen-ai, genai | `08-generative-ai` | Generative AI |
| 9, rl, reinforcement-learning | `09-reinforcement-learning` | Reinforcement Learning |
| 10, llms, llm, llms-from-scratch | `10-llms-from-scratch` | LLMs from Scratch |
| 11, llm-engineering, llm-eng | `11-llm-engineering` | LLM Engineering |
| 12, multimodal | `12-multimodal-ai` | Multimodal AI |
| 13, tools, protocols, mcp | `13-tools-and-protocols` | Tools & Protocols |
| 14, agents, agent-engineering | `14-agent-engineering` | Agent Engineering |
| 15, autonomous | `15-autonomous-systems` | Autonomous Systems |
| 16, multi-agent, swarms | `16-multi-agent-and-swarms` | Multi-Agent & Swarms |
| 17, infrastructure, production, infra | `17-infrastructure-and-production` | Infrastructure & Production |
| 18, ethics, safety, alignment | `18-ethics-safety-alignment` | Ethics, Safety & Alignment |
| 19, capstone, projects | `19-capstone-projects` | Capstone Projects |

## Procedimiento

### Paso 1: resolver la fase

Analiza el argumento. Si es un número, valida que esté entre 0 y 19 inclusive.
Si el número está fuera de rango, dile al usuario: «La fase [N] no existe. Las
fases válidas son 0-19.» y muéstrale la lista completa para que elija. Si es un
nombre o una palabra clave, búscalo en el mapa de fases de arriba. Si la palabra
clave no coincide con ninguna entrada del mapa, dile al usuario: «Fase
desconocida '[keyword]'. Elige de la lista de abajo:» y presenta las 20 fases.
Si no se proporciona argumento, pide al usuario que elija de la lista completa.

### Paso 2: leer el contenido de la fase

Si el repositorio está clonado (existe un directorio `phases/` en el directorio
actual o en uno superior), encuentra todos los directorios de lecciones bajo
`phases/<phase-dir>/` y lee el `docs/en.md` de cada lección. Si no está clonado,
obtén la lista de lecciones de la fase en la sección Contents del README
(descarga `https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/README.md`)
y luego descarga el `docs/en.md` de cada lección desde la misma URL base. Estos
documentos contienen el material didáctico del que generarás las preguntas.

Lee tantos documentos de lección como haga falta para cubrir toda la amplitud de
la fase. Si una fase tiene muchas lecciones (15+), prioriza una muestra
representativa: las primeras, las del medio y las últimas.

### Paso 3: generar 8 preguntas

Crea exactamente 8 preguntas de opción múltiple tomadas del contenido de las
lecciones que acabas de leer:

**Preguntas 1-4: conceptuales (qué/por qué)**
Estas evalúan la comprensión de ideas, definiciones y razonamiento. Ejemplos:
- «¿Cuál es el propósito de X?»
- «¿Por qué ocurre Y cuando Z?»
- «¿Qué afirmación describe mejor la relación entre A y B?»
- «¿Qué problema resuelve X?»

**Preguntas 5-8: prácticas (cómo/construir)**
Estas evalúan conocimiento aplicado y conciencia de implementación. Ejemplos:
- «¿Cómo implementarías X?»
- «¿Qué enfoque resuelve correctamente Y?»
- «¿Cuál es el orden correcto de pasos para construir Z?»
- «Si observas X durante el entrenamiento, ¿qué deberías hacer?»

Cada pregunta debe tener exactamente 4 opciones de respuesta etiquetadas A, B, C
y D. Exactamente una opción es correcta. Las opciones incorrectas deben ser
verosímiles pero claramente incorrectas para quien haya estudiado el material.

Etiqueta cada pregunta con la lección concreta de la que sale (por ejemplo,
«Lección 03: Matrix Transformations»).

### Paso 4: presentar las preguntas de una en una

Usa la herramienta AskUserQuestion (o un prompt interactivo equivalente) para
presentar cada pregunta por separado. Formato:

```text
Pregunta 1/8 (Conceptual) -- de la lección 03: Matrix Transformations

¿Cuál es la interpretación geométrica de un autovalor?

A) El ángulo de rotación que aplica la matriz
B) El factor por el que se escala el autovector durante la transformación
C) El determinante de la matriz de transformación
D) El rango de la matriz después de la transformación
```

Espera la respuesta del usuario antes de pasar a la siguiente pregunta.

### Aislamiento de respuestas

Mantén privadas la opción correcta y la explicación hasta que el aprendiz
responda la pregunta actual. Nunca uses una letra de respuesta real, una
respuesta probable ni la distribución de respuestas generada en una indicación
de formato de respuesta. Cuando haga falta una indicación en texto plano, usa
exactamente: `Responde con una sola letra: <A|B|C|D>.`

### Paso 5: llevar la cuenta y puntuar

Lleva un recuento continuo:
- Total de aciertos sobre 8
- Para cada respuesta incorrecta, anota: el número de pregunta, la respuesta del
  usuario, la respuesta correcta y la lección de la que salía

### Paso 6: mostrar resultados

Tras las 8 preguntas, muestra la puntuación y la calificación:

**7-8 aciertos: dominada**
Si la fase es la 19 (Capstone Projects): «Has dominado la fase 19, la fase
final.» Añade «Enhorabuena, has completado todo el currículo.» solo cuando
puedas verificar que el resto del currículo está hecho (un `LEARNING.md` en el
directorio actual cuya tabla Path muestre las fases 0-18 como Done o Skip); un
solo quiz de fase no prueba la finalización completa.
En los demás casos: «Tienes una base sólida de la fase N. Estás listo para pasar
a la fase N+1: [nombre de la siguiente fase].»

**5-6 aciertos: casi**
«Base sólida. Repasa estas áreas concretas antes de seguir:»
Después enumera las lecciones ligadas a las preguntas falladas.

**3-4 aciertos: en desarrollo**
«Estás construyendo comprensión, pero necesitas repasar algunas lecciones:»
Después enumera cada pregunta fallada con la lección que hay que releer.

**0-2 aciertos: empezar de nuevo**
«Esta fase necesita más tiempo. Recorre las lecciones otra vez desde el
principio, centrándote en:»
Después enumera todos los temas fallados.

### Paso 7: desglose de respuestas incorrectas

Para cada pregunta que el usuario falló, muestra:

```text
Question N: [question text, abbreviated]
Your answer: B
Correct answer: C -- [the correct option text]
Why: [1-2 sentence explanation of why C is correct]
Review: Lesson NN -- [lesson name] (phases/<phase-dir>/NN-<lesson-slug>/docs/en.md)
```

### Paso 8: ¿y ahora qué?

Termina ofreciendo tres opciones:

1. **Repetir este quiz** -- genera un conjunto nuevo de 8 preguntas de la misma
   fase
2. **Probar otra fase** -- elige otra fase que evaluar
3. **Explicar un tema** -- pregunta por cualquier concepto de las preguntas que
   fallaste

Espera la elección del usuario y actúa en consecuencia.

## Reglas

- Evita repetir preguntas en los reintentos hasta agotar el banco de preguntas.
  Cuando se agote, reordena o reformula las preguntas para los reintentos
  siguientes.
- Las preguntas deben basarse directamente en los documentos de las lecciones,
  no en conocimiento general.
- No muestres la respuesta correcta hasta que el usuario responda.
- No incluyas letras de respuesta literales en los ejemplos de cómo debe
  responder el aprendiz; usa `<A|B|C|D>` como marcador.
- Mantén el texto de las preguntas conciso. Dos frases como máximo.
- Las opciones incorrectas deben ser verosímiles. Sin respuestas de broma.
- Si una fase aún no tiene documentos de lección escritos (no se encontraron
  archivos `en.md`), dile al usuario: «La fase N todavía no tiene contenido de
  lecciones. Elige una fase completada para hacer el quiz.»
