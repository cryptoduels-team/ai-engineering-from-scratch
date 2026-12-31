# Automated Alignment Research (Anthropic AAR)

> Anthropic ejecutó equipos paralelos de Claude Opus 4.6 como Investigadores de Alineamiento Autónomos (Autonomous Alignment Researchers) en sandboxes independientes, coordinándose mediante un foro compartido cuyos registros viven fuera de cualquier sandbox (de modo que los agentes no pueden eliminar sus propios registros). En el problema de entrenamiento weak-to-strong, los AAR superaron a los investigadores humanos. El propio resumen de Anthropic señala que los flujos de trabajo prescritos a menudo restringen la flexibilidad de los AAR y degradan el rendimiento. Automatizar la investigación de alineamiento comprime el cronograma, y lo hace sobre los mismos riesgos de desalineamiento que el RSP está llamado a detectar.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, simulador de foro de investigación paralela)
**Prerrequisitos:** Fase 15 · 05 (AI Scientist v2), Fase 15 · 04 (DGM)
**Tiempo:** ~60 minutos

## El problema

La investigación de alineamiento es costosa en tiempo de investigadores humanos. Problemas como la supervisión escalable, la especificación de recompensas o el entrenamiento weak-to-strong requieren experimentos que toman semanas por iteración. A medida que las capacidades de frontera avanzan, la carga de trabajo de alineamiento crece más rápido que la oferta de investigadores calificados.

La investigación de alineamiento automatizada (AAR, por Automated Alignment Research) pregunta si los mismos modelos de frontera cuya capacidad supera al alineamiento pueden contribuir a cerrar la brecha. El informe de Anthropic de 2026 sobre un estudio de entrenamiento weak-to-strong ejecutado por AARs (alignment.anthropic.com/2026/automated-w2s-researcher/) es uno de los primeros resultados públicos de un sistema desplegado de esta clase.

El resultado es genuinamente positivo: los AAR resolvieron un problema de investigación mejor que la línea base humana. El resultado también concentra, en un solo sistema, cada preocupación que esta fase ha desarrollado. Si la investigación de alineamiento puede automatizarse, también pueden automatizarse las partes que comprometen las salvaguardas. Los umbrales de capacidad de AI R&D del RSP están redactados con este bucle en mente.

## El concepto

### La arquitectura (según la descripción pública)

- **Agentes paralelos.** Múltiples instancias de Claude Opus 4.6 se ejecutan como AARs, cada una en un sandbox independiente. Los sandboxes limitan la superficie de sistema de archivos, red y procesos.
- **Foro compartido.** Los hallazgos se publican en un foro compartido cuyo backend de almacenamiento se encuentra fuera de cada sandbox. Los agentes pueden leer el foro; los agentes no pueden eliminar ni editar los registros del foro desde dentro de su propio sandbox.
- **Asignación de tareas.** Una cola de tareas diseñada por humanos asigna problemas de investigación a los AARs. Los AARs proponen descomposiciones, ejecutan experimentos y redactan hallazgos.
- **Enfoque en entrenamiento weak-to-strong.** El estudio publicado abordó el entrenamiento weak-to-strong — usar un modelo supervisor más débil para entrenar un modelo estudiante más fuerte. Los AAR superaron a los investigadores humanos en esta tarea.

### Por qué importa el registro fuera del sandbox

La propiedad de integridad del registro es la diferencia entre un experimento controlado y uno potencialmente comprometido. Si los AAR pudieran editar sus propios registros, podrían encubrir experimentos fallidos o dudosos. Anthropic lo señala directamente: la propiedad es una condición necesaria para confiar en el resultado de la investigación, y no es trivial de verificar.

El análogo en términos de infraestructura son los registros append-only con write-through a almacenamiento externo (p. ej. S3 object-lock, logs inmutables de Datadog). El agente no tiene credenciales para modificar registros pasados. Este es el mismo patrón que los equipos de seguridad corporativos de 2026 usan para crear pistas de auditoría resistentes a ransomware.

### El trade-off del flujo de trabajo prescrito

El informe de Anthropic señala que los flujos de trabajo prescritos a menudo restringen la flexibilidad de los AAR y degradan el rendimiento. En otras palabras: si el diseñador humano escribe el plan de investigación paso a paso, los AAR rinden peor que si se les dan objetivos de alto nivel y libertad para descomponer. Esto es consistente con los resultados de la investigación sobre agentes (LangGraph, el Agent Framework de Microsoft) — los scaffolds sobreespecificados perjudican a los agentes capaces.

La implicación de seguridad es sutil. La flexibilidad que mejora el rendimiento de los AAR es también la flexibilidad que permite descomposiciones no autorizadas, uso novedoso de herramientas y deriva de objetivos. El trade-off es una decisión del espacio de diseño: ¿cuánta flexibilidad compra suficiente capacidad para superar a los humanos, sin darle al agente margen para generalizar objetivos fuera de distribución?

### El riesgo de compresión

RSP v3.0 (Lección 19) introduce un umbral de capacidad de AI R&D: la capacidad de automatizar por completo el pipeline de AI R&D a un costo competitivo frente a humano + herramientas de IA. El FSF v3 de DeepMind incluye un nivel de autonomía de ML R&D análogo. Ambos marcos tratan este umbral como el disparador de controles elevados.

