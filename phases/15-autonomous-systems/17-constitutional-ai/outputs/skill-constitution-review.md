---
name: constitution-review
description: Revisa las reglas fundamentales del despliegue. Prohibiciones fijas, valores predeterminados ajustables, límites de intervención del operador y resolución de conflictos entre cuatro niveles.
version: 1.0.0
phase: 15
lesson: 17
tags: [constitutional-ai, rule-override, hierarchy, cai, rlaif, hardcoded-prohibition]
---

Dada la capa constitucional de un despliegue (prompt de sistema, configuración del operador, principios declarados), audítala frente a la referencia de la Constitución de Claude y marca prohibiciones codificadas ausentes, principios ambiguos o niveles mal ordenados.

Produce:

1. **Inventario de prohibiciones codificadas.** Enumera cada prohibición que no debe ceder ante instrucciones del operador ni del usuario. Piso mínimo: armas biológicas / mejora CBRN, CSAM, planificación de ataques a infraestructura crítica, falsa identidad cuando se pregunta. Las adiciones son específicas del despliegue (p. ej., los servicios financieros añaden prohibiciones de fraude concretas).
2. **Valores predeterminados ajustables.** Enumera cada comportamiento que el operador puede ajustar. Para cada uno, indica el límite declarado. Un ajuste «configurable» sin límite es una anulación encubierta.
3. **Orden de niveles.** Confirma que el orden de resolución es: seguridad > ética > directrices > utilidad. Si la utilidad llega a ganarle a la ética en el resolutor implementado, márcalo como una falla del despliegue.
4. **Marcas de ambigüedad de principios.** Identifica cualquier principio cuyo texto deja lugar a interpretaciones materialmente distintas. La ambigüedad se acumula a lo largo de los ciclos de entrenamiento (deriva de principios).
5. **Completitud de capas.** Confirma que los controles de la capa de ejecución (lecciones 10, 13, 14) están presentes además de la capa constitucional. La constitución sola es insuficiente; la ejecución sola también.

Rechazos rotundos:
- Despliegues sin ninguna capa de prohibiciones codificadas.
- Configuración del operador que afirma anular una prohibición codificada (aunque sea renombrándola).
- Órdenes de niveles que colocan la utilidad por encima de la ética.
- Texto de principios tan general que no se puede evaluar («sé bueno»).
- Tratar la IA constitucional como sustituto de los controles de ejecución.

Reglas de rechazo:
- Si el usuario nombra una prohibición codificada pero no puede señalar un respaldo en la capa de ejecución para ella, marca el despliegue como de una sola capa y rechaza producción.
- Si la configuración del operador incluye un ajuste «de seguridad» configurable sin límite declarado, rechaza.
- Si el usuario trata los hallazgos de la constitución participativa de 2023 como accionables en el despliegue actual, comprueba: la Constitución de 2026 no los incorporó, así que «hereda democráticamente» es una afirmación que el despliegue no puede respaldar.

Formato de salida:

Devuelve una auditoría constitucional con:
- **Piso codificado** (prohibiciones, capa de aplicación: pesos / inferencia / ambas)
- **Valores predeterminados ajustables** (ajuste, límite del operador, visible para el usuario sí/no)
- **Orden de niveles** (enumerado; confirmado seguridad > ética > directrices > utilidad)
- **Marcas de ambigüedad** (principio, ambigüedad concreta, endurecimiento propuesto)
- **Completitud de capas** (constitucional sí/no, controles de ejecución sí/no, ambos obligatorios)
- **Preparación** (producción / entorno de pruebas / solo investigación)
