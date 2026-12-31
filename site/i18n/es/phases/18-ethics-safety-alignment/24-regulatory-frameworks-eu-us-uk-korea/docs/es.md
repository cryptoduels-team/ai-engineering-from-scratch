# Marcos regulatorios — UE, EE. UU., Reino Unido, Corea

> Cuatro regímenes regulatorios principales definen el panorama de gobernanza de la IA en 2026. EU AI Act (en vigor desde el 1 de agosto de 2024) — prácticas prohibidas y alfabetización en IA desde el 2 de febrero de 2025; obligaciones GPAI desde el 2 de agosto de 2025; plena aplicabilidad y transparencia del Artículo 50 el 2 de agosto de 2026; GPAI heredados y sistemas de alto riesgo integrados el 2 de agosto de 2027; multas de hasta 15 M EUR o el 3 % de la facturación global. GPAI Code of Practice (10 de julio de 2025): tres capítulos — Transparency, Copyright, Safety and Security — 12 compromisos; la aplicación comienza en agosto de 2026. UK AISI -> AI Security Institute (febrero de 2025): el cambio de nombre señala un alcance más estrecho. US AISI -> CAISI (junio de 2025): Center for AI Standards and Innovation bajo NIST; giro hacia una postura pro-crecimiento. Korean AI Framework Act (aprobada en diciembre de 2024, en vigor desde enero de 2026): el Artículo 12 establece un AISI bajo MSIT; exige representantes locales para las empresas de IA extranjeras, evaluación de riesgos y medidas de seguridad para la IA de alto impacto y la IA generativa.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 18 · 18 (marcos de frontera), Fase 18 · 27 (gobernanza de datos)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Describir los niveles de riesgo del EU AI Act (prohibido, alto riesgo, propósito general, riesgo limitado) y el calendario de agosto de 2025 / agosto de 2026 / agosto de 2027.
- Describir los tres capítulos del GPAI Code of Practice y a qué proveedores obliga cada uno.
- Describir los cambios de nombre de 2025: UK AISI -> AI Security Institute; US AISI -> CAISI; y qué implica cada cambio de nombre sobre la dirección de la política.
- Enunciar la disposición central de la Korean AI Framework Act.

## El problema

Los marcos de laboratorio (Lección 18) son voluntarios. Los marcos regulatorios son obligatorios. El periodo 2024-2026 vio entrar en vigor la primera ola de regulación integral de la IA. Los desplegadores deben mapear los controles técnicos con las obligaciones regulatorias; el mapeo varía según la jurisdicción.

## El concepto

### EU AI Act

**En vigor desde el 1 de agosto de 2024.** Estructura por niveles de riesgo:

- **Prácticas prohibidas** (Artículo 5). Puntuación social, identificación biométrica remota en tiempo real en espacios públicos (con excepciones para las fuerzas del orden), manipulación explotadora de grupos vulnerables. Aplicadas desde el 2 de febrero de 2025.
- **Sistemas de alto riesgo** (Anexo III). Empleo, educación, crédito, fuerzas del orden, justicia, migración. Exigen evaluación de conformidad, gestión de riesgos, registro y transparencia.
- **Modelos de IA de propósito general (GPAI)**. Aplicado desde el 2 de agosto de 2025. Todos los proveedores de GPAI tienen obligaciones; los GPAI de riesgo sistémico (>1e25 FLOP de cómputo de entrenamiento) tienen obligaciones adicionales.
- **Sistemas de riesgo limitado**. Obligaciones de transparencia bajo el Artículo 50 (etiquetado de contenido generado por IA). Aplicado desde el 2 de agosto de 2026.

Calendario:
- 2 feb 2025: prácticas prohibidas + alfabetización en IA.
- 2 ago 2025: GPAI + gobernanza.
- 2 ago 2026: plena aplicabilidad + transparencia del Artículo 50 + multas de hasta 15 M EUR / 3 % de facturación global.
- 2 ago 2027: GPAI heredados + alto riesgo integrado.

La Comisión propuso ajustar el calendario de alto riesgo a 16 meses a finales de 2025.

### GPAI Code of Practice

Publicado el 10 de julio de 2025. Tres capítulos:

- **Transparency.** Todos los proveedores de GPAI.
- **Copyright.** Todos los proveedores de GPAI.
- **Safety and Security.** Proveedores de GPAI de riesgo sistémico (se estiman entre 5 y 15 empresas).

12 compromisos en total. Un Signatory Taskforce presidido por la AI Office gestiona la implementación. La aplicación comienza el 2 de agosto de 2026; hasta entonces se acepta el cumplimiento de buena fe.

### Código de transparencia para el Artículo 50

Primer borrador 17 de diciembre de 2025. Segundo borrador marzo de 2026. Versión final junio de 2026. Cubre el etiquetado de contenido generado por IA, incluidos los deepfakes — la capa regulatoria que requiere la tecnología de marca de agua de la Lección 23.

### UK AI Security Institute (febrero de 2025)

Renombrado a partir del AI Safety Institute. El cambio de nombre reduce el alcance: abandona los enfoques de sesgo algorítmico y de libertad de expresión; se centra en la seguridad de las capacidades de frontera. Publicó como código abierto la herramienta de evaluación Inspect (mayo de 2024). Colabora con Redwood (Lección 10) en casos de seguridad de control.

