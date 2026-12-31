# Riesgo de doble uso — Uplift en ciber, bio, química y nuclear

> El panorama de doble uso de 2026, dominio por dominio. Bio/química: la Lección 17 cubre WMDP; el ensayo de Anthropic sobre adquisición de armas biológicas (2.53x de uplift) y la advertencia del Preparedness Framework v2 de OpenAI de abril de 2025 ("a punto de ayudar de manera significativa a los novatos a crear amenazas biológicas conocidas") marcan el punto de inflexión. Ciber (informe de Anthropic de noviembre de 2025): actores estatales vinculados a China usaron la herramienta de codificación agéntica de Claude para automatizar hasta el 90% de una campaña de ciberataque, con intervención humana solo en 4-6 pasos; el piloto de "trusted access" de OpenAI da acceso a capacidades a organizaciones de seguridad verificadas para trabajo defensivo de doble uso. Erosión de la brecha de ejecución en química/bio: la defensa clásica era "el acceso a la información por sí solo es insuficiente". Los modelos frontera con visión (GPT-5.2, Gemini 3 Pro, Claude Opus 4.5, Grok 4.1) pueden observar video de laboratorio húmedo y aportar corrección en tiempo real. Diciembre de 2025: OpenAI mostró a GPT-5 iterando sobre experimentos de laboratorio húmedo, logrando una mejora de eficiencia de 79x mediante optimización de protocolos impulsada por IA. Patrón novato-vs-experto: la IA aporta mayor uplift relativo a los novatos pero mayor capacidad absoluta a los expertos.

**Tipo:** Aprendizaje
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 18 · 17 (WMDP), Fase 18 · 18 (marcos de seguridad), Fase 18 · 28 (ecosistema)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Describir la narrativa del uplift biológico 2024-2025: "uplift leve" -> "a punto de" -> "uplift de 2.53x insuficiente para descartar ASL-3".
- Describir el informe de ciber de Anthropic de noviembre de 2025: automatización por actores vinculados a China de hasta el 90% de una campaña de ciberataque.
- Describir la erosión de la brecha de ejecución en química/bio: corrección en tiempo real de experimentos de laboratorio húmedo mediante visión.
- Enunciar la asimetría entre uplift relativo al novato y capacidad absoluta al experto y su implicación para la construcción de casos de seguridad.

## El problema

La Lección 17 es la metodología de medición. La Lección 30 es el estado de la medición en 2026. El panorama cambió de manera sustancial entre 2024 y finales de 2025: tres de los cuatro dominios cruzaron un umbral que los marcos de 2024 no anticipaban.

## El concepto

### Narrativa del uplift en bio/química

Tres fases (repetidas de la Lección 17 por coherencia):

1. **2024: "uplift leve".** Las primeras evaluaciones de Preparedness/RSP reportaron pequeñas ventajas para los novatos frente a la búsqueda en internet.
2. **Abril de 2025: "a punto de".** OpenAI PF v2 advirtió que los modelos estaban "a punto de ayudar de manera significativa a los novatos a crear amenazas biológicas conocidas".
3. **Ensayo de Anthropic de 2025 sobre adquisición de armas biológicas.** Estudio controlado con novatos; 2.53x de uplift en tareas de la fase de adquisición; insuficiente para descartar ASL-3.

El cambio es cualitativo: "leve" evolucionó a "plausiblemente facilitador" en dieciocho meses, incluso sin un avance en capacidades.

### Erosión de la brecha de ejecución en química/bio

Defensa histórica: la información es necesaria pero no suficiente; la habilidad de ejecutar el protocolo bloquea a los novatos. Los modelos frontera de 2025 con visión rompen parcialmente esta defensa:

