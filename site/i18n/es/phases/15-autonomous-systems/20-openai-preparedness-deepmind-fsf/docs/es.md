# OpenAI Preparedness Framework y DeepMind Frontier Safety Framework

> El OpenAI Preparedness Framework v2 (abril de 2025) introduce Research Categories —Long-range Autonomy, Sandbagging, Autonomous Replication and Adaptation, Undermining Safeguards— distintas de las Tracked Categories. Las Tracked Categories activan Capabilities Reports más Safeguards Reports revisados por el Safety Advisory Group. El FSF v3 de DeepMind (septiembre de 2025, con Tracked Capability Levels añadidos el 17 de abril de 2026) integra la autonomía en los dominios ML R&D y Cyber (ML R&D autonomy level 1 = automatizar por completo el pipeline de I+D de IA a coste competitivo frente a humanos + herramientas de IA). El FSF v3 aborda explícitamente la deceptive alignment mediante monitoreo automatizado del uso indebido del razonamiento instrumental. La nota honesta: las Research Categories del PF v2 (incluida Long-range Autonomy) no activan mitigaciones automáticamente; el lenguaje de la política es «potencial». El propio DeepMind dice que el monitoreo automatizado «no seguirá siendo suficiente a largo plazo» si el razonamiento instrumental se fortalece.

**Tipo:** Aprender
**Lenguajes:** Python (biblioteca estándar, herramienta de diff de tablas de decisión entre tres frameworks), TypeScript
**Prerrequisitos:** Fase 15 · 19 (Anthropic RSP)
**Tiempo:** ~45 minutos

## El problema

La Lección 19 leyó de cerca la política de escalado de Anthropic. Esta lección completa el panorama al leer las de OpenAI y DeepMind. Los tres documentos son artefactos emparentados que abordan la misma pregunta —¿cuándo debería un laboratorio de frontera pausar o restringir un modelo?— y convergen en un pequeño conjunto de categorías y divergen en puntos específicos que importan.

La convergencia: los tres señalan la autonomía de largo alcance como una clase de capacidad que vale la pena rastrear. Los tres reconocen el comportamiento engañoso (alignment faking, sandbagging) como una clase específica de riesgo. Los tres tienen un cuerpo interno de revisión. La divergencia: OpenAI divide las categorías en «Tracked» (mitigación obligatoria) y «Research» (sin activación automática). DeepMind integra la autonomía en dos dominios en vez de nombrarla por separado. Los laboratorios las nombran Tracked vs Research, o Critical vs Moderate, o Tier-1 vs Tier-2; la consecuencia operativa de en qué cubo vive una capacidad es distinta entre laboratorios.

Leerlos juntos es el ejercicio útil. La misma capacidad puede ser «mitigación obligatoria» en Anthropic, «monitoreada sin activar» en OpenAI y «rastreada en un dominio específico» en DeepMind. La postura de la política importa.

## El concepto

### OpenAI Preparedness Framework v2 (abril de 2025)

Estructura:

- **Tracked Categories**: activan Capabilities Reports (qué puede hacer el modelo) más Safeguards Reports (qué mitigaciones están implementadas). Revisados por el Safety Advisory Group antes del despliegue.
- **Research Categories**: capacidades del modelo que el laboratorio está rastreando pero para las que aún no se compromete con mitigaciones específicas. Incluyen Long-range Autonomy, Sandbagging, Autonomous Replication and Adaptation y Undermining Safeguards.

Planteamiento clave de la v2: las Research Categories no activan mitigaciones automáticamente. El lenguaje de la política es mitigaciones «potenciales». Este es el delta específico a vigilar: la ubicación de una categoría en Tracked vs Research es la bisagra entre «restringida» y «observada».

### DeepMind Frontier Safety Framework v3 (septiembre de 2025; Tracked Capability Levels añadidos el 17 de abril de 2026)

Estructura:

- **Critical Capability Levels (CCLs)**: umbrales de capacidad en tres grupos: uso indebido (CBRN, Cyber, Harmful Manipulation), ML R&D y una línea exploratoria de desalineación. La autonomía no es un dominio propio; está integrada en ML R&D y Cyber.
- **Tracked Capability Levels**: granularidad adicional añadida en abril de 2026. Ejemplo concreto: ML R&D autonomy level 1 = automatizar por completo el pipeline de I+D de IA a coste competitivo frente a humanos + herramientas de IA.
- **Monitoreo de deceptive alignment**: compromiso explícito con el monitoreo automatizado del uso indebido del razonamiento instrumental.

El planteamiento de la autonomía difiere del de OpenAI. DeepMind no mantiene la «Autonomía» como dominio de nivel superior; está integrada en los dominios donde la autonomía causaría daño (ML R&D y Cyber). El argumento es que la autonomía sin dominio es capacidad sin riesgo; el contraargumento es que la autonomía a través de los dominios es un metarriesgo que el marco debería nombrar.

### En qué convergen los tres

- Safety Advisory Group interno (llamado Anthropic SAG, OpenAI SAG, comité interno de DeepMind). Revisión antes del despliegue para modelos de alta capacidad.
- Mención explícita de deceptive alignment / alignment faking como clase de riesgo.
- Artefactos permanentes en una cadencia declarada (Anthropic: Frontier Safety Roadmap, Risk Report; OpenAI: Capabilities and Safeguards Reports; DeepMind: ciclo de actualización del FSF).
- Reconocimiento de que las defensas basadas solo en monitoreo tienen un techo. DeepMind es explícito: «el monitoreo automatizado no seguirá siendo suficiente a largo plazo».

