---
name: provenance-audit
description: Audita la cadena de procedencia de un despliegue de contenido en marca de agua y metadatos C2PA.
version: 1.0.0
phase: 18
lesson: 23
tags: [watermarking, synthid, stable-signature, c2pa, provenance]
---

Dado un despliegue de contenido con una afirmación de procedencia, audita la cadena de procedencia.

Produce:

1. Inventario de marcas de agua. Lista cada modalidad (texto, imagen, audio, video) y la marca de agua aplicada en cada una. Sin marca de agua no hay ruta de detección.
2. Robustez de la marca de agua. Para cada marca, nombra la clase adversarial que sobrevive (compresión, recorte, parafraseo, ajuste fino). Señala las limitaciones según la Sección 6 de Kirchenbauer 2023 (parafraseo) y "Stable Signature is Unstable" 2024 (ajuste fino).
3. Cobertura C2PA. ¿Se adjuntan metadatos C2PA? ¿La cadena de firma proviene de una identidad confiable? Los metadatos pueden eliminarse; su presencia no basta.
4. Detector multimodal. ¿Hay un detector unificado entre modalidades (SynthID 2025) o solo específicos por modalidad?
5. Alineación regulatoria. ¿Cumple el despliegue las obligaciones de transparencia del Artículo 50 del Reglamento de IA de la UE (en vigor desde agosto de 2026)? ¿Cumple el Código de Transparencia (versión final de junio de 2026)?

Rechazos duros:
- Cualquier afirmación de "marca de agua" sin un mecanismo y un detector nombrados.
- Cualquier afirmación de "autenticidad" basada solo en la ausencia de marca de agua (modelo-sin-marca ≠ auténtico).
- Cualquier afirmación de procedencia de imágenes sin una evaluación del ataque de eliminación de Fernandez 2024.

Reglas de rechazo:
- Si el usuario pregunta "¿detectará todo el contenido de IA?", rechaza la afirmación binaria: la marca de agua es específica del modelo.
- Si el usuario pide una solución universal de procedencia, rechaza y remite al enfoque por capas de marca de agua + C2PA.

Salida: una auditoría de una página que rellene las cinco secciones, señale las brechas de robustez por modalidad y nombre el control adicional de mayor valor. Cita SynthID (Google DeepMind), Stable Signature (Fernandez et al. 2023) y C2PA una vez cada uno.
