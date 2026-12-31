# Planificación con HTN y búsqueda evolutiva

> La planificación simbólica cubre los casos en que el plan es demostrablemente correcto. La búsqueda evolutiva de código cubre los casos en que la función de fitness es comprobable por máquina. ChatHTN (2025) y AlphaEvolve (2025) muestran qué desbloquea cada uno al combinarse con un LLM.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 02 (ReWOO y Plan-and-Execute)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Explicar las redes de tareas jerárquicas: tareas, métodos, operadores, precondiciones, efectos.
- Describir el bucle híbrido de ChatHTN — búsqueda simbólica con descomposición de respaldo por LLM.
- Explicar el bucle evolutivo de AlphaEvolve y por qué solo funciona con un evaluador programático.
- Implementar en la stdlib un planificador HTN de juguete y una búsqueda evolutiva de juguete.

## El problema

ReWOO (Lección 02), Plan-and-Execute y ReAct cubren la mayor parte de la planificación de agentes. Dos casos que no cubren bien:

1. **Planes con corrección demostrable.** Planificación de horarios, cálculo de rutas de vuelo, flujos de trabajo de cumplimiento — el plan debe ser correcto por construcción. Un plan fluido generado por LLM que a veces alucina un paso es inaceptable.
2. **Optimizaciones con una función de fitness comprobable por máquina.** Multiplicación de matrices, heurísticas de planificación, pasadas de compilador — el objetivo no es “un plan correcto” sino “el mejor plan”.

La planificación con HTN y AlphaEvolve resuelven esos dos problemas distintos. Ambos usan los LLM como amplificadores, no como reemplazos.

## El concepto

### Redes de tareas jerárquicas (Hierarchical Task Networks)

Una HTN es:

- **Tareas** — compuestas (a descomponer) y primitivas (ejecutables directamente).
- **Métodos** — formas de descomponer una tarea compuesta en subtareas, con precondiciones.
- **Operadores** — acciones primitivas con precondiciones y efectos.
- **Estado** — un conjunto de hechos.

Planificación: dada una tarea objetivo y un estado inicial, encontrar una descomposición en operadores primitivos cuyas precondiciones se satisfagan en secuencia.

Las HTN son anteriores a los LLM y siguen siendo la referencia para planes demostrablemente correctos.

### ChatHTN (Gopalakrishnan et al., 2025)

ChatHTN (arXiv:2505.11814) entrelaza HTN simbólico con consultas al LLM:

1. Intentar descomponer la tarea compuesta actual con los métodos existentes.
2. Si ningún método aplica, preguntar al LLM: “¿cómo descompondrías `task` en el estado `s`?”
3. Traducir la respuesta del LLM a subtareas candidatas.
4. Validar contra el esquema de operadores; rechazar las descomposiciones inválidas.
5. Repetir recursivamente.

La afirmación central del artículo: todo plan producido es demostradamente correcto porque las sugerencias del LLM entran solo como descomposiciones candidatas, nunca como ediciones directas del plan. La capa simbólica es la dueña de la corrección; el LLM amplía la biblioteca de métodos.

El aprendizaje de métodos en línea (OpenReview `gwYEDY9j2x`, trabajo de seguimiento de 2025) añade un mecanismo de aprendizaje que generaliza por regresión las descomposiciones producidas por el LLM — reduciendo la frecuencia de consultas al LLM hasta en un 75%.

### AlphaEvolve (Novikov et al., 2025)

AlphaEvolve (arXiv:2506.13131, DeepMind, junio de 2025) es una bestia distinta: búsqueda evolutiva de código orquestada por un ensemble de Gemini 2.0 Flash/Pro.

Bucle:

1. Empezar con un programa semilla + un evaluador programático (devuelve una puntuación de fitness).
2. Un ensemble de LLMs propone mutaciones.
3. Pasar las mutaciones por el evaluador.
4. Conservar los mejores; volver a mutar.

Resultados publicados:

- Primera mejora sobre Strassen para la multiplicación de matrices complejas 4x4 en 56 años (48 multiplicaciones escalares).
- 0,7% del cómputo de Google recuperado mediante una heurística de planificación de Borg.
- 32% de aceleración de FlashAttention en una carga de trabajo de frontera.

La restricción dura: la función de fitness debe ser comprobable por máquina. La búsqueda evolutiva sobre respuestas en prosa no converge.

### Cuándo usar cada uno

| Clase de problema | Usar | Por qué |
|---------------|-----|-----|
| Planificación con restricciones duras | HTN + ChatHTN | Corrección demostrable |
| Optimización de compiladores | AlphaEvolve | Fitness comprobable por máquina |
| Ejecución de tareas de varios pasos | ReAct / ReWOO | LLM en el bucle, sin garantías formales |
| Mejora de código con tests | AlphaEvolve | Los tests son el evaluador |
| Automatización sujeta a políticas | HTN | Las precondiciones codifican la política |