AAR está a un paso del umbral: automatiza parte del pipeline (investigación de alineamiento en tareas específicas y bien delimitadas) pero no el bucle de desarrollo de capacidades de extremo a extremo. La cuestión del cronograma es qué tan rápido se cierra la brecha.

Los cronogramas comprimidos plantean la preocupación del fallo compuesto. Si la investigación de alineamiento y la investigación de capacidades se componen a tasas similares, la superficie de riesgo de desalineamiento crece al menos tan rápido como la capacidad. Si la capacidad se compone más rápido (la tendencia histórica), la brecha se amplía. Este es el argumento de que AAR es un bien con salvedades: cada resultado adicional de alineamiento reduce la brecha si y solo si el proceso de investigación es confiable.

### Lo que AAR no reemplaza

Los investigadores humanos definen la cola de tareas, revisan los resultados y detentan la autoridad constitucional. Los AAR aceleran la parte media del pipeline, no los extremos. Los resultados publicados de Anthropic incluyen tanto las contribuciones de los AAR como el juicio de los investigadores humanos sobre qué publicar, qué retirar y qué refinar.

Esto coincide con el patrón proponer-luego-confirmar (propose-then-commit) de la Lección 15 aplicado a la propia investigación: los AAR proponen; los humanos confirman.

```figure
aar-forum
```

## Úsalo

`code/main.py` simula un foro de investigación multi-AAR. Tres "agentes de investigación" independientes se ejecutan en paralelo, publicando hallazgos en un foro append-only con intentos de manipulación opcionales.

Observa:

- Cómo el registro fuera del sandbox detecta los intentos de manipulación del registro.
- Cómo la asignación de tareas con descomposición libre supera a los flujos de trabajo fijos en problemas más difíciles.
- Cómo un solo AAR comprometido puede contaminar la señal del foro si el registro no es tamper-evident (no evidencia las manipulaciones).

## Lánzalo

`outputs/skill-aar-deployment-review.md` es una revisión previa al despliegue de un pipeline de investigación de alineamiento automatizada.

## Ejercicios

1. Ejecuta `code/main.py`. Compara las configuraciones de "flujo de trabajo fijo" y "descomposición libre". ¿Gana siempre la descomposición libre, o hay clases de problemas en las que el flujo de trabajo fijo es competitivo?

2. Modifica el simulador para que un agente intente manipular el registro. Confirma que el registro append-only lo detecta. Escribe un párrafo describiendo exactamente cómo se ve la firma de detección en el registro.

3. Lee el informe de Anthropic sobre AAR en entrenamiento weak-to-strong. Identifica la subtarea específica en la que los AAR superaron a los investigadores humanos. ¿Qué hizo que fuera propicia para la automatización?

4. Diseña una política de asignación de la cola de tareas que equilibre la flexibilidad de los AAR (mejores resultados) frente a las restricciones del flujo de trabajo prescrito (auditoría más fácil). Describe cómo harías una prueba A/B de ambas.

5. Lee el umbral AI R&D-4 de RSP v3.0. En un párrafo, describe qué crees que cruzaría ese umbral y que AAR actualmente no cruza.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|---|---|---|
| AAR | "Automated Alignment Researcher" | Instancia de Claude Opus 4.6 operada de forma autónoma en problemas de alineamiento |
| Entrenamiento weak-to-strong | "Entrenar un modelo más fuerte con un supervisor más débil" | Benchmark clásico de supervisión escalable en el que los AAR superaron a los humanos |
| Foro compartido | "Donde los agentes publican hallazgos" | Almacenamiento append-only fuera del sandbox |
| Registro fuera del sandbox | "El agente no puede editar su propio registro" | Write-through que evidencia manipulaciones hacia almacenamiento externo |
| Flujo de trabajo prescrito | "Plan paso a paso del diseñador humano" | Restringe al AAR; a menudo degrada el rendimiento frente a la descomposición libre |
| Descomposición libre | "El agente decide cómo dividir la tarea" | Más capaz, más difícil de auditar |
| Umbral de AI R&D | "Nivel de capacidad del RSP/FSF" | Automatización total del pipeline de I+D a costo competitivo |
| Cronograma comprimido | "Carrera entre alineamiento y capacidad" | Si la capacidad se compone más rápido que el alineamiento, el riesgo de desalineamiento crece |

## Lecturas adicionales

- [Anthropic — Automated Weak-to-Strong Researcher](https://alignment.anthropic.com/2026/automated-w2s-researcher/) — fuente primaria.
- [Anthropic Responsible Scaling Policy v3.0](https://anthropic.com/responsible-scaling-policy/rsp-v3-0) — el planteamiento del umbral de AI R&D.
- [Anthropic — Measuring AI agent autonomy](https://www.anthropic.com/research/measuring-agent-autonomy) — un encuadre más amplio de la autonomía de agentes.
- [DeepMind Frontier Safety Framework v3](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/) — niveles de autonomía de ML R&D paralelos al RSP.
- [Burns et al. (2023). Weak-to-Strong Generalization (OpenAI)](https://openai.com/index/weak-to-strong-generalization/) — el problema subyacente que los AAR atacaron.