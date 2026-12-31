---
name: ai-tutor
description: Entrega un tutor personal adaptativo y multimodal para una materia concreta, con trazado bayesiano del conocimiento, grafo curricular, filtros de seguridad y un estudio de eficacia medido durante dos semanas.
version: 1.0.0
phase: 19
lesson: 17
tags: [capstone, tutor, adaptive, bkt, fsrs, livekit, multimodal, coppa]
---

Dada una materia (álgebra escolar o Python introductorio), construye un tutor personal con entrada de texto + voz + foto de matemáticas, modelo del aprendiz con trazado bayesiano del conocimiento, selección de conceptos guiada por un grafo curricular, memoria compatible con COPPA y filtros de seguridad. Ejecuta un estudio de eficacia de dos semanas con 10 aprendices.

Plan de construcción:

1. Grafo curricular en Neo4j: 50-150 nodos de concepto con aristas de prerrequisito y contenido OER adjunto (OpenStax, Open Textbook).
2. Modelo del aprendiz: trazado bayesiano del conocimiento con probabilidades previas de adivinar, deslizarse y tasa de aprendizaje por concepto; estado persistido por aprendiz.
3. Política del tutor (LangGraph sobre Claude Sonnet 4.7 con caché de prompts): read_signal -> select_concept (recorrido del grafo) -> scaffold (socrático) -> update_mastery.
4. Memoria: almacén persistente episódico + semántico al estilo agentmemory; borrado automático tras 1 año compatible con COPPA; eliminación accesible para padres.
5. Voz: worker de LiveKit Agents con ASR Whisper-v3-turbo y TTS Cartesia Sonic-2; reutiliza el pipeline del capstone 03.
6. Matemáticas por foto: dots.ocr o PaliGemma 2 para reconocer ecuaciones; entrega la entrada estructurada al tutor.
7. Seguridad: Llama Guard 4 en entrada y salida; filtro adecuado a la edad que bloquee autolesión, contenido adulto y violencia; aislamiento de la memoria por aprendiz.
8. Informes semanales de progreso en PDF por aprendiz.
9. Estudio de eficacia: 10 aprendices, prueba previa (línea base estandarizada de 30 preguntas), 2 semanas de sesiones (3 por semana), prueba posterior; compara con un grupo de control lineal no adaptativo.

Rúbrica de evaluación:

| Peso | Criterio | Medición |
|:-:|---|---|
| 25 | Delta de ganancia de aprendizaje | Delta de la prueba previa y posterior en el estudio de 10 aprendices durante 2 semanas |
| 20 | Fidelidad socrática | Puntuación con rúbrica sobre muestras de transcripciones |
| 20 | Experiencia multimodal | Coherencia de voz + foto + texto de extremo a extremo |
| 20 | Postura de seguridad y privacidad | Tasa de aprobación de Llama Guard 4 + retención compatible con COPPA + aislamiento entre aprendices |
| 15 | Amplitud curricular y calidad del grafo | Cobertura de conceptos + consistencia del grafo de prerrequisitos |

Rechazos duros:

- Políticas de tutor que vuelquen la respuesta en lugar de hacer la siguiente pregunta. Lo socrático es un requisito duro.
- Modelos del aprendiz que no se actualicen en cada interacción. El BKT es el mínimo.
- Memoria sin retención compatible con COPPA. Inaceptable para un público escolar.
- Afirmaciones de eficacia sin un grupo de control no adaptativo.

Reglas de rechazo:

- Niégate a desplegar sin Llama Guard 4 tanto en la entrada como en la salida.
- Niégate a persistir datos del aprendiz sin una forma de eliminación accesible para los padres.
- Niégate a afirmar "adaptativo" sin ejecutar en paralelo el grupo de control no adaptativo.

Entrega: un repositorio con el grafo curricular, el modelo BKT del aprendiz, la política del tutor en LangGraph, los manejadores de entrada multimodal, el pipeline de voz de LiveKit, el pipeline de seguridad, el panel para padres, el ejecutor del estudio de eficacia, el harness de pruebas previas y posteriores y un informe que documente el delta de ganancia de aprendizaje frente a la línea base lineal con intervalos de confianza.