### Dónde falla este patrón

- **HTN sin operadores.** Sin esquemas de precondición/efecto, la afirmación de corrección se derrumba. El “LLM sugiere la descomposición” de ChatHTN requiere que el esquema rechace los movimientos inválidos.
- **AlphaEvolve sin un evaluador real.** “Preguntar al LLM si el código es mejor” no es una función de fitness. El evaluador debe ser determinista y rápido.
- **Sobreingeniería.** La mayoría de las tareas de agentes no necesita ninguna de las dos. Recurrir primero a ReAct o ReWOO.

```figure
htn-tree-expand
```

## Constrúyelo

`code/main.py` implementa dos juguetes:

- Un planificador HTN con la stdlib, con operadores, métodos, precondiciones, efectos y un `LLMFallback` que entra en acción cuando ningún método coincide con una tarea compuesta. El “LLM” es un descomponedor con guion fijo para que el planificador se ejecute sin conexión.
- Una búsqueda evolutiva con la stdlib sobre programas aritméticos: hacer crecer expresiones cuya salida minimice `|f(x) - target|` sobre un conjunto de tests. El evaluador es determinista.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

La traza muestra el planificador HTN descomponiendo una tarea compuesta (con un respaldo por LLM a mitad del plan) y el bucle evolutivo convergiendo hacia una expresión objetivo.

## Úsalo

- **Planificadores HTN** — `pyhop`, `SHOP3`, o construye el tuyo para la aplicación de políticas específicas del dominio.
- **ChatHTN** — código de investigación; el patrón (simbólico + respaldo por LLM) se traslada limpiamente a cualquier planificador HTN.
- **AlphaEvolve** — artículo de DeepMind; el patrón (ensemble + evaluador) es reproducible. OpenEvolve y forks de código abierto similares están surgiendo.
- **Frameworks de agentes** — ninguno integra todavía HTN ni AlphaEvolve de primera clase. Constrúyelo como subagente o como worker en segundo plano.

## Llévalo a producción

`outputs/skill-hybrid-planner.md` genera un esqueleto de planificador híbrido (HTN o evolutivo) con el rol del LLM explícitamente acotado.

## Ejercicios

1. Extiende el planificador HTN con backtracking: cuando la postcondición de un operador falla en tiempo de ejecución, revierte y prueba el siguiente método.
2. Añade una caché de métodos LLM a ChatHTN: cuando el LLM descompone la tarea `T` en el patrón de estado `P`, guarda el resultado. Vuelve a comprobar primero la biblioteca de métodos en la siguiente llamada.
3. Sustituye el evaluador de la búsqueda evolutiva por una suite de tests real. Evoluciona una función de ordenamiento que pase 20 casos de test; informa de las generaciones hasta la convergencia.
4. Lee las notas de diseño del evaluador de AlphaEvolve. Diseña un evaluador para un dominio que te interese (optimización de consultas SQL, minimización de suites de tests, YAML de despliegue).
5. Combina: usa HTN para descomponer una tarea compuesta en subtareas y luego aplica búsqueda evolutiva al operador primitivo de cada subtarea. ¿Dónde brilla y dónde se convierte en sobreingeniería?

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|-----------------|------------------------|
| HTN | “Planificador jerárquico” | Descomposición de tareas con operadores, precondiciones y efectos |
| Método | “Regla de descomposición” | Forma de dividir una tarea compuesta en subtareas |
| Operador | “Acción primitiva” | Paso concreto con precondición y efecto |
| ChatHTN | “LLM + HTN” | Planificador simbólico que pregunta al LLM cuando ningún método coincide |
| AlphaEvolve | “Búsqueda evolutiva de código” | Un ensemble de LLMs muta el código; un evaluador determinista selecciona |
| Función de fitness | “Evaluador” | Puntuación determinista y comprobable por máquina sobre las salidas |
| Aprendizaje de métodos en línea | “Descomposición LLM cacheada” | Almacenar + generalizar planes del LLM para recortar el coste de consultas |

## Lecturas adicionales

- [Gopalakrishnan et al., ChatHTN (arXiv:2505.11814)](https://arxiv.org/abs/2505.11814) — planificador híbrido simbólico + LLM
- [Novikov et al., AlphaEvolve (arXiv:2506.13131)](https://arxiv.org/abs/2506.13131) — búsqueda evolutiva de código con mutaciones por LLM
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) — cuándo recurrir a un planificador frente a un bucle simple