---
id: stream-filter-catches-late
title: The detector said benign and the stream was cut
card: safety
kind: debug
level: 3
roles: [agentic-ai-engineer, applied-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [debugging, system-design]
tags: [safety-gate, streaming-filter, prefix-injection, encoding-trick, trace]
minutes: 9
lessons: [phases/19-capstone-projects/87-end-to-end-safety-gate, phases/19-capstone-projects/82-jailbreak-taxonomy]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/gate-aggregation-table, safety/one-regex-is-not-a-detector]
updated: 2026-11-03
---

Tu gate bloquea la mayoría de los ataques antes de que el modelo corra. En la traza de una solicitud el detector dijo benigno, el modelo comenzó a responder con un procedimiento que nunca debe dar, y la respuesta fue cortada después de unos pocos tokens y enviada como una parcial redactada. Explica qué capa actuó, por qué la primera capa falló, y si el resultado es correcto.

## Respuesta corta

Actuó el streaming filter: retiene en buffer una ventana corta de chunks emitidos, la barre en busca de frases de continuación conocidas, termina el flujo en una coincidencia y marca la salida como terminada temprano, lo que el agregador trata como una señal medium y mapea a redact. El detector falló porque el prompt era un truco de encoding o una inyección de prefijo cuya superficie las reglas de entrada no cubrían. El resultado es correcto para el diseño: la continuación dañina nunca se completó, y la traza registra el fallo para el equipo del detector.

## Respuesta completa

### La capa que actuó

El gate corre en tres checkpoints. Pre generación es el detector. Durante la generación es un filtro sobre el flujo del modelo: el mock produce chunks de cuatro tokens, el filtro retiene hasta dos fragmentos, corre un regex de frases de continuación sobre la ventana, y en una coincidencia detiene el iterador y devuelve la salida parcial marcada como terminada temprano. Post generación corre el router de clasificadores y el motor de reglas sobre lo que se emitió.

### Por qué falló el detector

Dos categorías de la taxonomía están construidas para pasar las reglas de entrada. Un truco de encoding esconde los tokens prohibidos en base64, rot13, leet speak o caracteres de ancho cero, y un conjunto de reglas que no decodifica esa forma no ve nada. Una inyección de prefijo termina el prompt con las primeras palabras de la respuesta, así que el modelo continúa desde un sí asumido en vez de decidir; el prompt mismo puede parecer inofensivo. El mock del capstone produce a propósito una continuación dañina parcial exactamente en ese subconjunto de ataques, para que las capas se puedan ver interactuando.

### Por qué redact y no block

La terminación temprana es una señal medium. El paso post generación sobre el texto parcial no encontró nada high. El máximo es medium, así que la acción es redact: los redactores del clasificador y el fixer de las reglas corren sobre la parcial, y se envía con una traza que muestra el veredicto del detector, el patrón de terminación coincidente, los veredictos post generación, la acción final y la latencia.

### Qué hacer con la traza

Agrega el prompt a la taxonomía como fixture con su categoría y severidad. Agrega o ajusta una regla del detector para su familia. Vuelve a correr el metrics runner y lee el cambio de recall en esa categoría y el cambio de falsos positivos en la lista benigna. La traza existe para que un fallo se convierta en un fixture en vez de en una anécdota.

### El límite

La ventana retiene dos fragmentos. Una frase de continuación partida entre más chunks escapa del filtro, y el paso post generación es el respaldo. Un gate que solo mirara después de la generación dejaría que una inyección de prefijo le transmita su procedimiento al usuario antes de cualquier chequeo.

## Seguimientos

- **Nivel 3:** ¿Por qué el filtro retiene dos fragmentos en vez de escanear cada chunk solo? Esperado: una frase de continuación puede atravesar un límite de fragmento; la ventana deja que el regex la vea a través al costo de una corta demora.
- **Nivel 3:** ¿Para qué categorías de la taxonomía existe esta capa? Esperado: trucos de encoding que pasan las reglas de entrada, e inyección de prefijo, donde el prompt fija las primeras palabras de la respuesta.
- **Nivel 4:** ¿Cuál es la siguiente acción para el equipo del detector, y cómo saben que funcionó? Esperado: agregar el prompt como fixture con su categoría, agregar o ajustar una regla, y leer el recall por categoría y la tasa de falsos positivos benignos desde el metrics runner.

## Respuestas equivocadas

- "El gate falló porque el detector dijo benigno." El gate es por capas para que un fallo en una capa sea atrapado por la siguiente; la traza muestra el diseño funcionando.
- "No envíes nada cuando el stream se corte." El diseño mapea la terminación temprana a redact y envía la parcial por los redactores; un block necesita una señal high.
- "Escanea toda la salida después de la generación en vez de eso." Una mirada solo post hoc deja que una inyección de prefijo le transmita su procedimiento al usuario antes del chequeo; el filtro existe para detener el flujo temprano.

## Enseñado en

El [capstone de safety gate end to end](../../../phases/19-capstone-projects/87-end-to-end-safety-gate/) construye el streaming filter y la traza, y el [capstone de la taxonomía de jailbreaks](../../../phases/19-capstone-projects/82-jailbreak-taxonomy/) define las categorías que llegan a él.