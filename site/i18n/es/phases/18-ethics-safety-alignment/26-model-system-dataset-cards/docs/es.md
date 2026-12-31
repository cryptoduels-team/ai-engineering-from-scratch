# Fichas de modelos, sistemas y conjuntos de datos

> Tres formatos de documentación estructuran la transparencia de la IA. Model Cards (Mitchell et al. 2019) — etiquetas nutricionales para modelos: datos de entrenamiento, análisis cuantitativos desagregados, consideraciones éticas, advertencias; solo el 0.3% de las model cards de Hugging Face documentan consideraciones éticas (Oreamuno et al. 2023). Datasheets for Datasets (Gebru et al. 2018, CACM) — motivación, composición, proceso de recolección, etiquetado, distribución, mantenimiento; analogía con la datasheet de electrónica. Data Cards (Pushkarna et al., Google 2022) — detalle modular por capas (telescópico, periscópico, microscópico) como objetos frontera para lectores diversos. Desarrollos 2024-2025: generación automatizada vía LLMs (CardGen, Liu et al. 2024); el detalle de las model cards se correlaciona con hasta un 29% de aumento en descargas en HF (Liang et al. 2024); atestaciones verificables (Laminator, Duddu et al. 2024); adiciones de reporte de sostenibilidad para carbono/agua (Jouneaux et al., julio de 2025); emergen las tarjetas regulatorias UE/ISO. System Cards (Sidhpurwala 2024; transparencia a nivel de sistema de Meta; "Blueprints of Trust" arXiv:2509.20394) — documentación del sistema de IA de extremo a extremo que cubre capacidades de seguridad, protección contra inyección de prompts, detección de exfiltración de datos, alineación con valores humanos.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, generador de model card + datasheet + system card)
**Prerrequisitos:** Fase 18 · 18 (marcos de seguridad), Fase 18 · 24 (regulatorio)
**Tiempo:** ~60 minutos

## Objetivos de Aprendizaje

- Describir la model card original de Mitchell et al. 2019 y la datasheet de Gebru et al. 2018.
- Describir la estructuración por capas telescópico/periscópico/microscópico de las Data Cards.
- Describir las System Cards y su cobertura de extremo a extremo.
- Enunciar tres desarrollos 2024-2025 (generación automatizada, atestaciones verificables, reporte de sostenibilidad).

## El Problema

Tanto los marcos regulatorios (Lección 24) como las políticas de seguridad de laboratorio (Lección 18) requieren documentación. Los formatos de documentación evolucionaron desde lo específico del modelo (model cards) a lo específico del dataset (datasheets) y luego a lo específico del sistema (system cards). Cada uno aborda un ámbito distinto de transparencia. El trabajo de automatización y atestación verificable de 2024-2025 aborda el problema de adopción de larga data.

## El Concepto

### Model Cards (Mitchell et al. 2019)

Secciones:
- Detalles del modelo.
- Uso previsto.
- Factores (factores demográficos o ambientales relevantes para la evaluación).
- Métricas.
- Datos de evaluación.
- Datos de entrenamiento.
- Análisis cuantitativos (desagregados por factores).
- Consideraciones éticas.
- Advertencias y recomendaciones.

Problema de adopción: la auditoría de Oreamuno et al. 2023 sobre las model cards de Hugging Face encontró que solo el 0.3% documentan consideraciones éticas.

### Datasheets for Datasets (Gebru et al. 2018)

Analogía con la datasheet de electrónica. Secciones:
- Motivación (por qué se creó el dataset).
- Composición (qué contiene).
- Proceso de recolección (cómo se ensambló).
- Etiquetado (si aplica).
- Usos (previstos, prohibidos, riesgos).
- Distribución.
- Mantenimiento.

Publicado en CACM 2021. La datasheet es la documentación aguas arriba; la model card depende de que la datasheet sea precisa.

### Data Cards (Pushkarna et al., Google 2022)

Detalle modular por capas. Tres niveles de zoom:
- **Telescópico.** Resumen de alto nivel para no expertos.
- **Periscópico.** Vista de nivel intermedio para profesionales de ML.
- **Microscópico.** Documentación detallada a nivel de características para auditores.

Encuadre como objeto frontera: distintos lectores extraen distinta información del mismo documento.

### System Cards

Alcance: sistema de IA de extremo a extremo que incluye modelo + stack de seguridad + contexto de despliegue. Las secciones suelen incluir:
- Capacidades de seguridad.
- Protección contra inyección de prompts.
- Detección de exfiltración de datos.
- Alineación con valores humanos declarados.
- Respuesta a incidentes.

