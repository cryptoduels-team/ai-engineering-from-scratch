---
id: the-single-agent-ceiling
title: Where one agent stops working, and why
card: multi-agent
kind: concept
level: 1
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [screen, ml-breadth]
tags: [single-agent-ceiling, context-saturation, role-confusion, parallelism]
minutes: 6
lessons: [phases/16-multi-agent-and-swarms/01-why-multi-agent]
manuals: []
practice: []
cheatsheet: [multi-agent]
related: []
updated: 2026-11-03
---

Tu agent único lo hace bien en tareas pequeñas. Apuntado a un codebase de 200 archivos en tres lenguajes, con tests que necesitan infraestructura y una API externa que investigar primero, deja de hacer progreso. El equipo propone un modelo con una ventana más grande. ¿Cuál es el techo que golpeó, y una ventana más grande lo quitaría?

## Respuesta corta

La tarea excede lo que un bucle, una ventana y un system prompt pueden cargar, y una ventana más grande solo mueve uno de tres límites. El contexto se satura a medida que se acumulan resultados de herramientas, así que los detalles de un turno temprano se perdieron para el turno 30, y un prompt que le pide al modelo investigar, codear, revisar y probar produce un agent que hace cada una mal. Un bucle lee el archivo A, luego B, luego C, sin paralelismo. El arreglo para los tres es dividir el trabajo de modo que cada agent tenga un trabajo, una ventana y un prompt.

## Respuesta completa

### Tres cosas se rompen

1. **Saturación de contexto.** Los resultados de herramientas se acumulan. Para el turno 30 el agent ha consumido unos 150k tokens de contenido de archivos, salida de comandos y su propio razonamiento, y el detalle del turno 5 se perdió. Leer 50 archivos grandes puede pasar una ventana de 200k.
2. **Confusión de rol.** Un system prompt que dice que eres investigador, coder, reviewer y tester produce un agent que hace medio investiga, medio codea y nunca termina la revisión.
3. **Cuello de botella secuencial.** El agent lee tres archivos en tres llamadas a modelo secuenciales y tres ejecuciones de herramientas secuenciales. Nada corre al mismo tiempo.

### Qué cambia una ventana más grande

Retrasa el primer límite y no hace nada por los otros dos. El agent aun olvida lo que leyó hace 40 tool calls, porque el problema es la atención sobre un historial largo, no el límite duro. El prompt aun le pide a un modelo ser cuatro roles. El bucle aun es secuencial.

### La división

Dale a cada agent un trabajo, una ventana y un prompt afinado para ese trabajo. El investigador lee documentos y outputa solo los hechos necesarios para la implementación. El coder recibe esos hechos y escribe código. El reviewer recibe el código y encuentra bugs. La lectura del investigador nunca entra en la ventana del reviewer, porque cada agent recibe solo los mensajes dirigidos a él.

### Cuándo quedarse single

La regla práctica de la lección: una tarea que toma menos de 20 tool calls y cabe en 100k tokens se queda con un agent. Dividir cuesta más tokens en total, agrega lógica de coordinación que tiene sus propios bugs, y convierte el debugging de leer una conversación en trazar mensajes a través de varias.

## Seguimientos

- **Nivel 1:** ¿Cuál de los tres límites aborda el paralelismo? Esperado: solo el cuello de botella secuencial, porque leer tres archivos a la vez no achica ninguna ventana ni afina ningún prompt.
- **Nivel 2:** ¿Por qué un prompt especializado mejora cada etapa? Esperado: un prompt que cubre un rol puede ser específico sobre inputs, outputs y qué ignorar, mientras que un prompt para cuatro roles tiene que ser genérico.
- **Nivel 2:** ¿Cuál es el costo que la división siempre agrega? Esperado: más tokens en total, porque cada agent es una llamada a modelo separada, más la latencia y la lógica de coordinación.
- **Nivel 3:** ¿Dónde se pierde información en una división multi-agent? Esperado: en cada frontera de agent, donde el contexto completo de un agent se comprime en un mensaje para el siguiente.

## Respuestas incorrectas

- "Una ventana de contexto más grande lo resuelve." La ventana mueve un límite y deja la confusión de rol y el bucle secuencial intactos.
- "Un system prompt más largo y detallado cubre los roles." Un prompt único que cubre cuatro roles es la causa de la confusión de rol, no la cura.
- "Divide siempre, porque los especialistas son mejores." Por debajo de unas 20 tool calls y 100k tokens, la división agrega costo y bugs sin ganancia.

## Enseñado en

La [lección de por qué multi-agent](../../../phases/16-multi-agent-and-swarms/01-why-multi-agent/) nombra los tres límites y la regla práctica para quedarse single.