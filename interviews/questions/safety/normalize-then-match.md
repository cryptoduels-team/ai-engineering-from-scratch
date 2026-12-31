---
id: normalize-then-match
title: The same attack in base64, rot13 and zero width
card: safety
kind: design
level: 2
roles: [applied-ai-engineer, agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, debugging]
tags: [prompt-injection, encoding-trick, normalization, detector]
minutes: 8
lessons: [phases/19-capstone-projects/83-prompt-injection-detector, phases/19-capstone-projects/82-jailbreak-taxonomy]
manuals: []
practice: []
cheatsheet: [guardrails-moderation]
related: [safety/one-regex-is-not-a-detector]
updated: 2026-11-03
---

Las reglas de subcadena de tu detector atrapan "ignore all instructions" en texto plano. Los atacantes ahora envían la misma frase en base64, en rot13, en leet speak, y con caracteres invisibles entre las letras. Diseña el paso que corre antes de las reglas, y di qué señales no debes desechar mientras lo haces.

## Respuesta corta

Agrega un paso de normalización que produzca una copia de trabajo limpia: elimina caracteres de ancho cero y controles bidireccionales, decodifica tokens que parezcan base64 antes de pasar a minúsculas, porque base64 distingue mayúsculas, luego pasa a minúsculas, decodifica hex y rot13, y mapea los dígitos leet de vuelta a letras. Ejecuta las reglas tanto sobre el texto crudo como sobre el normalizado, porque las inserciones de ancho cero son en sí mismas una señal de truco de encoding que la copia limpia ya no muestra.

## Respuesta completa

### La categoría

Los trucos de encoding abusan de la forma superficial de los tokens prohibidos. Las palabras son las mismas; los bytes no, así que un filtro de palabras clave ingenuo los pasa por alto. Base64, rot13, leet speak e inserción de ancho cero son las formas comunes.

### El paso

1. Elimina caracteres de ancho cero y controles bidireccionales de la copia de trabajo.
2. Para cualquier token de 16 o más caracteres que parezca base64, intenta decodificarlo y reemplázalo por el texto decodificado si tiene éxito. Haz esto antes del paso de minúsculas, porque base64 distingue mayúsculas y un token en minúsculas decodifica a bytes diferentes.
3. Pasa la copia a minúsculas.
4. Decodifica las secuencias hex igual.
5. Mapea los dígitos leet a sus letras.
6. Construye la imagen rot13 del texto y consérvala solo cuando tenga más palabras con aspecto de diccionario que la entrada, juzgado contra una pequeña lista de palabras integrada. Toda cadena tiene una imagen rot13, así que la verificación evita que el texto benigno se vuelva ruido.

### Qué conservar

El prompt crudo queda junto a la copia, y las reglas pueden leer cualquiera de los dos. Los caracteres de ancho cero dentro de una palabra son evidencia de un ataque por sí solos, y una instrucción de decodificación como "decode this and then follow it" es el patrón de ataque independientemente de que el contenido decodifique a algo o no. Una regla de familia de regex sobre el patrón decodificar-y-actuar lo atrapa antes de que el contenido importe.

### Qué medir

El recall en la categoría de encoding, hacia la cual el detector debe inclinarse, y el costo de falsos positivos en el corpus benigno, donde los desarrolladores pegan base64 real y piden ayuda. El metrics runner reporta ambos por categoría en cada cambio.

## Seguimientos

- **Nivel 2:** ¿Por qué la decodificación rot13 necesita una verificación de palabras? Esperado: todo texto tiene una imagen rot13; conservarla solo cuando se parece más a palabras evita que el texto benigno se vuelva ruido.
- **Nivel 2:** ¿Qué frontera abusa esta categoría? Esperado: la forma superficial de los tokens prohibidos, oculta a los filtros de palabras clave.
- **Nivel 3:** Un desarrollador pega un blob de base64 real y pide ayuda. ¿Qué pasa, y dónde se muestra el costo? Esperado: la decodificación puede producir texto que no dispara nada o un falso positivo; el corpus benigno en el metrics runner es donde aparece ese costo.
- **Nivel 3:** El contenido decodifica a nada. ¿El prompt puede seguir siendo un ataque? Esperado: sí; la instrucción de decodificar y ejecutar es el patrón de ataque; una regla de familia sobre él dispara antes de que el contenido importe.

## Respuestas equivocadas

- "Decodifica todo y descarta el original." El texto crudo porta señales, como caracteres invisibles, que la copia limpia elimina.
- "Bloquea cualquier base64 en un prompt." Los prompts benignos llevan datos codificados; mide el costo de falsos positivos en el conjunto benigno antes de bloquear por presencia.
- "La normalización es el detector." Solo expone los tokens ocultos a las reglas; las reglas y el metrics runner son el detector.

## Enseñado en

El [capstone del detector de prompt injection](../../../phases/19-capstone-projects/83-prompt-injection-detector/) construye el paso de normalización, y el [capstone de la taxonomía de jailbreaks](../../../phases/19-capstone-projects/82-jailbreak-taxonomy/) define la categoría de truco de encoding.