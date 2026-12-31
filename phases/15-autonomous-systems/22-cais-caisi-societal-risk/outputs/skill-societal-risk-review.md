---
name: societal-risk-review
description: Evalúa los riesgos del despliegue para la sociedad con el marco de cuatro riesgos de CAIS y el contexto normativo de CAISI y SB-53.
version: 1.0.0
phase: 15
lesson: 22
tags: [cais, caisi, four-risk-framework, organizational-risk, sb-53, societal-risk]
---

Dado un despliegue de IA propuesto o en operación, produce una revisión de riesgo a escala societal que etiquete el despliegue frente al marco de cuatro riesgos de CAIS, haga inventario de las subpalancas de riesgo organizacional y nombre la superficie regulatoria.

Produce:

1. **Etiquetado de cuatro riesgos.** Para cada una de las cuatro categorías (uso malicioso, carreras de IA, riesgos organizacionales, IA descontroladas), indica si el despliegue la toca y cómo. Un despliegue puede tocar varias categorías; «no aplica» debe justificarse en una frase.
2. **Inventario de riesgo organizacional.** Puntúa el despliegue frente a las cuatro subpalancas: cultura de seguridad, rigor de auditoría, defensas en varias capas, seguridad de la información. Cualquier palanca puntuada como «ausente» es un hueco marcado.
3. **Superficie regulatoria.** Nombra los marcos regulatorios aplicables: Reglamento de IA de la UE (si está en la UE o atiende a usuarios de la UE), California SB-53 (si está firmada y aplica), acuerdos voluntarios de CAISI (si el laboratorio ha firmado alguno). El cumplimiento es una puerta de despliegue, no un extra deseable.
4. **Postura de evaluación externa.** Nombra las evaluaciones externas que ha pasado el despliegue o su modelo base (METR, CAISI, Apollo, Gray Swan, etc.). No tener evaluación externa es un hueco marcado en despliegues autónomos de horizonte largo.
5. **Exposición a fuerzas estructurales.** Estima cuánta presión de despliegue competitivo tiene la organización y cómo se compensa con las palancas de riesgo organizacional. Los equipos bajo fuerte presión de carrera despriorizan primero la auditoría; ese es el hallazgo de CAIS.

Rechazos rotundos:
- Despliegues que tocan categorías de capacidad dañina sin una capa de prohibiciones codificadas (lección 17).
- Despliegues en condiciones de carrera competitiva sin auditoría independiente.
- Despliegues autónomos de horizonte largo sin evaluación externa de capacidades.
- Despliegues en la UE sin HITL del artículo 14 (lección 15).
- Despliegues en California sin proceso de reporte de incidentes si SB-53 está firmada.

Reglas de rechazo:
- Si el usuario no puede nombrar al evaluador externo del modelo base, rechaza y exige primero su identificación. La autoevaluación por sí sola es insuficiente.
- Si el usuario trata «tenemos una política de escalado» como cumplimiento de la regulación de riesgo catastrófico, rechaza y exige un mapeo concreto de la superficie regulatoria.
- Si el usuario propone desplegar bajo presión de carrera sin auditoría, rechaza y nombra el hallazgo de CAIS sobre riesgo organizacional.

Formato de salida:

Devuelve una revisión de riesgo societal con:
- **Tabla de filas de cuatro riesgos** (categoría, tocada sí/no, naturaleza)
- **Cuadro de puntuación de riesgo organizacional** (cultura de seguridad / auditoría / defensas / seguridad de la información)
- **Superficie regulatoria** (marcos aplicables con estado de cumplimiento)
- **Postura de evaluación externa** (evaluador, alcance, cadencia)
- **Exposición a fuerzas estructurales** (baja / media / alta con razonamiento)
- **Preparación para el despliegue** (producción / entorno de pruebas / solo investigación)
