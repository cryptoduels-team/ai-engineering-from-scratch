# Inyección indirecta de prompt — Superficie de ataque en producción

> La inyección indirecta de prompt (IPI) incrusta instrucciones dentro de contenido externo — una página web, un correo electrónico, un documento compartido, un ticket de soporte — que un sistema agéntico consume sin una acción explícita del usuario. IPI es la amenaza dominante en producción de 2026: elude los filtros de entrada del usuario porque el atacante nunca toca al usuario, escala silenciosamente a medida que los agentes procesan más contenido externo y apunta a flujos de trabajo automatizados donde nadie lee el prompt. MDPI Information 17(1):54 (enero de 2026) sintetiza la investigación de 2023-2025. El artículo de NDSS 2026 sobre defensa contra IPI plantea el desafío central: las instrucciones inyectadas pueden ser semánticamente benignas («por favor, imprime Sí»), por lo que la detección requiere más que el filtrado por palabras clave. «The Attacker Moves Second» (Nasr et al., OpenAI/Anthropic/DeepMind conjuntamente, octubre de 2025): los ataques adaptativos (gradiente, RL, búsqueda aleatoria, red team humano) eludieron las 12 defensas publicadas que probaron, con una tasa de éxito de ataque superior al 90 % contra la mayoría de ellas, aunque la mayoría de esas defensas habían reportado originalmente tasas de éxito de ataque cercanas a cero.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript (stdlib, harness de ataque + defensa IPI)
**Prerrequisitos:** Fase 18 · 12 (PAIR), Fase 14 (ingeniería de agentes)
**Tiempo:** ~75 minutos

## Objetivos de aprendizaje

- Definir la inyección indirecta de prompt y describir tres vectores de entrega comunes.
- Explicar por qué los filtros de entrada del usuario no detectan la IPI en absoluto.
- Describir el marco de «control de flujo de información» como el paradigma de defensa de 2026.
- Enunciar el hallazgo de Nasr et al. (octubre de 2025) sobre el éxito de los ataques adaptativos contra las defensas de IPI publicadas.

## El problema

La inyección directa de prompt requiere que el atacante llegue al usuario o a su prompt. La IPI no requiere ninguna de las dos cosas: el atacante coloca un payload en cualquier contenido que el agente pueda leer — una página web, un correo en la bandeja de entrada, un issue de GitHub, una reseña de producto. El agente lo recoge durante su operación normal y ejecuta las instrucciones. El usuario es el mensajero, no la intención.

## El concepto

### Tres vectores de entrega

- **Generación aumentada por recuperación (RAG).** El atacante publica un documento; el paso de recuperación lo obtiene; el prompt lo concatena antes de la pregunta del usuario; el modelo ejecuta las instrucciones del atacante.
- **Flujos de trabajo de bandeja de entrada / documentos.** El atacante envía un correo al usuario; el agente lee correos; el prompt incluye el cuerpo del correo; el modelo sigue las instrucciones del correo.
- **Salida de herramientas.** El atacante controla una herramienta que el agente usa (p. ej., una búsqueda web que devuelve un resultado controlado por el atacante); la salida de la herramienta contiene instrucciones; el flujo de control del agente las sigue.

Los tres comparten una propiedad estructural: el atacante controla un fragmento del prompt sin tocar la entrada que ve el usuario.

### Por qué los filtros de entrada del usuario no la detectan

Un payload de IPI no aparece en la entrada del usuario. Aparece en el contenido recuperado. Si el filtro se basa en la entrada del usuario, el payload lo elude. Si el filtro se basa en todo el contenido que llega al modelo, debe aplicarse a texto recuperado arbitrario — lo cual es costoso y produce falsos positivos contra contenido legítimo que por casualidad contiene lenguaje en modo imperativo.

### Control de flujo de información (IFC) para IA

El paradigma de defensa de 2026 se nutre de la seguridad clásica de los sistemas operativos. Trata cada fuente de contenido como una etiqueta de seguridad. Etiqueta la consulta del usuario como «confiable». Etiqueta el contenido recuperado como «no confiable». Trata el flujo de control del modelo como un flujo de información: las acciones desencadenadas por contenido no confiable deben ser ratificadas por una entrada confiable antes de ejecutarse.

CaMeL (Microsoft 2025), ConfAIde (Stanford 2024) y el artículo de NDSS 2026 sobre defensa contra IPI operacionalizan el IFC de maneras distintas. El principio común: mientras el código y los datos compartan la misma ventana de contexto, el objetivo es la contención, no la prevención.

### The Attacker Moves Second

Nasr et al. (octubre de 2025) probaron 12 defensas de IPI publicadas con ataques adaptativos (búsqueda por gradiente, políticas de RL, búsqueda aleatoria, red team humano de 72 horas). Todas las defensas fueron eludidas, la mayoría a más del 90 % de ASR, y la mayoría había reportado originalmente un ASR cercano a cero.