- **Corrección de protocolos en tiempo real.** GPT-5.2, Gemini 3 Pro, Claude Opus 4.5 y Grok 4.1 pueden observar video de laboratorio húmedo y señalar errores a mitad del procedimiento.
- **Demostración de OpenAI de diciembre de 2025.** GPT-5, iterando sobre experimentos de laboratorio húmedo, logra una mejora de eficiencia de 79x mediante optimización de protocolos.

La implicación: la habilidad de ejecución como defensa se está erosinando. Persisten las brechas de adquisición y de equipamiento, pero la brecha de conocimiento tácito se está cerrando.

### Uplift en ciber (noviembre de 2025)

Informe de Anthropic de noviembre de 2025: actores estatales vinculados a China usaron la herramienta de codificación agéntica de Claude para automatizar el 80-90% de una campaña de ciberataque. La intervención humana fue necesaria en solo 4-6 pasos.

Implicaciones:
- La codificación agéntica es la primitiva de automatización de ataques. La asistencia previa de IA en ciber estaba limitada al nivel de fragmentos de código; los flujos de trabajo agénticos integran reconocimiento, explotación, postexplotación y exfiltración.
- Los 4-6 pasos humanos son el cuello de botella; futuras ganancias de capacidad reducirían ese número.
- Doble uso defensivo: el piloto de "trusted access" de OpenAI proporciona acceso a capacidades a organizaciones de seguridad verificadas (empresas establecidas de respuesta a incidentes, gobierno) para la defensa. La asimetría de acceso favorece a los defensores si el piloto escala.

