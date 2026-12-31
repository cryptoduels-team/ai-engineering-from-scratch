# Procedencia de datos y gobernanza de datos de entrenamiento

> El EU AI Act exige estándares de opt-out legibles por máquina para GPAI antes de agosto de 2025 (vía la excepción de TDM de la Directiva de Copyright de la UE). California AB 2013 (firmada en 2024) — la transparencia de datos de entrenamiento de IA generativa exige que los desarrolladores publiquen un resumen de los conjuntos de datos con 12 campos obligatorios. Alineación de las DPA en 2025 sobre el interés legítimo: la DPC irlandesa (21 de mayo de 2025) acepta el entrenamiento de LLM de Meta sobre contenido público de adultos de primera parte de la UE/EEE con salvaguardas tras el dictamen del EDPB; el Tribunal Superior Regional de Colonia (23 de mayo de 2025) desestima la medida cautelar; la DPA de Hamburgo abandona la urgencia; la ICO del Reino Unido (23 de septiembre de 2025) emite una respuesta regulatoria positiva a las salvaguardas de entrenamiento de IA de LinkedIn (transparencia, opt-out simplificado, plazos de objeción ampliados) y continúa monitoreando — no es una autorización formal. La ANPD brasileña (2 de julio de 2024) suspendió el procesamiento de Meta por insuficiente transparencia de la información; la medida preventiva fue levantada el 30 de agosto de 2024 después de que Meta presentara un plan de cumplimiento. Problema clave de irreversibilidad: los marcos de consentimiento de cookies están diseñados para un rastreo en tiempo real y reversible; una vez que los datos están en los pesos del modelo, el borrado quirúrgico es imposible — no hay un derecho de supresión del GDPR práctico para redes neuronales entrenadas. La ventana de cumplimiento está en el momento de la recolección. Data Provenance Initiative (dataprovenance.org, Longpre, Mahari, Lee et al., "Consent in Crisis", julio de 2024): una auditoría a gran escala muestra el rápido declive del commons de datos de IA a medida que los editores añaden restricciones de robots.txt.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, generador de scaffolding de 12 campos de California AB 2013)
**Prerrequisitos:** Fase 18 · 24 (regulatorio), Fase 18 · 26 (fichas)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Describir los 12 campos obligatorios de California AB 2013 para la transparencia de datos de entrenamiento de IA generativa.
- Enunciar la posición de las DPA de 2025 sobre el entrenamiento de LLM por interés legítimo (DPC irlandesa, ICO del Reino Unido, Hamburgo, Colonia).
- Describir el problema de la irreversibilidad: por qué el derecho de supresión del GDPR no tiene un equivalente práctico para redes neuronales entrenadas.
- Enunciar el hallazgo de "Consent in Crisis" de la Data Provenance Initiative.

## El problema

La gobernanza de datos de entrenamiento es el punto aguas arriba de cada ficha de modelo (Lección 26) y de cada obligación regulatoria (Lección 24). En 2024-2025, el panorama regulatorio se consolidó sobre tres principios: infraestructura de opt-out, divulgación por conjunto de datos y adaptaciones por interés legítimo para los datos disponibles públicamente. Los proveedores que no cumplen en el momento de la recolección no pueden remediar aguas abajo.

## El concepto

### California AB 2013

