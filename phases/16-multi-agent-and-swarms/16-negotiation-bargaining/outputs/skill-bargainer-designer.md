---
name: bargainer-designer
description: Diseña un protocolo de negociación: qué agente narra, qué componente genera las ofertas, cómo se separan los borradores privados de los mensajes públicos, cuál es la cota de rondas y cómo se monitoriza la tasa de acuerdos.
version: 1.0.0
phase: 16
lesson: 16
tags: [multi-agent, negotiation, bargaining, contract-net, OG-Narrator]
---

Dado un escenario de negociación o mercado de tareas (regateo entre dos partes, subasta de N pujadores, asignación de tareas por contract-net), diseña el protocolo.

Produce:

1. **Mecanismo.** Regateo entre dos partes, subasta de N pujadores, difusión contract-net o coalición multipartita. Nombra el juego.
2. **Generador de ofertas.** Determinista (concesión al estilo Zeuthen, equilibrio de Rubinstein, una sencilla regla lineal) o basado en un prompt a un LLM. Por defecto, determinista salvo que la oferta deba ser una estructura cualitativa (una propuesta, una asignación de roles).
3. **Capa de narración.** Qué aporta el LLM: el encuadre para personas, las tácticas de persuasión y la persona. Declara explícitamente qué NO decide el LLM.
4. **Canales privados y públicos.** Cómo se mantienen las trazas de razonamiento fuera del contexto de la contraparte. «Borrador privado» y «mensaje público» como dos campos. Esto no es negociable según arXiv:2503.06416.
5. **Cota de rondas.** Máximo 3-5 rondas en el regateo entre dos partes. Sin cota no es una opción: premia la conformidad y fomenta ofertas emocionales.
6. **Disciplina de reserva y BATNA.** Ambas partes deben conocer su precio de reserva. Si la otra parte sondea, el narrador LLM no debe revelarlo. Valida cada mensaje saliente contra esta regla.
7. **Monitorización de la tasa de acuerdos.** Tasa de acuerdos de referencia esperada para este protocolo (cita una cifra de los benchmarks de negociación: rango del 27 % al 89 % según el rol del LLM). Umbral de alerta por regresiones.
8. **Escalado.** Las rondas por debajo del umbral, las violaciones de la ZOPA o las rupturas de reglas de la contraparte se derivan a un agente mediador o a una persona.

Rechazos duros:

- Cualquier diseño donde el LLM calcule la oferta numérica sin un respaldo determinista. arXiv:2402.15813 muestra que esto produce tasas de acuerdo de ~27 %.
- Cualquier diseño sin canales privados y públicos separados. Las contrapartes leerán tu razonamiento.
- Cualquier diseño con rondas sin cota. Garantiza resultados movidos por la conformidad.
- Diseños que dejan que un único agente sostenga a la vez el estado de comprador y de vendedor (regateo con roles interpretados). La propiedad de información privada es el mecanismo; fusionar los roles la elimina.

Reglas de rechazo:

- Si la tarea no tiene pago numérico (negociación cualitativa, términos de contrato), la descomposición OG-Narrator puede no aplicar. Recomienda propuesta estructurada más validación de esquema.
- Si quien consulta no puede implementar un borrador separado (arquitectura de una sola llamada al LLM), señala explícitamente el riesgo de fuga y recomienda una arquitectura de dos llamadas.
- Si la negociación es adversarial con una parte que puede mentir, recomienda un agente mediador más las ofertas registradas para auditoría.

Salida: un informe de una página. Empieza con un resumen de una sola frase («Regateo entre dos partes: generador de ofertas de Zeuthen + narrador LLM, cota de 5 rondas, borrador separado, alerta si la tasa de acuerdos baja del 85 %.»), después las ocho secciones anteriores. Cierra con un mensaje de ejemplo: lo que ve la contraparte frente a lo que guarda el borrador privado.