### US CAISI (junio de 2025)

La administración Trump transforma el AI Safety Institute de NIST en el Center for AI Standards and Innovation. Giro hacia las "políticas de IA pro-crecimiento", según las declaraciones del vicepresidente Vance en la Cumbre de Acción sobre IA de París. Menor énfasis en la evaluación previa al despliegue; énfasis en el apoyo a estándares e innovación. Contrapeso interno frente a la postura regulatoria del EU AI Act.

### Korean AI Framework Act

Aprobada en diciembre de 2024. Promulgada en enero de 2025. En vigor desde enero de 2026. Consolida 19 proyectos de ley de IA separados.

El Artículo 12 establece un AISI bajo el Ministry of Science and ICT (MSIT). Exige:
- Representantes locales para las empresas de IA extranjeras que operen en Corea.
- Evaluación de riesgos para los sistemas de IA de "alto impacto".
- Medidas de seguridad para la IA generativa y la IA de alto impacto.

Primera jurisdicción asiática con una regulación horizontal integral de la IA.

### Dinámica entre jurisdicciones

- UE: estricta, con niveles de riesgo, multas elevadas. Referente para la regulación adyacente a la privacidad.
- EE. UU.: favorable a la innovación, descentralizado; los estados (p. ej., California AB 2013 — Lección 27) cubren los vacíos federales.
- Reino Unido: enfoque de seguridad estrecho, infraestructura de evaluación sólida.
- Corea: liderada por MSIT, centrada en los proveedores extranjeros.

Filosofías regulatorias en competencia. Los desplegadores presentes en múltiples jurisdicciones deben cumplir con la más estricta, que en 2026 suele ser el EU AI Act.

### Dónde encaja esto en la Fase 18

La Lección 18 es gobernanza voluntaria de laboratorio; la Lección 24 es regulatoria; la Lección 25 trata una clase emergente de CVEs para sistemas de IA; las Lecciones 26-27 cubren la documentación (fichas) y la gobernanza de datos de entrenamiento.

```figure
an-eu-act-timeline
```

## Úsalo

Sin código. Lee las fuentes primarias del EU AI Act: el texto del reglamento, el GPAI Code of Practice, el marco Inspect del UK AISI. Mapea tu despliegue frente a las obligaciones aplicables en cada jurisdicción.

## Envíalo

Esta lección produce `outputs/skill-regulatory-map.md`. Dada una descripción de despliegue, mapea las jurisdicciones aplicables, las clasificaciones por niveles en cada una, las obligaciones por jurisdicción y la estructura de plazos.

## Ejercicios

1. Lee el EU AI Act (reglamento 2024/1689) y el GPAI Code of Practice (10 de julio de 2025). Identifica tres obligaciones que se aplican a todo proveedor de GPAI y tres que se aplican solo a los GPAI de riesgo sistémico.

2. Un despliegue lo realiza una empresa de EE. UU., se ejecuta sobre infraestructura de la UE y atiende a usuarios coreanos. ¿De qué tres jurisdicciones se aplican las normas, y qué norma obliga en cada cuestión sustantiva?

3. El cambio de nombre del UK AI Security Institute reduce el alcance. Argumenta a favor y en contra de ese planteamiento más estrecho. Identifica el supuesto de política del que depende cada postura.

4. El planteamiento "pro-crecimiento" de CAISI es una ruptura con el modelo de instituto de seguridad de la IA de 2022-2024. Identifica dos cambios de política medibles que se derivarían de este planteamiento.

5. La Korean AI Framework Act exige representantes locales para los proveedores extranjeros. Describe las implicaciones operativas para una empresa del Área de la Bahía que atiende a usuarios coreanos.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| EU AI Act | "el reglamento" | Regulación horizontal de la IA basada en niveles de riesgo; en vigor desde agosto de 2024 |
| GPAI | "IA de propósito general" | Grandes modelos fundacionales; el subconjunto de riesgo sistémico tiene obligaciones adicionales |
| Artículo 50 | "obligaciones de transparencia" | Etiquetado de contenido generado por IA; se aplica en agosto de 2026 |
| UK AISI | "AI Security Institute" | Renombrado en feb. de 2025; enfoque más estrecho en la seguridad de frontera |
| CAISI | "centro de EE. UU. para estándares de IA" | Renombrado en jun. de 2025 a partir del AI Safety Institute; postura pro-crecimiento |
| Korean AI Framework Act | "regulación horizontal de MSIT" | Primera ley integral de IA de Asia; en vigor desde enero de 2026 |
| GPAI de riesgo sistémico | "el umbral de 1e25 FLOP" | Nivel con obligaciones adicionales; se estima que obliga a entre 5 y 15 empresas |

## Lecturas adicionales

- [Texto del EU AI Act (Reglamento 2024/1689)](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai) — el reglamento y el calendario
- [GPAI Code of Practice (10 de julio de 2025)](https://digital-strategy.ec.europa.eu/en/library/final-version-general-purpose-ai-code-practice) — código de tres capítulos
- [UK AI Security Institute (renombrado en febrero de 2025)](https://www.gov.uk/government/organisations/ai-security-institute) — página oficial
- [CSET — Análisis de la Korean AI Framework Act de Corea del Sur (2025)](https://cset.georgetown.edu/publication/south-korea-ai-law-2025/) — análisis del marco coreano