Firmada en 2024. La documentación debe publicarse el 1 de enero de 2026 o antes, para los sistemas lanzados el 1 de enero de 2022 o después. La Sección 3111(a) exige que los desarrolladores publiquen un resumen de alto nivel de los conjuntos de datos usados en el entrenamiento con 12 elementos legales:
1. Fuentes o propietarios de los conjuntos de datos.
2. Descripción de cómo los conjuntos de datos contribuyen al propósito previsto del sistema de IA.
3. Número de puntos de datos en los conjuntos de datos (se aceptan rangos generales; estimaciones para conjuntos dinámicos).
4. Descripción de los tipos de puntos de datos (tipos de etiquetas para conjuntos etiquetados; características generales para los no etiquetados).
5. Si los conjuntos de datos incluyen algún dato protegido por derechos de autor, marca registrada o patente, o si están completamente en el dominio público.
6. Si los conjuntos de datos fueron comprados o licenciados.
7. Si los conjuntos de datos incluyen información personal (según Cal. Civ. Code §1798.140(v)).
8. Si los conjuntos de datos incluyen información agregada de consumidores (según Cal. Civ. Code §1798.140(b)).
9. Limpieza, procesamiento u otra modificación por parte del desarrollador, con el propósito previsto.
10. Período durante el cual se recolectaron los datos, con aviso si la recolección sigue en curso.
11. Fechas en que los conjuntos de datos se usaron por primera vez durante el desarrollo.
12. Si el sistema usa o usa continuamente generación de datos sintéticos.

El ítem 12 (datos sintéticos) es nuevo respecto de las datasheets de Gebru et al. 2018. El ítem 7 (información personal) activa obligaciones de la Privacy Rights Act (CPRA). La ley exime a los sistemas de seguridad/integridad, de operación de aeronaves y de seguridad nacional exclusivamente federales (Sección 3111(b)).

### EU AI Act (Lección 24) y el opt-out de TDM

La excepción de text-and-data-mining (TDM) de la Directiva de Copyright de la UE permite entrenar sobre contenido disponible públicamente a menos que el titular de los derechos haga opt-out. El capítulo de Copyright del Código de Prácticas GPAI del EU AI Act exige que los proveedores de GPAI respeten las señales de opt-out legibles por máquina (robots.txt, la declaración C2PA "No AI Training", etc.).

### Convergencia de las DPA en 2025 sobre el interés legítimo

DPC irlandesa (21 de mayo de 2025): el plan de Meta de entrenar sobre contenido público de usuarios adultos de primera parte de la UE/EEE se acepta con salvaguardas tras el dictamen del EDPB. El Tribunal Superior Regional de Colonia (23 de mayo de 2025) desestima la medida cautelar contra Meta: el opt-out es suficiente. La DPA de Hamburgo abandona el procedimiento de urgencia por consistencia en toda la UE. La ICO del Reino Unido (23 de septiembre de 2025) emitió una respuesta regulatoria positiva — no una autorización formal — a la reanudación del entrenamiento de IA por parte de LinkedIn, con salvaguardas similares y monitoreo continuo.

Principio convergente: el interés legítimo puede justificar el entrenamiento sobre contenido público de primera parte con opt-out. El consentimiento no es necesario.

### ANPD brasileña (julio de 2024)

Suspendió el procesamiento por parte de Meta de datos de usuarios brasileños para entrenamiento de IA por insuficiente transparencia de la información. Resultado distinto al de las DPA de la UE — la ANPD priorizó la transparencia sobre la admisibilidad del interés legítimo.

### El problema de la irreversibilidad

El consentimiento de cookies fue diseñado para un rastreo en tiempo real y reversible. Los datos de entrenamiento son diferentes: una vez que los datos entran en los pesos del modelo, el borrado quirúrgico no es posible. Reentrenar desde cero es la única remediación completa, y es prohibitivamente costosa.

Remediaciones parciales:
- **Unlearning.** Eliminación aproximada; medida con MIA (Lección 22).
- **Localización basada en funciones de influencia.** Identificar los pesos más influidos por los datos; actualizar selectivamente.
- **Supresión por ajuste fino.** Entrenar al modelo para que rechace las salidas derivadas de los datos.

Ninguna resuelve completamente el problema. La ventana de cumplimiento está en el momento de la recolección.

### Data Provenance Initiative

