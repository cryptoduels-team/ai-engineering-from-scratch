# Modos de fallo: por qué se rompen los agentes

> MASFT (Berkeley, 2025) cataloga 14 modos de fallo multiagente en 3 categorías. La taxonomía de Microsoft documenta cómo los fallos existentes de la IA se amplifican en entornos agénticos. Los datos de campo de la industria convergen en cinco modos recurrentes: acciones alucinadas, expansión de alcance, errores en cascada, pérdida de contexto y mal uso de herramientas.

**Tipo:** Aprender + Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 05 (Self-Refine y CRITIC), Fase 14 · 24 (Observabilidad)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Nombrar las tres categorías de fallo de MASFT y al menos cuatro modos específicos en cada una.
- Explicar por qué el fallo agéntico amplifica los modos de fallo ya existentes de la IA (sesgo, alucinación).
- Describir los cinco modos recurrentes en la industria y sus mitigaciones.
- Implementar un detector con stdlib que etiquete trazas de agentes con modos de fallo.

## El problema

Los equipos ponen en producción agentes que funcionan en el 90% de las trazas. Los fallos del 10% restante no son ruido aleatorio — caen en un pequeño número de categorías recurrentes. Una vez que sabes nombrarlos, puedes monitorizarlos y corregirlos.

## El concepto

### MASFT (Berkeley, arXiv:2503.13657)

Taxonomía de fallos de sistemas multiagente (Multi-Agent System Failure Taxonomy). 14 modos de fallo agrupados en 3 categorías. Kappa de Cohen entre anotadores de 0.88 — las categorías se distinguen de forma fiable.

Tesis central: los fallos son defectos de diseño fundamentales de los sistemas multiagente, no limitaciones de los LLM que se resuelvan con mejores modelos base.

### Taxonomía de Microsoft de los modos de fallo en sistemas de IA agéntica

- Los fallos existentes de la IA (sesgo, alucinación, fuga de datos) se amplifican en entornos agénticos.
- Surgen nuevos fallos propios de la autonomía: acciones no intencionadas a gran escala, mal uso de herramientas, deriva de misión.
- El libro blanco es el registro de riesgos de los productos agénticos.

### Caracterización de fallos en IA agéntica (arXiv:2603.06847)

- Los fallos surgen de la orquestación, de la evolución del estado interno y de la interacción con el entorno.
- No solo se trata de "código malo" o de "salida mala del modelo".

### Estudio de alucinaciones en agentes LLM (arXiv:2509.18970)

Dos manifestaciones principales:

1. **Desviación en el seguimiento de instrucciones** — el agente no sigue el system prompt.
2. **Mal uso del contexto de largo alcance** — el agente olvida o aplica mal el contexto de turnos anteriores.

Errores de subintención: Omisión (paso omitido), Redundancia (paso repetido), Desorden (pasos fuera de orden).

### Los cinco modos recurrentes en la industria

Los análisis de campo 2024-2026 de Arize, Galileo y NimbleBrain convergen en:

1. **Acciones alucinadas.** El agente invoca una herramienta que no existe o fabrica argumentos.
2. **Expansión de alcance.** El agente amplía la tarea más allá de lo que pidió el usuario (crea PRs extra, envía correos de más).
3. **Errores en cascada.** Una llamada errónea desencadena efectos aguas abajo. Una alucinación de un SKU fantasma dispara cuatro llamadas a la API — un incidente de varios sistemas.
4. **Pérdida de contexto.** Las tareas de horizonte largo olvidan las restricciones de los primeros turnos.
5. **Mal uso de herramientas.** Llama a la herramienta correcta con argumentos incorrectos, o directamente a la herramienta equivocada.

El fallo en cascada es el modo letal. Los agentes no distinguen entre "he fallado" y "la tarea es imposible", y a menudo alucinan un mensaje de éxito ante errores 400 para cerrar el ciclo.

### Mitigación: puertas de verificación en cada paso

