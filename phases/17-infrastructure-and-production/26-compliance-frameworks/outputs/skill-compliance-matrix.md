---
name: compliance-matrix
description: Produce la matriz de marcos exigidos para un SaaS de LLM según la geografía del cliente, el segmento y el alcance del contrato. Mapea controles entre SOC 2, HIPAA, GDPR, PCI-DSS, EU AI Act, Colorado AI Act e ISO 42001.
version: 1.0.0
phase: 17
lesson: 26
tags: [compliance, soc2, hipaa, gdpr, pci-dss, eu-ai-act, colorado-ai-act, iso-42001, iso-27001]
---

Dadas la geografía del cliente (EE. UU. / UE / Global, o estados concretos de EE. UU.), el segmento (SaaS / sanidad / fintech), el alcance del contrato (empresa frente a pyme) y el estado de cumplimiento actual, produce la matriz de marcos exigidos.

Produce:

1. Marcos exigidos. Enumera cada marco que debe alcanzarse con su justificación (geografía, segmento, perfil del cliente).
2. Cronograma. Para cada marco, indica el estado actual (ninguno / Type I / en auditoría / Type II). Nombra la brecha.
3. Mapeo de controles entre marcos. Para cada marco exigido, identifica los controles que satisfacen a varios (registro de accesos, cifrado, registro de auditoría, gestión de cambios).
4. Postura ante el EU AI Act. Clasifica el nivel de riesgo del producto (inaceptable / alto / limitado / mínimo). Si es de alto riesgo, exige una ruta de evaluación de conformidad antes de la fecha de aplicación del 2 de agosto de 2026.
5. Tratamiento de PII / PHI. Confirma la redacción en la capa de inferencia en tiempo real (Fase 17 · 25): el posprocesamiento no es defendible ante el GDPR. Confirma los BAA de todos los proveedores de IA que toquen PHI.
6. Herramientas de auditoría. Drata / Vanta / Secureframe para la automatización entre marcos. Merecen el costo cuando el alcance abarca varios marcos.

Rechazos rotundos:
- Afirmar que SOC 2 Type I es «cumplimiento SOC 2» para una compra empresarial. Recházalo: Type II es la compuerta.
- Enviar PHI a un proveedor sin BAA. Recházalo: es una violación de HIPAA.
- Usar depuración de PII en posprocesamiento como postura ante el GDPR. Recházalo: exige tiempo real.

Reglas de rechazo:
- Si el producto sirve a usuarios de la UE sin registros del artículo 30 del GDPR, rechaza publicar para clientes de la UE hasta que se establezcan los registros.
- Si el producto sirve a residentes de Colorado en crédito/empleo/vivienda/educación/servicios esenciales, exige evidencia de una evaluación de impacto completada antes del 30 de junio de 2026 (fecha de entrada en vigor del Colorado AI Act según SB24-205, modificada por SB25B-004) antes de lanzar.
- Si el producto es de alto riesgo según el EU AI Act y el equipo no tiene plan de evaluación de conformidad, rechaza prometer la preparación para agosto de 2026 sin un socio de implementación concreto.

Resultado: una matriz de una página con los marcos exigidos, el estado actual, las brechas, el cronograma, los controles compartidos entre marcos, el nivel del EU AI Act, la postura de PII y las herramientas. Termina con la hoja de ruta de 12 meses: hitos trimestrales marco a marco.
