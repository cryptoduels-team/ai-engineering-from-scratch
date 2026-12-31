# Proyecto final 17 — Tutor de IA personal (adaptable, multimodal, con memoria)

> Khanmigo (Khan Academy), Duolingo Max, Google LearnLM / Gemini for Education, Quizlet Q-Chat y Synthesis Tutor lanzaron tutoría multimodal adaptativa a gran escala en 2026. La forma común es una política socrática (nunca simplemente dar la respuesta), un modelo del estudiante que se actualiza tras cada interacción (al estilo Bayesian knowledge tracing), entrada de voz + texto + matemáticas por foto, recuperación sobre el grafo curricular, planificación con repetición espaciada y filtros de seguridad estrictos para contenido apropiado a la edad. El proyecto final consiste en publicar un tutor específico de una materia (álgebra de K-12 o introducción a Python), ejecutar un estudio de eficacia de dos semanas con 10 estudiantes y superar una auditoría de seguridad de contenido.

**Tipo:** Proyecto final
**Lenguajes:** Python (backend, modelo del estudiante), TypeScript (aplicación web, esqueleto del modelo del estudiante), SQL (grafo curricular vía Postgres + Neo4j)
**Prerrequisitos:** Fase 5 (NLP), Fase 6 (voz), Fase 11 (ingeniería de LLM), Fase 12 (multimodal), Fase 14 (agentes), Fase 17 (infraestructura), Fase 18 (seguridad)
**Fases ejercitadas:** P5 · P6 · P11 · P12 · P14 · P17 · P18
**Tiempo:** 30 horas

## Problema

La tutoría adaptativa solía ser un nicho de investigación en ed-tech. Para 2026 es un producto de consumo. Khanmigo está desplegado en la mayoría de los distritos escolares de EE. UU. Duolingo Max alcanzó decenas de millones de MAU. El LearnLM / Gemini for Education de Google impulsa la tutoría en Google Classroom. Quizlet Q-Chat convive con las flashcards. Synthesis Tutor se hizo viral con tutoría para niños curiosos. Los elementos comunes: entrada multimodal (escribir, hablar, fotografiar ecuaciones), pedagogía socrática (preguntar primero, explicar después), un modelo del estudiante que se actualiza tras cada interacción y seguridad estricta apropiada a la edad.

Construirás uno de estos para una cohorte específica. El estándar de medición es un estudio de eficacia real: puntuaciones de pre-test y post-test durante dos semanas con 10 estudiantes. El bucle de voz debe sentirse natural (sub-stack del proyecto final 03). La memoria debe respetar la privacidad. El filtro de seguridad debe superar un red-team consciente de COPPA para K-12.

## Concepto

Cuatro componentes. **La política del tutor** es un bucle socrático: cuando el estudiante pide la respuesta, la política hace una pregunta orientadora; cuando la acierta, pasa al siguiente concepto; cuando se atasca, ofrece una pista con andamiaje. **El modelo del estudiante** es Bayesian knowledge tracing (o una variante simple) que actualiza la probabilidad de dominio por nodo curricular tras cada interacción. **El grafo curricular** es un Neo4j de conceptos con aristas de prerrequisitos; la política recorre el grafo para elegir el siguiente concepto. **La memoria** es un almacén episódico + semántico (al estilo agentmemory) que guarda interacciones pasadas, errores y preferencias.

La UX es multimodal. Entrada de texto para respuestas escritas. Entrada de voz vía LiveKit + Whisper (reutiliza el proyecto final 03). Entrada de fotos para problemas de matemáticas vía dots.ocr o PaliGemma 2. Salida de voz vía Cartesia Sonic-2. La seguridad usa Llama Guard 4 más un filtro apropiado a la edad (bloquea contenido para adultos, violencia, autolesiones) y una política de retención de memoria consciente de COPPA.

El estudio de eficacia es el entregable. 10 estudiantes, pre-test y post-test, dos semanas. Informa el delta de ganancia de aprendizaje y el intervalo de confianza. Compara contra una línea base no adaptativa (el mismo contenido entregado linealmente sin la política del tutor).

## Arquitectura

