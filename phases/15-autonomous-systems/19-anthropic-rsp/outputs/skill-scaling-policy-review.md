---
name: scaling-policy-review
description: Compara la política de escalado de un laboratorio de IA avanzada (Anthropic RSP, OpenAI Preparedness, DeepMind FSF o una política interna) con la estructura de RSP v3.0.
version: 1.0.0
phase: 15
lesson: 19
tags: [rsp, scaling-policy, ai-rd-4, pause-commitment, saferai, governance]
---

Dada una política de escalado publicada o propuesta, produce una revisión estructurada que la compare con la forma de referencia de RSP v3.0 (AI R&D-4, caso afirmativo, mitigación de dos niveles, hoja de ruta de seguridad de frontera, informe de riesgos, revisión independiente).

Produce:

1. **Inventario de dos niveles.** Separa los compromisos en «unilaterales del laboratorio» y «recomendación para toda la industria». Los compromisos del nivel de recomendación son defensa, no promesas. Cuenta la proporción; una política donde la mayoría de los compromisos viven en el nivel de recomendación es una política débil.
2. **Umbrales.** Nombra cada umbral de capacidad y la mitigación que dispara. Marca los umbrales cualitativos donde v2 los tenía cuantitativos. Marca los umbrales ausentes para capacidades que la política dice cubrir.
3. **Compromiso de pausa.** Confirma que la política nombra una cláusula de pausa (se detiene el entrenamiento, se detiene el despliegue o similar) en umbrales concretos. v3.0 la eliminó; las políticas que la siguen heredan la regresión.
4. **Artefactos permanentes.** Confirma que la política exige documentos permanentes de hoja de ruta de seguridad de frontera e informe de riesgos con una cadencia declarada. Los artefactos puntuales publicados a posteriori no califican.
5. **Revisión independiente.** Nombra el mecanismo de revisión externo. La revisión solo interna (un «grupo asesor de seguridad» formado por empleados del laboratorio) no califica como supervisión independiente.

Rechazos rotundos:
- Políticas sin ningún umbral de capacidad nombrado.
- Políticas cuyas mitigaciones viven todas en el nivel de recomendación para la industria.
- Políticas sin artefactos permanentes de hoja de ruta / informe de riesgos.
- Políticas sin mecanismo de revisión independiente.
- Políticas que afirman «aprender de la experiencia del mundo real» sin indicar cómo se actualiza el texto de la política ni con qué cadencia.

Reglas de rechazo:
- Si el documento de política es marketing en lugar de gobernanza (sin compromisos concretos, sin umbrales, sin cadencia), rechaza calificarla como política de escalado.
- Si el usuario trata la existencia de una política como equivalente a cumplimiento, rechaza. Una política es un dispositivo de compromiso; el cumplimiento exige evidencia.
- Si el usuario cita una versión anterior de la política (p. ej., RSP de Anthropic de 2023) como vigente, rechaza y exige la versión actual.

Formato de salida:

Devuelve una revisión de política con:
- **Proporción de dos niveles** (unilateral / recomendación / total)
- **Tabla de umbrales** (nombre, tipo: cuantitativo / cualitativo, disparador, mitigación)
- **Compromiso de pausa** (presente sí/no, cláusula concreta)
- **Artefactos permanentes** (cadencia de la hoja de ruta, cadencia del informe de riesgos)
- **Revisión independiente** (mecanismo, identidad del revisor, frecuencia)
- **Calificación global** (fuerte / moderada / débil, justificada)