Puertas de verificación automatizadas en cada paso de una cadena de razonamiento, comprobando la fundamentación fáctica contra el estado del entorno. En concreto:

- Clasificador de seguridad por paso (Lección 21).
- Validación de argumentos de las llamadas a herramientas (Lección 06).
- Contrastar el contenido recuperado con hechos conocidos (Lección 05, CRITIC).
- Detectar la alucinación de éxito volviendo a sondear el estado (¿se creó realmente el archivo?).

### Dónde falla la monitorización de fallos

- **Etiquetar solo los fallos que interrumpen la ejecución.** La mayoría de los fallos de los agentes producen salidas que parecen válidas. Hacen falta comprobaciones a nivel de contenido.
- **No tener línea base.** La detección de deriva necesita un último estado bueno conocido; sin él no puedes afirmar "esto va a peor".
- **Alertar en exceso.** Cada fallo genera una alerta de pager. Agrupar y limitar la tasa.

```figure
failure-cascade
```

## Constrúyelo

`code/main.py` implementa un etiquetador de modos de fallo con stdlib:

- Un conjunto de datos sintético de trazas que cubre los cinco modos.
- Funciones detectoras por modo (patrones de firma sobre llamadas a herramientas, salidas y acciones repetidas).
- Un etiquetador que asigna etiquetas a cada traza y reporta la distribución de modos.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

Salida: etiquetas por traza + distribución agregada, una reproducción barata de lo que el clustering de trazas de Phoenix revela.

## Utilízalo

- **Phoenix** para clustering de deriva en producción (Lección 24).
- **Langfuse** para replay de sesiones + anotación.
- **Personalizado** para firmas específicas del dominio que tu plataforma de observabilidad no puede detectar.

## Sácalo a producción

`outputs/skill-failure-detector.md` genera detectores de modos de fallo adaptados a tu dominio, conectados a un almacén de trazas.

## Ejercicios

1. Añade un detector de "alucinación de éxito": el agente devuelve éxito pero el estado objetivo no ha cambiado.
2. Etiqueta 100 trazas reales de un producto que hayas construido. ¿Qué modo domina? ¿Cuánto cuesta corregirlo?
3. Implementa una métrica de "radio de cascada": dado un fallo en el paso N, ¿a cuántos pasos aguas abajo afectó?
4. Lee los 14 modos de fallo de MASFT. Elige tres que se apliquen a tu producto. Escribe detectores.
5. Conecta un detector a un job de CI: haz fallar el build si >=5% de las trazas etiquetan algún modo.

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|------|------------------------|
| MASFT | "Taxonomía de fallos multiagente" | Categorización de Berkeley de 14 modos |
| Error en cascada | "Fallo dominó" | Un primer error se propaga a lo largo de N pasos |
| Pérdida de contexto | "Se olvidó la restricción" | Un turno de horizonte largo pierde datos de los primeros turnos |
| Mal uso de herramientas | "Herramienta equivocada / argumentos equivocados" | Llamada válida, invocación incorrecta |
| Alucinación de éxito | "Finalización fingida" | El agente declara éxito ante un 400; el estado no cambia |
| Expansión de alcance | "Va más allá de lo pedido" | El agente hace más de lo que se le pidió |
| Desviación en el seguimiento de instrucciones | "Desobediencia" | Ignora el system prompt o una restricción del usuario |
| Errores de subintención | "Bugs del plan" | Omisión, redundancia y desorden en la ejecución del plan |

## Lecturas adicionales

- [Cemri et al., MASFT (arXiv:2503.13657)](https://arxiv.org/abs/2503.13657) — 14 modos de fallo, 3 categorías
- [Microsoft, Taxonomía de los modos de fallo en sistemas de IA agéntica](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf) — registro de riesgos
- [Arize Phoenix](https://docs.arize.com/phoenix) — clustering de deriva en la práctica
- [Anthropic, Construcción de agentes eficaces](https://www.anthropic.com/research/building-effective-agents) — cuándo los patrones más simples evitan por completo estos modos