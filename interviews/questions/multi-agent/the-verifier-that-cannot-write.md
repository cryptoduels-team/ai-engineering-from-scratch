---
id: the-verifier-that-cannot-write
title: Design the verifier that has no write handle
card: multi-agent
kind: design
level: 3
roles: [agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [verifier, read-only, shared-memory, provenance, verification-channel]
minutes: 12
lessons: [phases/16-multi-agent-and-swarms/13-shared-memory-blackboard]
manuals: []
practice: []
cheatsheet: [multi-agent, agent-failure-modes]
related: [multi-agent/a-number-that-never-existed]
updated: 2026-11-03
---

Estás agregando un agent de revisión a un equipo que comparte una memoria. Un compañero quiere que el verificador arregle directamente las entradas equivocadas, porque ese es el diseño más simple. Especifica el verificador: qué lee, qué puede escribir, a dónde van sus resultados, y de qué puede y no puede proteger. Defiende las restricciones.

## Respuesta corta

El verificador lee la memoria compartida como cualquier otro agent, re-obtiene las fuentes que citan las entradas, y compara. No tiene handle de escritura a la memoria compartida, solo a un canal de verificación separado que lee un humano o un agent de decisión. No puede evitar que se escriba una entrada mala, y puede ser engañado por una entrada que no cita fuente alguna, pero sus veredictos nunca se convierten en un hecho compartido. Un checker que escribe en la memoria es envenenado por la misma memoria que revisa, y entonces sus veredictos llevan el veneno más lejos.

## Respuesta completa

### La especificación

| Aspecto | Regla |
|---|---|
| Lectura | El pool entero, o los topics a los que está suscrito en un blackboard |
| Escritura | Nada en la memoria compartida, solo entradas en su propio canal de verificación |
| Método | Por cada entrada con fuente citada, obtiene la fuente de forma independiente y compara el contenido |
| Salida | Un hallazgo por discrepancia con el id de la entrada y la razón, enrutado a un humano o a un agent de decisión separado |
| Efecto | El verifier no escribe nada al pool. Quien llama puede adjuntar el hallazgo a la entrada como una marca, como hace la demo de la lección, pero el contenido de la entrada no cambia, y una corrección es una entrada nueva que la supersede |

En el código de la lección el verifier regresa una lista de hallazgos y nunca toca el pool. Quien llama decide qué hacer con ellos.

### Por qué ningún handle de escritura

La memoria compartida es la única parte con estado del sistema, y es donde ocurre el envenenamiento. Un verifier que escribe se vuelve un writer más que puede equivocarse. Peor, lee el pool al que escribe, así que un pool envenenado moldea la vista del verifier, y las conclusiones del verifier re-entren al pool como hechos nuevos con la autoridad de una revisión detrás. La separación rompe ese ciclo. El verifier puede ser engañado por una entrada mala, pero sus errores se quedan en su canal.

### Por qué no arreglar entradas en el lugar

Un arreglo in situ destruye la pista de auditoría. La regla de la lección es append-only: una corrección es una entrada nueva que referencia la que supersede. Con el hallazgo del verifier adjunto, el registro muestra que un valor fue escrito, que una revisión discrepó, y qué encontró la revisión. Un lector tres pasos después puede ver la disputa. Una entrada sobreescrita no muestra nada.

### De qué protege, y de qué no

Atrapa una entrada que cita una fuente y no coincide con ella, que es el caso de envenenamiento. No atrapa una entrada sin cita, una entrada cuya fuente está equivocada en sí misma, ni una conclusión equivocada dibujada correctamente a partir de inputs marcados. Para eso necesitas procedencia para que los claims sin cita se ponderen más bajo, diversidad de fuentes, y un agent de decisión que lea los hallazgos.

### Cómo encaja con el resto

La procedencia en cada escritura le da al verifier algo que revisar. El log append-only le da a sus hallazgos un lugar donde adjuntarse. El canal de verificación le da a su salida un lector que no es el pool. Las tres mitigaciones son un solo diseño.

## Seguimientos

- **Nivel 3:** El verifier marca una entrada que el analyst ya usó. ¿Qué le pasa a la entrada del analyst? Esperado: se queda en el log, una entrada nueva puede supersederla con el hallazgo como razón, y el reporte final lleva la retractación.
- **Nivel 3:** ¿Cuántos verifiers despliegas? Esperado: al menos uno, y más si el pool está particionado por topic, con cada verifier suscrito a los topics que puede revisar.
- **Nivel 4:** ¿Cómo mantienes independiente el acceso a fuentes del verifier? Esperado: obtiene desde la ubicación original con sus propias tools, no desde una caché que llenó un writer, si no revisa la entrada contra una copia de sí misma.
- **Nivel 4:** ¿Qué métrica te dice que el verifier está haciendo trabajo útil? Esperado: la proporción de escrituras que son supersesiones y la proporción de entradas marcadas, leídas juntas, con una tasa de marcas al alza como señal temprana de un writer que alucina.

## Respuestas incorrectas

- "Deja que el checker arregle la entrada, ya que tiene la fuente." El arreglo sobreescribe la pista de auditoría y le da al checker un path de escritura que un pool envenenado puede volver contra él.
- "Basta un segundo agent reviewer que lea el pool." Un reviewer que solo lee el pool compara entradas entre sí y hereda los mismos hechos envenenados; el verifier debe re-obtener la fuente.
- "Enruta los hallazgos del verifier al pool para que todos los agents los vean." Los hallazgos entonces se vuelven hechos compartidos, y un hallazgo equivocado envenena el pool de una nueva manera; el hallazgo en el canal de verificación, con llave por id de entrada, es la señal visible, no una entrada nueva en el pool.

## Enseñado en

La [lección de memoria compartida](../../../phases/16-multi-agent-and-swarms/13-shared-memory-blackboard/) especifica el verifier de solo-lectura y su canal separado.