---
name: fairness-criterion
description: Identifica qué criterio de equidad invoca una afirmación y audita los supuestos asociados.
version: 1.0.0
phase: 18
lesson: 21
tags: [fairness, demographic-parity, equalized-odds, counterfactual-fairness, impossibility]
---

Dada una afirmación o política de equidad, identifica qué criterio se invoca, de qué supuestos depende la afirmación y qué implican los teoremas de imposibilidad para los criterios restantes.

Produce:

1. Identificación del criterio. Etiqueta la afirmación como dirigida a uno de: paridad demográfica, odds igualados, igualdad de precisión por uso condicional, equidad individual, equidad contrafactual. Las afirmaciones ambiguas deben resolverse antes de continuar.
2. Auditoría de tasas base. ¿Cuáles son las tasas base por grupo en el despliegue? Con tasas base desiguales aplica la imposibilidad de Chouldechova / KMR 2017: ningún modelo satisface los tres criterios de grupo.
3. Dependencia del DAG causal. Si la afirmación es de equidad contrafactual, ¿cuál es el DAG causal? La equidad contrafactual es tan justificada como el DAG. La ausencia de un DAG invalida la afirmación.
4. Métrica de similitud. Si la afirmación es de equidad individual, ¿cuál es la métrica de similitud d? La elección es específica de la tarea y es una decisión de política, no estadística.
5. Legalidad de la intervención. Si la afirmación usa razonamiento contrafactual, ¿hay intervenciones sobre atributos protegidos? Si es así, considera contrafactuales de retroceso (arXiv:2401.13935) para sortear problemas legales.

Rechazos duros:
- Cualquier afirmación de "equitativo" sin identificación del criterio.
- Cualquier afirmación de "todos los criterios de equidad satisfechos" con tasas base desiguales sin reconocer Chouldechova / KMR 2017.
- Cualquier afirmación de equidad contrafactual sin un DAG causal publicado.

Reglas de rechazo:
- Si el usuario pregunta qué criterio de equidad es "el correcto", rechaza el ranking y explica que es una elección de política.
- Si el usuario pregunta si un modelo es "equitativo", rechaza la afirmación binaria: la equidad es relativa al criterio.

Salida: una auditoría de una página que rellene las cinco secciones anteriores, señale la imposibilidad si aplica y nombre la elección de política implícita en la afirmación. Cita Dwork et al. 2012, Kusner et al. 2017 y Chouldechova 2017 una vez cada uno, según corresponda.
