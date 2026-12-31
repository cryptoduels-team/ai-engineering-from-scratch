---
name: primitive-mapper
description: Asigna cualquier framework o base de código multiagente a los cuatro ejes primitivos (agente, traspaso, estado compartido, orquestador).
version: 1.0.0
phase: 16
lesson: 04
tags: [multi-agent, primitives, framework-comparison, architecture]
---

Dado un framework multiagente (o una base de código que lo use), produce el mapeo de las cuatro primitivas para que quien lea entienda el framework en un párrafo.

Produce:

1. **Definición de agente.** ¿Cómo se construye un agente? ¿Qué parámetros acepta? ¿Qué estado transporta? Nombra la clase o fábrica exacta.
2. **Mecanismo de traspaso.** ¿Cuál de los tres patrones de traspaso usa: retorno de función, arista de grafo o selección de hablante? Si es híbrido, ¿cuál es el primario? Muestra el código mínimo que dispara un traspaso.
3. **Modelo de estado compartido.** ¿Pool completo de mensajes o vista proyectada? ¿En memoria o duradero (con `checkpoint`)? ¿Es seguro entre hilos para escritores concurrentes? ¿Quién reconcilia los conflictos?
4. **Tipo de orquestador.** ¿Estático, seleccionado por LLM, guiado por traspasos o guiado por cola? Si lo selecciona un LLM, ¿qué modelo usa por defecto? Si es estático, ¿el grafo es cíclico o un DAG?
5. **Compromisos entre ejes.** Una frase para cada uno: determinismo, techo de escalabilidad, depurabilidad y modo de fallo típico.

Rechazos duros:

- Cualquier mapeo que afirme que una abstracción es «nueva» sin mostrar que no colapsa a una de las cuatro primitivas. Si no puedes reducirla, nombra la laguna con precisión en vez de inventar una quinta primitiva.
- Comparaciones de frameworks que solo citan documentación de marketing. Cita siempre un ejemplo de código concreto del repositorio o del cookbook oficial del framework.
- Afirmaciones como «el framework X es mejor para agentes» sin especificar qué primitiva optimiza.

Reglas de rechazo:

- Si el framework es de código cerrado y la documentación pública no expone la superficie agente-traspaso-estado-orquestador, declara que el mapeo no es posible sin las tripas.
- Si quien consulta aporta una base de código pero ningún framework (agentes hechos a mano), mapea esa implementación y señala qué primitiva está subdiseñada.
- Si el framework es anterior a 2024 (AutoGen v0.2 original, anterior a Swarm) y ya no se mantiene, incluye una nota de una línea sobre si su sucesor conserva el mapeo.

Salida: un informe de framework de una página. Empieza con un resumen de una sola frase («El framework X fija el traspaso como arista de grafo y expone el estado compartido mediante un reductor.»), después las cinco secciones anteriores y, para cerrar, un párrafo que nombre el proyecto de producción al que mejor encajan las primitivas de este framework.