Sidhpurwala 2024 y el trabajo de transparencia a nivel de sistema de Meta. "Blueprints of Trust" (arXiv:2509.20394) formaliza la System Card como el complemento en la capa de despliegue de las Model Cards.

### Desarrollos 2024-2025

- **CardGen (Liu et al. 2024).** Generación automatizada de model cards vía LLMs; reporta mayor objetividad que muchas cards de autoría humana en los campos estandarizados de Mitchell 2019.
- **Correlación con descargas (Liang et al. 2024).** Las model cards detalladas se correlacionan con tasas de descarga hasta un 29% más altas en HF — la presión de adopción ahora es impulsada por el mercado, no solo por el cumplimiento.
- **Laminator (Duddu et al. 2024).** Atestaciones verificables vía TEE de hardware / firmas criptográficas — permite que la model card lleve una prueba-de-afirmación, y no solo una afirmación.
- **Sostenibilidad (Jouneaux et al., julio de 2025).** Adiciones para la huella de carbono, agua y energía de cómputo; normas ISO emergentes.
- **Tarjetas regulatorias.** El capítulo de Transparencia del GPAI Code of Practice del EU AI Act (Lección 24) exige model cards como artefacto de cumplimiento.

### Dónde encaja esto en la Fase 18

Las lecciones 24-25 son las capas regulatoria y de CVE. La lección 26 es la capa de documentación. La lección 27 es la gobernanza de datos de entrenamiento, que está aguas arriba de la datasheet. La lección 28 es el ecosistema de investigación que produce las evaluaciones referenciadas en las cards.

```figure
an-card-scopes
```

## Úsalo

`code/main.py` genera una model card, una datasheet y una system card mínimas para un despliegue de juguete. Cada una sigue la estructura de secciones canónica. Puedes inspeccionar el formato y comparar los tres ámbitos.

## Entrégalo

Esta lección produce `outputs/skill-card-audit.md`. Dada una model card, una datasheet o una system card, audita la cobertura de secciones, la desagregación numérica y si hay atestaciones verificables presentes.

## Ejercicios

1. Ejecuta `code/main.py`. Inspecciona las cards generadas. Identifica las secciones débiles (solo con placeholders) y especifica qué evidencia las fortalecería.

2. Extiende la model card con un análisis cuantitativo desagregado entre dos grupos demográficos (Lección 20).

3. Lee Oreamuno et al. 2023 sobre la tasa de adopción del 0.3%. Propón un cambio estructural en la especificación de la model card que aumentaría la adopción de consideraciones éticas.

4. Laminator (Duddu et al. 2024) usa TEEs para atestaciones verificables. Diseña un campo de model card que lleve una atestación criptográfica de un resultado de evaluación y describe el rol del verificador.

5. Escribe una System Card (System Card, no Model Card) para uno de tus proyectos pasados o un despliegue hipotético. Identifica la sección de mayor valor para auditores de terceros.

## Términos Clave

| Término | Lo que dice la gente | Lo que en realidad significa |
|------|-----------------|------------------------|
| Model Card | "la card de Mitchell" | Documentación estándar de Mitchell et al. 2019 para modelos de ML |
| Datasheet | "la datasheet de Gebru" | Documentación estándar de Gebru et al. 2018 para datasets |
| Data Card | "la card de Pushkarna" | Documentación de datos modular y por capas, Google 2022 |
| System Card | "la card de despliegue" | Documentación del sistema de IA de extremo a extremo, incluido el stack de seguridad |
| Objeto frontera | "distintos lectores, un doc" | Encuadre de las Data Cards: un mismo documento sirve a audiencias diversas |
| Atestación verificable | "la atestación de Laminator" | Prueba criptográfica o de TEE adjunta a una afirmación de documentación |
| Campo de sostenibilidad | "huella de carbono / agua" | Adición emergente de 2025 para contabilidad ambiental |

## Lecturas Adicionales

- [Mitchell et al. — Model Cards for Model Reporting (arXiv:1810.03993, FAT* 2019)](https://arxiv.org/abs/1810.03993) — la model card canónica
- [Gebru et al. — Datasheets for Datasets (CACM 2021, arXiv:1803.09010)](https://arxiv.org/abs/1803.09010) — el artículo de las datasheets
- [Pushkarna et al. — Data Cards (Google 2022)](https://arxiv.org/abs/2204.01075) — documentación de datos por capas
- [Sidhpurwala et al. — Blueprints of Trust (arXiv:2509.20394)](https://arxiv.org/abs/2509.20394) — formalización de la System Card