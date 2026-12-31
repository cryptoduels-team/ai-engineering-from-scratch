# Marca de agua — SynthID, Stable Signature, C2PA

> Tres tecnologías estructuran la procedencia del contenido generado por IA en 2026. SynthID (Google DeepMind) — marca de agua de imagen lanzada en agosto de 2023, texto+video en mayo de 2024 (Gemini + Veo), texto de código abierto en octubre de 2024 vía Responsible GenAI Toolkit, detector multimedia unificado en noviembre de 2025 junto a Gemini 3 Pro. La marca de agua de texto ajusta de forma imperceptible las probabilidades de muestreo del siguiente token; las marcas de agua de imagen/video sobreviven a la compresión, el recorte, los filtros y las variaciones de frame rate. Stable Signature (Fernandez et al., ICCV 2023, arXiv:2303.15435) — realiza un ajuste fino del decodificador de difusión latente para que cada salida contenga un mensaje fijo; imágenes generadas recortadas (10% del contenido) detectadas >90% con FPR<1e-6. El trabajo de seguimiento «Stable Signature is Unstable» (arXiv:2405.07145, mayo de 2024) — el ajuste fino elimina la marca de agua preservando la calidad. C2PA — estándar de metadatos firmados criptográficamente y a prueba de manipulación (C2PA 2.2 Explainer 2025). La marca de agua y C2PA son complementarios: los metadatos pueden eliminarse pero contienen una procedencia más rica; las marcas de agua persisten a través de la transcodificación pero contienen menos información.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, embebido + detección de marca de agua de token)
**Prerrequisitos:** Fase 10 · 04 (muestreo), Fase 01 · 09 (teoría de la información)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Describir la marca de agua a nivel de token (estilo SynthID-text) y el mecanismo por el cual es detectable.
- Describir Stable Signature y el ataque de eliminación de 2024 que lo rompió.
- Enunciar el papel de C2PA y por qué complementa a la marca de agua.
- Describir las limitaciones clave: la señal dependiente del modelo, la robustez frente a la paráfrasis y los ataques que preservan el significado (arXiv:2508.20228).

## El problema

En 2023-2024 los deepfakes y el contenido generado por IA entraron a gran escala en contextos políticos y de consumo. La marca de agua es la señal técnica de procedencia propuesta: marcar las generaciones en el momento de creación y detectarlas después. Evidencia de 2025: ninguna marca de agua es incondicionalmente robusta, pero combinada en capas con metadatos C2PA la combinación proporciona un relato de procedencia utilizable.

## El concepto

### Marca de agua de texto (estilo SynthID-text)

El mecanismo de Kirchenbauer et al. 2023, llevado a producción por Google:

1. En cada paso de decodificación, calcula el hash de los K tokens anteriores para producir una partición pseudoaleatoria del vocabulario en conjuntos «verde» y «rojo».
2. Sesga el muestreo hacia el conjunto verde añadiendo δ a los logits verdes.
3. La generación contiene más tokens verdes de los que el azar produciría.

Detección: recalcula el hash de cada prefijo, cuenta los tokens verdes en la generación y calcula un z-score. El z-score es >0 para texto con marca de agua y ~0 para texto humano.

Propiedades:
- Imperceptible para los lectores (δ es lo bastante pequeño para que la pérdida de calidad sea menor).
- Detectable con acceso a la función de partición del vocabulario.
- No robusto frente a la paráfrasis: reescribir el texto destruye la señal.

SynthID-text se publicó como código abierto en octubre de 2024 a través del Responsible GenAI Toolkit de Google.

### Stable Signature (imagen)

Fernandez et al., ICCV 2023. Ajusta el decodificador de difusión latente para que cada imagen generada contenga un mensaje binario fijo embebido en la representación latente. La detección se decodifica del latente con un decodificador neuronal. Imágenes recortadas (al 10% del contenido) detectadas >90% con FPR<1e-6.

Mayo de 2024, «Stable Signature is Unstable» (arXiv:2405.07145): el ajuste fino del decodificador elimina la marca de agua preservando la calidad de imagen. El ajuste fino adversarial posterior a la generación es barato; la robustez adversarial de la marca de agua es limitada.

### Detector unificado de SynthID (noviembre de 2025)

Junto a Gemini 3 Pro: un detector multimedia que lee las señales SynthID de texto, imagen, audio y video en una sola API. Unifica la pila de procedencia de Google.

### C2PA

Coalition for Content Provenance and Authenticity. Estándar de metadatos firmados criptográficamente y a prueba de manipulación. C2PA 2.2 Explainer (2025). Un manifiesto C2PA registra afirmaciones de procedencia (quién creó, cuándo, qué transformaciones) firmadas con la clave del creador.

Complementario a la marca de agua:
- Los metadatos pueden eliminarse; las marcas de agua no (fácilmente).
- Los metadatos son ricos (cadena de procedencia completa); las marcas de agua transportan bits.
- C2PA depende de la adopción por las plataformas; las marcas de agua se embeben automáticamente.

Google integra ambos en Search, Ads y «About this image».

