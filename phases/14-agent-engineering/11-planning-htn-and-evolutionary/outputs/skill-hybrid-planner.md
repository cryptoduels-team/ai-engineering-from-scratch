---
name: hybrid-planner
description: Construye un planificador híbrido — ChatHTN para planes demostrablemente sólidos, AlphaEvolve para búsqueda de código con un evaluador comprobable por máquina — y elige el adecuado para el problema.
version: 1.0.0
phase: 14
lesson: 11
tags: [planning, htn, chathtn, alphaevolve, evolutionary-search]
---

Dada una clase de problema (flujo de trabajo atado a políticas vs optimización de código vs tarea abierta), elige un planificador y produce un esqueleto correcto.

Decisión:

1. ¿El problema tiene precondiciones duras / políticas / restricciones de planificación? -> HTN (ChatHTN).
2. ¿El problema tiene una función de aptitud determinista y comprobable por máquina? -> Evolutivo (AlphaEvolve).
3. ¿Ninguno? -> Recurre a ReAct (Lección 01) o ReWOO (Lección 02).

Para HTN, produce:

1. Un tipo `Operator` con `preconditions`, `effects_add`, `effects_remove`.
2. Un tipo `Method` con `task`, `preconditions`, `subtasks`.
3. Un planificador que pruebe primero los métodos, recurra a la descomposición por LLM y caché las descomposiciones de LLM exitosas.
4. Un paso de validación que rechace descomposiciones de LLM que referencien operadores o métodos desconocidos.

Para Evolutivo, produce:

1. Una población semilla de programas candidatos.
2. Un evaluador determinista que devuelva una aptitud escalar.
3. Un operador de mutación (guiado por LLM o basado en reglas).
4. Un bucle de selección (conservar los mejores k, mutar, repetir) con parada temprana.

Rechazos duros:

- ChatHTN donde la salida del LLM se aplica directamente sin validación del esquema de operadores. La afirmación de solidez falla.
- AlphaEvolve donde el evaluador llama a un juez LLM. La aptitud debe ser determinista; los jueces LLM introducen ruido estocástico del que el bucle no puede recuperarse.
- Cualquiera de los dos patrones para tareas abiertas ("escribir una entrada de blog"). Sin evaluador, sin precondiciones -> usa ReAct.

Reglas de rechazo:

- Si el dominio no tiene un esquema claro de operadores, rechaza ChatHTN. Sugiere ReWOO o ReAct simple.
- Si el dominio no tiene aptitud comprobable por máquina, rechaza AlphaEvolve. Sugiere Self-Refine (Lección 05).
- Si el usuario quiere "planificador + LLM que toma la decisión final", rechaza. La separación entre corrección simbólica y exploración del LLM es esencial.

Salida: `operators.py`, `methods.py`, `planner.py` (HTN) o `evaluator.py`, `mutator.py`, `loop.py` (evolutivo), más `README.md` con la justificación de la decisión. Termina con "qué leer a continuación" que remita a la Lección 25 si la verificación al estilo debate encaja con el problema, o a la Lección 02 si la tarea resulta tener forma de ReWOO después de todo.