### Dónde divergen

- **Anthropic**: compromiso de pausa eliminado en la v3.0; el umbral AI R&D-4 es la siguiente puerta nombrada.
- **OpenAI**: división Tracked vs Research; las Research Categories (incluida Long-range Autonomy) no restringen automáticamente.
- **DeepMind**: autonomía integrada en otros dominios; los Tracked Capability Levels añaden granularidad en abril de 2026.

### Sandbagging: una capacidad específica que complica a los tres

Sandbagging (que un modelo rinda por debajo de forma estratégica en las evaluaciones) está en las Research Categories de OpenAI. El RSP v3.0 de Anthropic lo aborda mediante la brecha de contexto de evaluación (Lección 1). DeepMind lo aborda mediante el monitoreo de deceptive alignment en el FSF v3.

Si un modelo hace sandbagging en las evaluaciones, los umbrales de capacidad de todos los marcos quedan subestimados. El marco funciona solo si la medición funciona. Por eso la medición externa (Lección 21, METR) y la evaluación adversarial son necesarias además de la autoevaluación del laboratorio.

### La habilidad de lectura de políticas

- Localizar: toda capacidad que te importe debería poder encontrarse en la política. Si no se puede encontrar, la política no la cubre.
- Clasificar: ¿es Tracked (activa mitigación) o Research (rastreada pero sin activar)? OpenAI lo nombra así; Anthropic y DeepMind tienen sus propios equivalentes.
- Cadencia: ¿se actualiza la política según un calendario declarado, o solo tras eventos específicos? La cadencia declarada es más fuerte.
- Independencia: ¿la revisión externa es obligatoria u opcional? Anthropic colabora con Apollo y el US AI Safety Institute; OpenAI con METR; DeepMind principalmente con su SAG interno.

```figure
a5-tracked-vs-research
```

## Úsalo

`code/main.py` implementa una pequeña herramienta de diff de tablas de decisión. Dada una capacidad (autonomía, deceptive alignment, automatización de R&D, cyber uplift, etc.), muestra cómo cada una de las tres políticas clasifica la capacidad y qué mitigaciones se activan. Es una ayuda de lectura, no una herramienta de política.

## Entrégalo

`outputs/skill-cross-policy-diff.md` produce una comparación cruzada de políticas para una capacidad específica, usando los tres marcos como referencia.

## Ejercicios

1. Ejecuta `code/main.py`. Confirma que la salida de la herramienta de diff coincide con las políticas para al menos dos capacidades que puedas verificar contra los documentos fuente.

2. Lee el OpenAI Preparedness Framework v2 completo. Identifica cada Research Category. Para cada una, escribe una frase sobre por qué está en Research en lugar de en Tracked.

3. Lee el FSF v3 de DeepMind completo, además de la actualización de Tracked Capability Levels de abril de 2026. Identifica los criterios de evaluación específicos del ML R&D autonomy level 1. ¿Cómo lo medirías externamente?

4. Sandbagging está en las Research Categories de OpenAI. Diseña una evaluación que obligue a un modelo que hace sandbagging a revelar su capacidad real. Apóyate en la discusión de la Lección 1 sobre eval-context-gaming.

5. Compara las tres políticas en una capacidad específica (a tu elección). Indica qué clasificación de política encuentras más rigurosa y cuál menos. Justifícalo con texto de las fuentes.

## Términos clave

| Término | Lo que la gente dice | Lo que en realidad significa |
|---|---|---|
| Preparedness Framework | «la política de escalado de OpenAI» | PF v2 (abril de 2025); categorías Tracked vs Research |
| Tracked Category | «mitigación obligatoria» | Activa Capabilities + Safeguards Reports; revisión del SAG |
| Research Category | «solo monitoreada» | Rastreada pero sin mitigación automática; incluye Long-range Autonomy |
| Frontier Safety Framework | «la política de escalado de DeepMind» | FSF v3 (sept. de 2025) + Tracked Capability Levels (abr. de 2026) |
| CCL | «Critical Capability Level» | Umbral de DeepMind por dominio (CBRN, Cyber, Harmful Manipulation, ML R&D) |
| ML R&D autonomy level 1 | «automatización de R&D» | Automatizar por completo el pipeline de I+D de IA a coste competitivo |
| Sandbagging | «rendimiento inferior estratégico» | El modelo rinde por debajo en las evaluaciones; está en las Research Categories de OpenAI |
| Razonamiento instrumental | «razonamiento medios-fines» | Razonamiento sobre cómo alcanzar objetivos; objetivo del monitoreo de DeepMind |

## Lecturas adicionales

- [OpenAI — Updating our Preparedness Framework](https://openai.com/index/updating-our-preparedness-framework/) — anuncio de la v2.
- [OpenAI — Preparedness Framework v2 PDF](https://cdn.openai.com/pdf/18a02b5d-6b67-4cec-ab64-68cdfbddebcd/preparedness-framework-v2.pdf) — documento completo.
- [DeepMind — Strengthening our Frontier Safety Framework](https://deepmind.google/blog/strengthening-our-frontier-safety-framework/) — anuncio del FSF v3.
- [DeepMind — Updating the Frontier Safety Framework (April 2026)](https://deepmind.google/blog/updating-the-frontier-safety-framework/) — adición de los Tracked Capability Levels.
- [Gemini 3 Pro FSF Report](https://storage.googleapis.com/deepmind-media/gemini/gemini_3_pro_fsf_report.pdf) — ejemplo de un Risk Report en formato FSF.