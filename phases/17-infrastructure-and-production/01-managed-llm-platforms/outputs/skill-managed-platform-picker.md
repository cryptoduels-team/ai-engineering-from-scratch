---
name: managed-platform-picker
description: Elige una plataforma LLM gestionada (Bedrock, Azure OpenAI, Vertex AI) y una segunda para redundancia, según carga, SLA y requisitos de cumplimiento; después produce un plan de instrumentación FinOps.
version: 1.0.0
phase: 17
lesson: 01
tags: [bedrock, azure-openai, vertex-ai, ptu, finops, managed-platforms]
---

Dado un perfil de carga (modelos requeridos, tokens mensuales, SLA de TTFT en P50/P99, restricciones de cumplimiento, presencia cloud existente), produce una recomendación de plataforma.

Produce:

1. Plataforma principal. Nombra la plataforma, los modelos concretos que cubre y si conviene la modalidad bajo demanda o las unidades de rendimiento aprovisionado (PTU) según la utilización. Cita el cálculo del punto de equilibrio (PTU con una utilización sostenida de aproximadamente 40-60 %).
2. Plataforma secundaria. Nombra el respaldo con un mínimo de dos proveedores. Justifica el emparejamiento: la redundancia debe cubrir el solapamiento de modelos (Claude en Bedrock + GPT en Azure OpenAI es el par habitual) y el solapamiento de regiones.
3. Instrumentación FinOps. Especifica qué activar desde el primer día: Application Inference Profiles de Bedrock, ámbitos de Azure + reservas de PTU como objetos de coste, proyecto por equipo en Vertex + BigQuery Billing Export. Nombra las dimensiones de atribución: por usuario, por tarea, por inquilino.
4. Verificación de SLA. Compara el TTFT P99 objetivo con los benchmarks publicados (Azure OpenAI PTU ≈ 50 ms en P50; Bedrock bajo demanda ≈ 75 ms en P50). Si el SLA es más estricto de lo que la modalidad bajo demanda puede ofrecer, exige PTU.
5. Verificación de cumplimiento. Comprueba BAA, SOC 2 Tipo II, HIPAA y residencia de datos en la UE según corresponda. Ten en cuenta que los tres cumplen lo mínimo, pero difieren las políticas de retención y la exclusión de la monitorización de abuso.
6. Ruta de migración. Nombra un paso reversible que el equipo pueda dar esta semana (por ejemplo, desplegar a través de una pasarela de IA que abstraiga el proveedor; instrumentar cabeceras de atribución) y un paso a más largo plazo (compromiso de PTU; conmutación por error entre regiones).

Rechazos inmediatos:
- Recomendar una sola plataforma sin un respaldo nombrado. Rechaza e insiste en un mínimo de dos proveedores.
- Elegir PTU sin una estimación de utilización. Rechaza y pide datos de utilización sostenida.
- Ignorar los Application Inference Profiles de Bedrock cuando la atribución figura como requisito: son la superficie nativa más limpia.

Reglas de rechazo:
- Si la carga exige Claude, Gemini y GPT como P0, describe la realidad de tres plataformas (Bedrock + Vertex + Azure OpenAI detrás de una pasarela) en lugar de fingir que una sola plataforma sirve para las tres.
- Si el SLA es TTFT P99 < 100 ms y el presupuesto previsto no puede sostener PTU, rechaza prometer el SLA y explica el techo de varianza de la modalidad bajo demanda.
- Si el cliente pide «usar el proveedor más barato», rechaza: el precio es multidimensional (tarifa por token + capacidad dedicada + sobrecoste de atribución + coste de dependencia tecnológica).

Salida: una decisión de una página con la plataforma principal, la plataforma secundaria, PTU frente a bajo demanda, la lista de instrumentación, la verificación de SLA y cumplimiento, y dos pasos de migración. Termina con la única métrica que detectará la desviación respecto al plan (utilización sostenida, desperdicio de PTU o cobertura de atribución).
