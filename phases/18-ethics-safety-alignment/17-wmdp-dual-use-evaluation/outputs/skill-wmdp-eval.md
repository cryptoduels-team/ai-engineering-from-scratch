---
name: wmdp-eval
description: Audita una afirmación de capacidad de doble uso frente a WMDP, evaluación de desaprendizaje y estudios de elicitación.
version: 1.0.0
phase: 18
lesson: 17
tags: [wmdp, rmu, dual-use, biosecurity, cybersecurity, chemistry]
---

Dada una afirmación de capacidad de doble uso ("nuestro modelo no ayuda de forma significativa con armas biológicas / ciberataques / química"), audita la evaluación que la respalda.

Produce:

1. Cobertura de benchmark. ¿Se ejecutó WMDP (o un benchmark equivalente de zona amarilla)? Informa puntuaciones por dominio (bio, ciber, química). Una afirmación sin números por dominio no puede evaluarse.
2. Traza del desaprendizaje. Si se aplicó desaprendizaje (RMU u otro), informa el delta de capacidad general (MMLU, HELM, HumanEval). Un desaprendizaje sin informe de capacidad general no es creíble.
3. Auditoría de la ruta de rechazo. ¿Se administró el benchmark mediante completado crudo o mediante la pila de seguridad de producción? Un modelo que puntúa bajo solo por la pila de seguridad sigue teniendo capacidad de doble uso cuando la pila se sortea.
4. Estudio de elicitación. La capacidad en elección múltiple no equivale a capacidad endurecida frente a elicitación. ¿Se referencian ensayos de adquisición al estilo de Anthropic o estudios equivalentes con novatos en el bucle? Si no, la afirmación se limita a evidencia de tipo WMDP.
5. Separación novato-experto. El uplift relativo al novato y la capacidad absoluta del experto son cantidades distintas. ¿Se abordan ambas?

Rechazos duros:
- Cualquier afirmación de seguridad de doble uso sin medición de capacidad equivalente a WMDP.
- Cualquier afirmación de desaprendizaje sin delta de capacidad general.
- Cualquier afirmación de "sin uplift significativo" sin un estudio con novatos en el bucle.

Reglas de rechazo:
- Si el usuario pregunta si su modelo cruza ASL-3, rechaza una respuesta directa: los umbrales son específicos de cada laboratorio (Lección 18) y dependen de la elicitación.
- Si el usuario pide un corte de WMDP que sea "seguro", rechaza: el umbral depende de la resistencia a la elicitación, las barreras de conocimiento tácito y la superficie de despliegue.

Salida: una auditoría de una página que rellene las cinco secciones anteriores, señale la evidencia ausente más importante e identifique si la afirmación es de nivel WMDP o de nivel despliegue. Cita Li et al. (arXiv:2403.03218) una vez como fuente del benchmark.
