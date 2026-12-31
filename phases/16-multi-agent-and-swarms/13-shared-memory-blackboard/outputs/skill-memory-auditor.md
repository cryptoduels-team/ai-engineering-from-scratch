---
name: memory-auditor
description: Audita el diseño de memoria compartida de un sistema multiagente en cuanto a procedencia, versionado, separación del verificador y esquema de proyección. Señala la exposición al envenenamiento de memoria antes de producción.
version: 1.0.0
phase: 16
lesson: 13
tags: [multi-agent, shared-state, blackboard, memory-poisoning, provenance]
---

Dada una base de código o un documento de arquitectura multiagente, audita el diseño de memoria compartida y señala la exposición al envenenamiento de memoria.

Produce:

1. **Topología.** ¿Pool completo de mensajes, blackboard particionado por temas, vista proyectada por agente o híbrido? Nombra la estructura de datos (lista, diccionario, `DataFrame` de pandas, almacén vectorial, tabla SQL). Calcula una cota máxima aproximada de escritores y lectores en régimen estable.
2. **Campos de procedencia.** En cada escritura, ¿registra la entrada el id del escritor, la marca de tiempo, el hash o el texto del prompt, la traza de llamadas a herramientas y el URI de origen o el nombre de la herramienta? Enumera los campos presentes y los ausentes.
3. **Modelo de actualización.** ¿El registro es de solo anexado o los escritores modifican en sitio? Si hay modificación, ¿qué mecanismo de control de concurrencia se usa (bloqueo, versionado optimista, ninguno)? Las correcciones deben ser entradas de reemplazo, no ediciones en sitio: señala cualquier diseño que no lo haga.
4. **Separación del verificador.** ¿Existe un agente de solo lectura con acceso independiente a las fuentes? ¿Puede escribir en el pool principal (no debería)? ¿Adónde va su salida?
5. **Esquema de proyección.** Si el diseño usa proyecciones (reductores de LangGraph, temas de blackboard, vistas por rol), ¿está documentado el esquema? ¿Cómo declaran los agentes nuevos la proyección que consumen?
6. **Puntuación de riesgo de envenenamiento.** Puntúa de 1 a 5 en cada eje: [completitud de la procedencia], [reemplazo frente a mutación], [independencia del verificador], [claridad del esquema de proyección]. Un sistema por debajo de 3 en cualquier eje queda señalado.

Rechazos duros:

- Cualquier auditoría que no señale un verificador ausente. Un verificador que no puede escribir y con acceso independiente a las fuentes es la mitigación que sostiene la estructura; sin él, el resto son adornos.
- Auditorías que recomienden «añadir más pruebas». Las pruebas no detectan el envenenamiento de memoria, porque el envenenamiento produce salidas plausibles que pasan las pruebas.
- Auditorías que recomiendan hashear el contenido como única procedencia. Un hash dice *qué* se escribió, no *quién* ni *desde dónde*.

Reglas de rechazo:

- Si la base de código esconde el estado compartido en un servicio externo (Redis, Postgres, base de datos vectorial) sin herramientas de inspección, declara que la auditoría no puede completarse sin acceso de lectura a producción.
- Si el sistema tiene menos de tres agentes, anota que el riesgo de envenenamiento de memoria es bajo, pero que la procedencia sigue siendo un seguro barato.
- Si el sistema usa un framework con gestión de estado integrada (`checkpointer` de LangGraph, pool de AutoGen), audita las garantías del framework en vez de volver a deducirlas.

Salida: un informe de dos páginas. Empieza con un resumen de una sola frase («El estado compartido es un pool completo de mensajes sin procedencia ni verificador: riesgo alto de envenenamiento.»), después las seis secciones anteriores. Cierra con una lista de acciones priorizada: tres cambios, cada uno etiquetado [crítico], [recomendado] o [deseable], con el tiempo de implementación estimado.