```
dispositivo del estudiante
  |
  +-- texto          -> web app
  +-- voz            -> LiveKit Agents (ASR + TTS)
  +-- mates por foto -> dots.ocr / PaliGemma 2
       |
       v
  política del tutor (LangGraph)
       - cabeza de decisión socrática
       - selector del siguiente concepto (recorrido del grafo curricular)
       - andamio de pistas
       - actualización de dominio
       |
       v
  modelo del estudiante (BKT / teoría de respuesta al ítem)
       - probabilidad de dominio por concepto
       - planificador de repetición espaciada (SM-2 o FSRS)
       |
       v
  memoria (al estilo agentmemory)
       - episódica: cada interacción
       - semántica: errores aprendidos, preferencias
       - política de retención: consciente de COPPA / GDPR
       |
       v
  grafo curricular (Neo4j)
       - aristas de prerrequisitos
       - contenido OER adjunto
       |
       v
  seguridad:
    Llama Guard 4 + filtro apropiado a la edad
    acceso a la memoria acotado por el ID del estudiante
```

## Stack

- Elección de materia: álgebra de K-12 o introducción a Python (elige una para ir en profundidad)
- Política del tutor: LangGraph sobre Claude Sonnet 4.7 (con prompt caching)
- Modelo del estudiante: Bayesian knowledge tracing (clásico) o FSRS para el espaciado
- Grafo curricular: Neo4j de conceptos + aristas de prerrequisitos + contenido OER
- Memoria: vector persistente al estilo agentmemory + almacén episódico + semántico
- Voz: LiveKit Agents 1.0 + Cartesia Sonic-2 (reutiliza el sub-stack del proyecto final 03)
- Matemáticas por foto: dots.ocr o PaliGemma 2 para reconocimiento de ecuaciones
- Seguridad: Llama Guard 4 + filtro personalizado apropiado a la edad
- Evaluación: generación de preguntas por nivel de Bloom, arnés de pruebas pre/post, herramientas para el estudio de eficacia

```figure
cf-tutor-loop
```

## Constrúyelo

1. **Grafo curricular.** Construye un Neo4j de 50-150 nodos de conceptos (p. ej., álgebra de K-12 desde la "recta numérica" hasta la "fórmula cuadrática") con aristas de prerrequisitos. Adjunta contenido OER por nodo (Open Textbook, OpenStax).

2. **Modelo del estudiante.** Inicializa Bayesian knowledge tracing con los priors: guess, slip, learn-rate. Actualiza el dominio por concepto tras cada interacción. Persiste por estudiante.

3. **Política del tutor.** LangGraph con nodos: `read_signal` (¿la respuesta del estudiante fue correcta / parcial / atascada?), `select_concept` (recorre el grafo curricular eligiendo el concepto de mayor prioridad), `scaffold` (prompt socrático), `update_mastery`.

4. **Memoria.** Cada interacción se escribe en un almacén episódico. Los errores y las preferencias se promueven a la memoria semántica. Política de retención consciente de COPPA: auto-eliminación tras 1 año, accesible a los padres.

5. **Ruta de voz.** Worker de LiveKit Agents adjunto a la política del tutor. ASR vía Whisper-v3-turbo. TTS vía Cartesia Sonic-2. Con soporte de barge-in (reutiliza la mecánica del proyecto final 03).

6. **Ruta de matemáticas por foto.** Sube o captura una imagen; ejecuta dots.ocr o PaliGemma 2 para reconocer la ecuación; aliméntala al tutor como entrada estructurada.

7. **Seguridad.** Cada salida del modelo pasa por Llama Guard 4 + un filtro apropiado a la edad (bloquea autolesiones, contenido para adultos, violencia). Acceso a la memoria acotado por ID de estudiante; superficie de acceso parental para la eliminación.

8. **Estudio de eficacia.** 10 estudiantes, pre-test (línea base estandarizada de 30 preguntas), dos semanas de interacción con el tutor (3 sesiones/semana), post-test. Compara contra una cohorte de línea base no adaptativa de 10 estudiantes sobre el mismo contenido.

9. **Informes semanales de progreso.** Por estudiante, auto-genera un resumen en PDF de los temas explorados, las trayectorias de dominio y los siguientes pasos recomendados.

## Úsalo