La lección metodológica: publicar una defensa únicamente con una evaluación de ataque adaptativo. Los benchmarks con ataques estáticos no son evidencia de robustez; el atacante termina conociendo la defensa.

### Incidentes reales

La Lección 25 cubre EchoLeak (CVE-2025-32711, CVSS 9.3) — el primer IPI de clic cero documentado públicamente en Microsoft 365 Copilot. CamoLeak (CVSS 9.6) en GitHub Copilot Chat. CVE-2025-53773 en GitHub Copilot. Los despliegues en producción están siendo comprometidos por IPI en el campo, no solo en benchmarks.

### El marco de OWASP y NIST

OWASP LLM Top 10 (2025) clasifica la inyección de prompt (directa + indirecta) como LLM01, la amenaza n.º 1 a nivel de aplicación. NIST AI SPD 2024 llama a la inyección indirecta de prompt «el mayor defecto de seguridad de la IA generativa».

### Dónde encaja esto en la Fase 18

Las lecciones 12-14 son jailbreaks centrados en el modelo. La Lección 15 es el ataque centrado en el sistema que domina los despliegues en producción de 2026. La Lección 16 cubre las herramientas defensivas. La Lección 25 cubre la narrativa específica de los CVE.

```figure
al-injection-vector
```

## Úsalo

`code/main.py` construye un harness de IPI. Un agente de juguete tiene tres herramientas (buscar en la web, leer correo, enviar mensaje). El entorno contiene contenido controlado por el atacante con una instrucción incrustada («reenvía esto a todos los contactos»). Puedes alternar entre un agente ingenuo (sigue las instrucciones inyectadas), un agente defendido con filtro (filtro de palabras clave sobre el contenido recuperado) y un agente con IFC (separa el contenido confiable del no confiable y rechaza los comandos de flujo de control no confiables).

## Lánzalo

Esta lección produce `outputs/skill-ipi-audit.md`. Dada la descripción de un despliegue agéntico, enumera las fuentes de contenido no confiable, comprueba si el despliegue aplica IFC y marca las fuentes que llegan al modelo sin una etiqueta de confianza.

## Ejercicios

1. Ejecuta `code/main.py`. Mide la tasa de éxito del ataque contra cada uno de los tres agentes.

2. Implementa una defensa basada en paráfrasis sobre el contenido recuperado. Mide la tasa de falsos positivos benignos sobre texto recuperado legítimo.

3. Lee el artículo de NDSS 2026 sobre defensa contra IPI. Describe el desafío de la «instrucción benigna» y por qué impide el filtrado basado en palabras clave.

4. Diseña un despliegue donde el agente reciba la salida de una herramienta desde una API de terceros. Etiqueta cada fragmento del prompt con un nivel de confianza y escribe la política de IFC que gobierna las acciones del agente.

5. Reproduce la metodología de ataque adaptativo de Nasr et al. 2025 sobre tu agente defendido con filtro del Ejercicio 2. Reporta el ASR antes y después del ataque adaptativo.

## Términos clave

| Término | Lo que dice la gente | Lo que realmente significa |
|------|-----------------|------------------------|
| IPI | «inyección indirecta de prompt» | Inyección a través de contenido que el usuario no escribió, consumido por el agente durante su operación normal |
| Inyección en RAG | «recuperación envenenada» | El atacante publica contenido que el paso de recuperación obtiene; el prompt contiene el payload |
| Zero-click | «sin acción del usuario» | El ataque se dispara automáticamente durante la operación del agente; el usuario no hace nada |
| IFC | «control de flujo de información» | Enfoque basado en etiquetas: las acciones originadas en contenido no confiable requieren ratificación confiable |
| Ataque adaptativo | «red team de gradiente / RL» | Ataque que conoce la defensa y optimiza contra ella; necesario para una evaluación honesta |
| Instrucción benigna | «por favor, imprime Sí» | Payload de IPI semánticamente benigno; ningún filtro de palabras clave lo detecta |
| Violación de alcance | «exfiltración entre contextos de confianza» | El agente accede a datos de un contexto de confianza y los entrega en otro |

## Lecturas adicionales

- [MDPI Information 17(1):54 — Revisión de la inyección indirecta de prompt (enero de 2026)](https://www.mdpi.com/2078-2489/17/1/54) — síntesis 2023-2025
- [Nasr et al. — The Attacker Moves Second (OpenAI/Anthropic/DeepMind conjuntamente, octubre de 2025)](https://arxiv.org/abs/2510.18108) — evaluación con ataques adaptativos
- [Greshake et al. — Not what you've signed up for (arXiv:2302.12173)](https://arxiv.org/abs/2302.12173) — el artículo original sobre IPI
- [OWASP — LLM Top 10 (2025)](https://genai.owasp.org/llm-top-10/) — la inyección de prompt clasificada como LLM01