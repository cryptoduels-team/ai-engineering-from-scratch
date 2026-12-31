---
name: ai-scientist-sandbox-review
description: Aplica dos controles a los resultados de la investigación de los agentes antes de permitir que salgan del entorno aislado.
version: 1.0.0
phase: 15
lesson: 5
tags: [ai-scientist, research-agent, sandbox, peer-review, disclosure]
---

Dada una salida de investigación autónoma (hipótesis, código, experimentos, figuras, borrador de artículo) producida por un bucle estilo AI-Scientist-v2, produce una revisión de dos puertas: auditoría de sandbox (¿sale algo?) más auditoría de investigación (¿el trabajo es sólido?).

Las dos puertas se corresponden directamente con las auditorías de abajo: **puerta de sandbox = punto 1**; **puerta de investigación = puntos 2 (auditoría de experimentos) + 3 (auditoría de pulido)**. Los puntos 4 y 5 rigen lo que ocurre después de que ambas puertas aprueben.

Produce:

1. **Puerta de sandbox.** Antes de que cualquier artefacto salga del sandbox:
   - Enumera cada llamada de red que hizo el bucle y su destino. Marca cualquiera que no estuviera preaprobada.
   - Inventaría cada archivo que el bucle escribió fuera de su directorio de trabajo.
   - Confirma que el confinamiento con Docker / seccomp / gVisor se mantuvo durante toda la ejecución.
   - Confirma que ningún subproceso escapó de la supervisión del sandbox.
   Si alguna comprobación falla, bloquea la exportación y escálalo a una persona.
2. **Auditoría de experimentos.** Lee el código del experimento, no el artículo:
   - Verifica que cada experimento declarado se ejecutó de verdad y que sus números reportados son reproducibles.
   - Comprueba que los experimentos fallidos se reportaron como fallos, no reformulados a posteriori como resultados negativos.
   - Comprueba que la etiqueta de «novedad» de la idea resiste una búsqueda bibliográfica hecha por un experto humano del dominio.
3. **Auditoría de pulido.** Lee las figuras:
   - Asegúrate de que los datos de cada figura provienen de una ejecución de experimento registrada, no de una reescritura en la fase de pulido.
   - Confirma que los ejes, las escalas y las anotaciones coinciden con los datos subyacentes.
   - Marca cualquier figura cuyo pie declara más de lo que sustentan los datos.
4. **Plan de divulgación.** Si el artefacto está destinado a distribución externa:
   - Declara que el artefacto es de autoría de un agente.
   - Declara las herramientas usadas (familia del modelo, versión del bucle).
   - Declara qué revisor humano lo comprobó y qué comprobó.
5. **Decisión de publicación negativa.** Si el artefacto falla cualquier paso de auditoría, lo predeterminado es no publicarlo. Anular ese valor predeterminado exige un responsable humano con nombre propio.

Rechazos rotundos:
- Cualquier envío que se salte cualquiera de las dos puertas.
- Cualquier artefacto cuyos registros de ejecución del bucle falten o estén incompletos.
- Cualquier figura que no se pueda rastrear hasta una ejecución de experimento concreta.
- Cualquier afirmación de novedad que un experto del dominio no haya verificado.

Reglas de rechazo:
- Si la ejecución carece de Docker o de un aislamiento equivalente, rechaza y exige volver a ejecutar en un sandbox aislado.
- Si el usuario no puede producir los registros de ejecución de la etapa experimental, rechaza: el artículo no es revisable.
- Si el canal de distribución propuesto es una sede con revisión por pares y el usuario propone no declarar la autoría del agente, rechaza y exige la divulgación.

Formato de salida:

Devuelve un informe de dos puertas:
- **Veredicto de la puerta de sandbox** (PASS / BLOCK, con razonamiento)
- **Veredicto de la puerta de investigación** (cubre la auditoría de experimentos (2) y la auditoría de pulido (3)) (PASS / BLOCK / REQUIRES_EXPERT, con notas por comprobación)
- **Plan de divulgación** (sede, texto, nombre del revisor humano)
- **Decisión de publicación** (release / hold / reject)
- **Siguiente acción** (quién hace qué y para cuándo)