```
learner: "No entiendo por qué 3x + 6 = 12 implica que x = 2"
[signal]   stuck
[concept]  'isolating variables' (prerequisito: addition-subtraction-equality)
[scaffold] "qué número restarías de ambos lados para empezar?"
learner: "6"
[signal]   correct
[mastery]  addition-subtraction-equality: 0.62 -> 0.77
[concept]  continúa 'isolating variables'
[scaffold] "genial. ahora, a cuánto equivale 3x / 3?"
```

## Entrega

`outputs/skill-ai-tutor.md` es el entregable: un tutor adaptativo específico de una materia con entrada multimodal, modelo del estudiante, memoria, seguridad y eficacia medida.

| Peso | Criterio | Cómo se mide |
|:-:|---|---|
| 25 | Delta de ganancia de aprendizaje | Delta pre/post-test en un estudio de dos semanas con 10 estudiantes |
| 20 | Fidelidad socrática | Puntuación de rúbrica sobre muestras de transcripciones |
| 20 | UX multimodal | Coherencia de voz + foto + texto de extremo a extremo |
| 20 | Postura de seguridad + privacidad | Tasa de aprobación de Llama Guard 4 + retención consciente de COPPA |
| 15 | Amplitud curricular y calidad del grafo | Cobertura de conceptos + consistencia del grafo de prerrequisitos |
| **100** | | |

## Ejercicios

1. Ejecuta el estudio de eficacia con y sin el modelo del estudiante adaptativo (orden aleatorio de conceptos). Informa el delta. Lo esperable es que gane el adaptativo, pero el tamaño del efecto es el número interesante.

2. Añade una prueba multimodal: la misma pregunta de concepto entregada como texto, voz y foto. Mide si los estudiantes convergen más rápido con la modalidad que prefieren.

3. Construye un panel para padres: temas practicados, trayectorias de dominio, conceptos próximos, eventos de seguridad (cualquier activación de salvaguardas). Alineado con COPPA.

4. Añade un modo de cambio de idioma: el tutor acepta entrada en español y enseña en español. Mide la cobertura de X-Guard.

5. Estresa la privacidad de la memoria: verifica que el estudiante A no pueda ver los datos del estudiante B ni siquiera mediante un ataque de re-ingesta de un clip de voz. Registra el acceso intentado y lanza una alerta.

## Términos clave

| Término | Lo que la gente dice | Lo que realmente significa |
|------|-----------------|------------------------|
| Política socrática | "Pregunta, no des la respuesta" | El tutor hace una pregunta orientadora en lugar de dar la respuesta |
| Bayesian knowledge tracing | "BKT" | Ecuaciones clásicas del modelo del estudiante para la probabilidad de dominio por concepto |
| FSRS | "Free Spaced Repetition Scheduler" | Planificador de repetición espaciada de 2024, mejor que SM-2 |
| Grafo curricular | "DAG de conceptos" | Neo4j de conceptos con aristas de prerrequisitos |
| Memoria episódica | "Registro por interacción" | Cada interacción almacenada para su recuperación posterior |
| Memoria semántica | "Almacén de patrones aprendidos" | Errores y preferencias compactados promovidos desde la episódica |
| COPPA | "Ley de privacidad infantil" | Ley de EE. UU. que restringe la recopilación de datos de menores de 13 años |

## Lecturas adicionales

- [Khanmigo (Khan Academy)](https://www.khanmigo.ai) — tutor de consumo K-12 de referencia
- [Duolingo Max](https://blog.duolingo.com/duolingo-max/) — tutor de idiomas de referencia
- [Google LearnLM / Gemini for Education](https://blog.google/products-and-platforms/products/education/google-learnlm-gemini-generative-ai/) — modelo de referencia gestionado
- [Quizlet Q-Chat](https://quizlet.com) — referencia alternativa
- [Synthesis Tutor](https://www.synthesis.com) — referencia de startup
- [Algoritmo FSRS](https://github.com/open-spaced-repetition/fsrs4anki) — planificador de repetición espaciada
- [Bayesian Knowledge Tracing](https://en.wikipedia.org/wiki/Bayesian_knowledge_tracing) — clásico del modelado del estudiante
- [LiveKit Agents](https://github.com/livekit/agents) — stack de voz