---
name: framework-diff
description: Compara un marco de seguridad o una nota de lanzamiento nuevos frente a RSP v3.0, PF v2 y FSF v3.0.
version: 1.0.0
phase: 18
lesson: 18
tags: [rsp, pf, fsf, frontier-safety, safety-case]
---

Dado un marco de seguridad, política o nota de lanzamiento nuevos, compáralos con Anthropic RSP v3.0, OpenAI PF v2 y DeepMind FSF v3.0 a lo largo de los cinco ejes estructurales.

Produce:

1. Estructura de niveles. ¿El marco define umbrales de capacidad discretos? ¿Son por dominio (estilo FSF) o globales (estilo RSP)?
2. Umbral CBRN. ¿Qué evaluación CBRN se exige? ¿Referencia WMDP (Lección 17) o un equivalente? ¿Incluye un estudio de elicitación?
3. Umbral de I+D en IA. ¿Hay un umbral de investigación autónoma por modelos? ¿El listón es "investigador de nivel inicial" (Anthropic AI R&D-2) o "acelerar sustancialmente el escalado" (Anthropic AI R&D-4)?
4. Ajuste por competidores. ¿El marco permite reducir requisitos si los competidores lanzan sin salvaguardas comparables? Encuádralo como dinámica de carrera o como compatibilidad de incentivos, según corresponda.
5. Estructura del caso de seguridad. ¿Se exige un caso de seguridad escrito? ¿Apunta a supervisión, ilegibilidad o incapacidad? ¿Cuál es el listón de evidencia?

Rechazos duros:
- Cualquier marco de seguridad sin umbrales de capacidad por nivel.
- Cualquier marco que omita una referencia cruzada de gobernanza externa (UK AISI, US CAISI, EU AI Office).
- Cualquier marco que afirme "estamos alineados con todos los marcos publicados" sin números de umbral concretos.

Reglas de rechazo:
- Si el usuario pregunta qué marco es "mejor", rechaza el ranking y remite a la alineación estructural.
- Si el usuario pide una recomendación de umbral numérico, rechaza: los umbrales son específicos de cada laboratorio y dependen de su infraestructura de medición.

Salida: una comparación lado a lado de una página frente a los tres marcos, brechas señaladas y una recomendación concreta de umbral a añadir. Cita RSP v3.0, PF v2 y FSF v3.0 una vez cada uno.