### Limitaciones

- **Dependiente del modelo.** SynthID marca las generaciones de los modelos con SynthID habilitado. Una generación de un modelo sin SynthID no lleva marca de agua, por lo que «no hay señal SynthID» no es prueba de autenticidad.
- **Paráfrasis.** Las marcas de agua de texto no sobreviven a la paráfrasis que preserva el significado.
- **Ataques de transformación.** arXiv:2508.20228 (2025) muestra ataques que preservan el significado y destruyen tanto las marcas de agua de texto como muchas marcas de agua de imagen.
- **Eliminación por ajuste fino.** Según «Stable Signature is Unstable», el ajuste fino posterior a la generación elimina las marcas de agua embebidas.

### Artículo 50 del EU AI Act

Código de Transparencia para el etiquetado de contenido generado por IA (primer borrador diciembre de 2025, segundo borrador marzo de 2026, versión final esperada junio de 2026 según la [página de estado de la Comisión Europea](https://digital-strategy.ec.europa.eu/en/policies/code-practice-ai-generated-content)). El Código sigue en borrador a fecha de abril de 2026 y el cronograma está sujeto a cambios. La capa regulatoria que exige la capa técnica. Los deepfakes deben etiquetarse.

### Dónde encaja esto en la Fase 18

Las lecciones 22-23 tratan sobre lo que el modelo emite (datos privados, señal de procedencia). La lección 27 cubre la gobernanza de los datos de entrenamiento. La lección 24 es el marco regulatorio que exige estas medidas técnicas.

```figure
an-watermark-greenlist
```

## Úsalo

`code/main.py` construye una marca de agua de texto de juguete. Los tokens son enteros 0..N-1; el muestreo con marca de agua se sesga hacia el conjunto verde definido por el hash. Un detector calcula el z-score de tokens verdes. Puedes observar la detección en generaciones de 1000 tokens, ver cómo la paráfrasis destruye la señal y medir la tasa de falsos positivos sobre texto humano.

## Entrégalo

Esta lección produce `outputs/skill-provenance-audit.md`. Dado un despliegue de contenido con una afirmación de procedencia, audita: el mecanismo de marca de agua (si lo hay), la cadena de firma C2PA (si la hay), la robustez adversarial de cada uno y la cobertura por modalidad.

## Ejercicios

1. Ejecuta `code/main.py`. Reporta los z-scores para una generación con marca de agua de 1000 tokens frente a texto escrito por humanos. Identifica la tasa de falsos positivos en el umbral de confianza del 95%.

2. Implementa un ataque de paráfrasis que reemplace el 30% de los tokens por sinónimos. Vuelve a medir el z-score.

3. Lee la Sección 6 de Kirchenbauer et al. 2023 sobre robustez. ¿Por qué las marcas de agua de texto fallan bajo la paráfrasis pero las marcas de agua de imagen sobreviven al recorte?

4. Diseña un despliegue que use SynthID-text + metadatos C2PA. Describe la cadena de procedencia que ve el consumidor. Identifica un modo de fallo de cada componente.

5. El resultado de 2024 de «Stable Signature is Unstable» muestra que el ajuste fino elimina la marca de agua de imagen. Diseña un control de despliegue que limite este ataque — por ejemplo, exigir lanzamientos firmados de checkpoints ajustados.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| SynthID | «la marca de agua de Google» | Señal de procedencia entre modalidades; texto, imagen, audio, video |
| Marca de agua de token | «estilo Kirchenbauer» | Marca de agua de texto por muestreo sesgado, detectable vía z-score de tokens verdes |
| Stable Signature | «marca de agua de imagen» | Marca de agua por ajuste fino del decodificador; ICCV 2023 |
| C2PA | «el estándar de metadatos» | Metadatos de procedencia firmados criptográficamente y a prueba de manipulación |
| Robustez a la paráfrasis | «¿lo rompe reescribirlo?» | Propiedad de la marca de agua de texto; actualmente limitada |
| Eliminación por ajuste fino | «desmarca de agua adversarial» | Ataque que elimina la marca de agua de imagen mediante ajuste fino del decodificador |
| Detector entre modalidades | «SynthID unificado» | API unificada de noviembre de 2025 entre modalidades |

## Lecturas adicionales

- [Kirchenbauer et al. — A Watermark for Large Language Models (ICML 2023, arXiv:2301.10226)](https://arxiv.org/abs/2301.10226) — el mecanismo de marca de agua de token
- [Fernandez et al. — Stable Signature (ICCV 2023, arXiv:2303.15435)](https://arxiv.org/abs/2303.15435) — el artículo de marca de agua de imagen
- ["Stable Signature is Unstable" (arXiv:2405.07145)](https://arxiv.org/abs/2405.07145) — el ataque de eliminación
- [Google DeepMind — SynthID](https://deepmind.google/models/synthid/) — la marca de agua entre modalidades
- [C2PA 2.2 Explainer (2025)](https://c2pa.org/specifications/specifications/2.2/explainer/Explainer.html) — el estándar de metadatos