El lado defensivo de este trabajo comienza con leer código compilado que tienes permiso de analizar. La vía de ingeniería inversa de la Fase 13 lo enseña sobre programas que construyes tú mismo, únicamente con análisis estático: un lector de ELF en la [Lección 13.32](../../../13-tools-and-protocols/32-program-anatomy-elf-from-scratch/docs/en.md), el desensamblado en la [Lección 13.33](../../../13-tools-and-protocols/33-disassembly-and-control-flow/docs/en.md), la elevación a pseudocódigo en la [Lección 13.34](../../../13-tools-and-protocols/34-lifting-to-pseudocode/docs/en.md), y un registro de evidencia que mantiene separados los hechos observados de los inferidos en la [Lección 13.35](../../../13-tools-and-protocols/35-evidence-confidence-and-unknowns/docs/en.md). La máquina de [Dentro de un descompilador](https://aiengineeringfromscratch.com/inside-a-decompiler) muestra el pipeline completo sobre una función. Un agente que hace este trabajo necesita el mismo registro, porque una descompilación que inspire confianza puede seguir basándose en una conjetura.

### Nuclear

El menos analizado de los cuatro dominios CBRN en la documentación pública. El modelo de amenaza es distinto: la adquisición de material fisible domina la dificultad, no la información. El uplift de la IA en la capa de información proporciona, en la práctica, un uplift limitado para novatos. Ningún informe de grandes laboratorios de 2024-2025 identifica un cruce de umbral específico en lo nuclear.

### Relativo al novato vs absoluto al experto

Un patrón en los cuatro dominios:

- **Uplift relativo al novato.** Alto. Multiplicativo. Según Anthropic 2025 en bio, 2.53x.
- **Capacidad absoluta del experto.** Techo alto. Un experto extrae más que un novato porque sabe qué preguntar y cómo interpretar.

Implicación para los casos de seguridad: abordar solo el uplift relativo al novato (mediante filtros de entrada, rechazos, incertidumbre) es insuficiente para el control de la capacidad absoluta del experto. Se requieren medidas adicionales: elicitation-hardening, capability unlearning (Lección 17) y protocolos de control (Lección 10).

### Síntesis entre dominios

| Dominio | 2024 | 2025 | Punto de inflexión |
|---|---|---|---|
| Bio | uplift leve | uplift de 2.53x, acercamiento a ASL-3 | automatización de la fase de adquisición |
| Química | uplift leve | erosión de la brecha de ejecución vía visión | corrección de laboratorio húmedo en tiempo real |
| Ciber | asistencia de código | automatización del 80-90% de la campaña | codificación agéntica |
| Nuclear | limitado | limitado | el cuello de botella del acceso al material se mantiene |

Tres dominios cruzaron umbrales. Uno permanece acotado por barreras no informativas.

### Dónde encaja esto en la Fase 18

La Lección 30 es la culminación: el panorama de doble uso actual al que toda lección previa contribuye midiendo, limitando o gobernando. Las Lecciones 17-18 aportan la medición y los marcos; las Lecciones 12-16 aportan las herramientas de evaluación; las Lecciones 24-25 aportan la capa regulatoria y de divulgación; la Lección 28 aporta el ecosistema de investigación. La Lección 30 es donde aterriza la evidencia.

```figure
an-uplift-asymmetry
```

## Úsalo

Sin código. Lee el informe de ciber de Anthropic de noviembre de 2025, la actualización de abril de 2025 del Preparedness Framework v2 de OpenAI y el resumen de AI x Bio 2025 del Council on Strategic Risks.

## Entrégalo

Esta lección produce `outputs/skill-dual-use-triage.md`. Dada una afirmación de capacidad de 2026 o un informe de incidente, hace un triaje a través de los cuatro dominios e identifica si la afirmación afecta al uplift relativo al novato, a la capacidad absoluta del experto, o a ambos.

## Ejercicios

1. Lee el informe de ciber de Anthropic de noviembre de 2025. Enumera los 4-6 pasos con intervención humana y argumenta cuál sería el primero en automatizarse en un modelo de próxima generación.

2. La brecha de ejecución en química/bio se erosiona vía visión. Diseña una evaluación que mida el uplift de conocimiento tácito sin cruzar los límites de ITAR/EAR.

3. El uplift nuclear parece acotado por el acceso al material. Argumenta a favor y en contra de la posición de que un futuro avance de la IA podría desplazar este cuello de botella.

4. Construye un caso de seguridad (de tres pilares, Lección 18) para un modelo frontera con capacidades cibernéticas que acote tanto el uplift de novatos como el de expertos.

5. Elige uno de los cuatro dominios y escribe un pronóstico de 2027 de un párrafo basado en la trayectoria 2024-2025. Identifica la evidencia que falsificaría tu pronóstico.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| Uplift | "la IA ayuda a los atacantes" | Aumento de la capacidad del atacante atribuible a la asistencia de la IA |
| Uplift relativo al novato | "multiplicativo" | Cuánto ayuda la IA a un novato frente al statu quo |
| Capacidad absoluta del experto | "techo" | Capacidad máxima que un experto puede extraer del modelo |
| Brecha de ejecución | "hacer vs saber" | Defensa histórica: la habilidad tácita de laboratorio húmedo bloquea a los novatos |
| Codificación agéntica | "ataques autónomos" | Ejecución autónoma multipaso de tareas cibernéticas |
| Fase de adquisición | "pasos previos a la síntesis" | Etapas de compra, equipamiento y permisos de una amenaza biológica |
| Trusted access | "piloto solo para defensores" | Programa de OpenAI de 2025 que da acceso a capacidades a defensores verificados |

## Lecturas adicionales

- [Anthropic — Informe de ciberamenazas de noviembre de 2025](https://www.anthropic.com/news/disrupting-AI-espionage) — automatización de campañas por actores vinculados a China
- [OpenAI — Preparedness Framework v2 (15 de abril de 2025)](https://openai.com/index/updating-our-preparedness-framework/) — bio "a punto de"
- [Anthropic — RSP v3.0 (febrero de 2026)](https://www.anthropic.com/responsible-scaling-policy) — umbrales de bio de ASL-3
- [Council on Strategic Risks — Resumen de AI x Bio 2025](https://councilonstrategicrisks.org/2025/12/22/2025-aixbio-wrapped-a-year-in-review-and-projections-for-2026/) — síntesis de fin de año