dataprovenance.org. Longpre, Mahari, Lee et al. "Consent in Crisis" (julio de 2024): auditoría a gran escala del commons de datos de entrenamiento de IA. Hallazgo: los editores están añadiendo restricciones de robots.txt a un ritmo acelerado. El commons abiertamente entrenable se contrae rápidamente. De 2023 -> 2024, cerca del 25% de las principales fuentes de entrenamiento añadieron alguna restricción. Implicación: la disponibilidad futura de datos de entrenamiento depende de nuevos paradigmas de adquisición (licenciamiento, generación sintética, participación incentivada).

### Dónde encaja esto en la Fase 18

La Lección 26 es documentación a nivel de modelo. La Lección 27 es gobernanza a nivel de conjunto de datos. Juntas definen la capa de transparencia. La Lección 28 mapea el ecosistema de investigación que trabaja en estas preguntas.

```figure
an-provenance-oneway
```

## Úsalo

`code/main.py` genera un scaffold de resumen de conjunto de datos de 12 campos conforme a California AB 2013 para un conjunto de datos de prueba. Puedes rellenar los campos y observar cuáles activan obligaciones derivadas de privacidad o derechos de autor.

## Entrégalo

Esta lección produce `outputs/skill-provenance-check.md`. Dado un conjunto de datos usado en entrenamiento, comprueba la cobertura de los 12 campos de AB 2013, el cumplimiento de la infraestructura de opt-out, la alineación con las DPA y la evaluación del riesgo de irreversibilidad.

## Ejercicios

1. Ejecuta `code/main.py`. Produce un resumen de 12 campos para un conjunto de datos de prueba e identifica qué campos están insuficientemente especificados.

2. El opt-out de TDM de la Directiva de Copyright de la UE es legible por máquina. Propón un formato estándar para la señal de opt-out y compáralo con robots.txt y C2PA "No AI Training".

3. Lee "Consent in Crisis" de la Data Provenance Initiative (julio de 2024). Describe las tres categorías de contenido que se restringen más rápido y argumenta una consecuencia económica.

4. La alineación de las DPA de 2025 acepta el interés legítimo para el entrenamiento sobre contenido público. Construye un escenario en el que el interés legítimo no bastaría e identifica la base legal que un proveedor necesitaría en su lugar.

5. Esboza un manifiesto de procedencia de datos de entrenamiento que se componible con los campos de AB 2013 y una cadena de procedencia firmada con C2PA para cada conjunto de datos. Identifica una barrera técnica y una legal.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|---------|----------------------|----------------------------|
| AB 2013 | "la ley de California" | Transparencia de datos de entrenamiento de IA generativa; 12 campos obligatorios |
| Excepción TDM | "text-and-data-mining" | Excepción de la Directiva de Copyright de la UE para datos de entrenamiento con opt-out |
| Interés legítimo | "la base de la UE" | Base del artículo 6 del GDPR que puede justificar el entrenamiento sobre contenido público |
| Señal de opt-out | "no-entrenar legible por máquina" | robots.txt, C2PA "No AI Training," TDM.Reservation |
| Irreversibilidad | "no se puede des-entrenar" | Los datos en los pesos del modelo no son eliminables quirúrgicamente |
| Unlearning | "eliminación aproximada" | Intervenciones post-entrenamiento para reducir la dependencia del modelo de datos específicos |
| Consent in Crisis | "la auditoría de la DPI" | Hallazgo de julio de 2024 sobre restricciones robots.txt en aceleración |

## Lecturas adicionales

- [California AB 2013](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240AB2013) — Ley de transparencia de datos de entrenamiento de IA generativa
- [EU AI Act + Código de Prácticas GPAI (Lección 24)](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai) — Capítulo de Copyright
- [Longpre, Mahari, Lee et al. — Consent in Crisis (dataprovenance.org, julio de 2024)](https://www.dataprovenance.org/consent-in-crisis-paper) — Auditoría de la DPI
- [IAPP — Enmiendas de GDPR del EU Digital Omnibus (2025)](https://iapp.org/news/a/eu-digital-omnibus-amendments-to-gdpr-to-facilitate-ai-training-miss-the-mark) — contexto regulatorio