---
id: when-not-ml
title: When to say no to a model
card: system-design
kind: concept
level: 1
roles: [applied-ai-engineer, ai-data-engineer, forward-deployed-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, screen]
tags: [problem-framing, baselines, rules-vs-ml]
minutes: 8
lessons: [phases/02-ml-fundamentals/01-what-is-machine-learning, phases/02-ml-fundamentals/19-ml-system-design]
manuals: []
practice: []
cheatsheet: [ml-system-design]
related: [system-design/metric-layers-churn-auc, system-design/design-doc-blocking-review]
updated: 2026-11-03
---

Un product owner le pide a tu equipo "un modelo" para decidir qué tickets de soporte se escalan. Antes de diseñar nada, ¿qué preguntas deciden si esto debería ser un modelo aprendido en absoluto, y qué te haría responder con una regla?

## Respuesta corta

Pregunto si una regla corta ya alcanza el objetivo, si existen etiquetas o se pueden colectar, si alguien actuará sobre la predicción, si los datos en tiempo de decisión portan la señal, y si un error es aceptable. Un modelo pierde cuando unas pocas condiciones se sostienen correctas y se explican solas, cuando no hay etiquetas, o cuando el costo de construir y operar el sistema excede el valor de las mejores decisiones. Un modelo gana cuando la regla creció larga y frágil, porque un modelo aprendido es más fácil de actualizar que una heurística compleja.

## Respuesta completa

### Los casos en contra de un modelo

| Condición | Por qué gana una regla |
|---|---|
| La lógica cabe en unas pocas condiciones y se mantiene correcta | Más barato de correr, probar y explicar |
| No hay etiquetas ni vía práctica de colectarlas | Nada de qué aprender |
| Nadie actúa sobre la predicción | Un mejor puntaje no cambia nada |
| Los datos en tiempo de decisión no contienen la señal | El modelo no puede ver lo que importa |
| Un error es inaceptable y ninguna persona revisa la salida | Un sistema probabilístico se equivocará a veces |
| El sistema cuesta más de lo que valen las mejores decisiones | Retorno negativo |
| El problema cambia más rápido que el reentrenamiento | El modelo está siempre viejo |

Una tabla de búsqueda o un umbral que cubra el 99% de los casos es el sistema correcto, y agregar un modelo sube el costo de mantenimiento por poca ganancia.

### Los casos a favor de un modelo

La guía de reglas citada en la lección de diseño dice no temer lanzar sin machine learning, y también preferir un modelo sobre una heurística compleja. El punto de cruce es cuando la regla tiene muchas ramas, se rompe en casos nuevos, y nadie puede decir por qué decide como decide. Un modelo aprendido se reentrena; una regla larga se reescribe.

### Cómo correría yo el caso de los tickets

1. Pregunta cuál es la decisión de escalamiento, quién la toma, y cuándo existen las características.
2. Construye la regla que el equipo de soporte ya usa, aunque viva en una hoja de cálculo, y mídela.
3. Fija el lift mínimo que un modelo debe mostrar sobre esa regla antes de cualquier entrenamiento.
4. Solo entonces colecta etiquetas y entrena, y compara contra la regla con la misma métrica.

La regla es también el valor predeterminado seguro cuando el servicio del modelo falla, así que se construye primero en cualquier caso.

## Seguimientos

- **Nivel 1:** ¿De dónde vienen las etiquetas para escalamiento de tickets, y cuál es su retraso? Esperado: de decisiones o outcomes de escalamiento pasados, que llegan después de que el ticket se cierra; el retraso fija qué tan fresca puede ser la data de entrenamiento.
- **Nivel 2:** El equipo no tiene historial de escalamiento en absoluto. ¿Qué construyes primero? Esperado: la regla, con registro de la decisión y sus entradas, para que las etiquetas empiecen a acumularse.
- **Nivel 2:** Un regulador exige que toda decisión de escalamiento sea explicable. ¿Qué cambia? Esperado: o mantener la regla o restringir el modelo a formas interpretables como un árbol pequeño o un modelo lineal.

## Respuestas equivocadas

- "Un modelo siempre gana a una regla con suficientes datos." La regla puede ganar cuando las características portan señal débil, y el lift debe medirse, no suponerse.
- "Colecta datos después; lanza primero el modelo." Sin etiquetas no hay nada en qué entrenar ni contra qué evaluar.
- "La línea base heurística es solo un chequeo de cordura." Es la competidora real y el valor predeterminado seguro para fallas.

## Enseñado en

La [introducción a machine learning](../../../phases/02-ml-fundamentals/01-what-is-machine-learning/) da el diagrama de flujo de decisión para cuándo no usar un modelo, y la [lección de diseño de sistemas ML](../../../phases/02-ml-fundamentals/19-ml-system-design/) lista los casos donde gana una regla y fija el lift mínimo.