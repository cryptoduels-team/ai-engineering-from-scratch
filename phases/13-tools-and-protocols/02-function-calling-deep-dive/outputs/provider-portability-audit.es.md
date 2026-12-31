---
name: skill-provider-portability-audit
description: Identifica qué partes de una integración de llamadas a funciones dejarían de funcionar al migrar del proveedor actual a los otros dos.
---

Dada una integración de function calling en un proveedor (OpenAI, Anthropic o Gemini), produce una auditoría de portabilidad que lista cada renombrado de campo, diferencia de comportamiento y colisión con límite duro que aparece al enviar la misma lógica a los otros dos proveedores.
