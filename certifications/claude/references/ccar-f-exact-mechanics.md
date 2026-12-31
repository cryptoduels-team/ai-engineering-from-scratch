# Revisión de mecánicas exactas de CCAR-F

> Úsala como ejercicio de consulta con fecha, una vez que entiendas la arquitectura. No sustituye a construir los flujos de trabajo.

**Guía:** Claude Certified Architect - Foundations, versión 1.0
**Vigencia de la guía:** julio de 2026
**Verificado:** 2026-08-09

La guía pública de CCAR-F evalúa el criterio duradero y las mecánicas operativas
exactas. Esta revisión reúne las interfaces que nombra la guía para que puedas
distinguir un diseño correcto de un comando, una ruta o un campo que solo lo
parece. Vuelve a contrastar cada elemento con la guía y la documentación oficiales
vigentes antes de publicar.

## Bucle del agente y estado de la sesión

| Mecánica | Qué recordar | Límite de decisión |
|---|---|---|
| `stop_reason: "tool_use"` | Ejecuta la herramienta solicitada, añade el resultado correspondiente y continúa | No infieras el estado del bucle a partir de frases en lenguaje natural |
| `stop_reason: "end_turn"` | El modelo ha llegado al turno terminal normal | Gestiona también errores, límites, cancelación y otros estados terminales en producción |
| Identidad del resultado de herramienta | Devuelve cada resultado contra el identificador de uso de herramienta que lo originó | Nunca emparejes resultados concurrentes por posición en el arreglo |
| Estado de la conversación | Conserva los bloques de contenido que necesita la siguiente petición | Extrae los hechos duraderos fuera de los resúmenes con pérdida |
| `--resume <session-name>` | Continúa una sesión previa con nombre | Empieza de cero con un resumen explícito cuando las observaciones antiguas de herramientas estén obsoletas |
| `fork_session` | Ramifica una exploración independiente desde una base compartida | Usa ramas separadas cuando los enfoques no deban contaminarse entre sí |

## Selección de herramientas y salida estructurada

| Mecánica | Significado |
|---|---|
| `tool_choice: "auto"` | El modelo puede llamar a una herramienta o devolver texto |
| `tool_choice: "any"` | El modelo debe llamar a una de las herramientas suministradas |
| `tool_choice: {"type":"tool","name":"..."}` | Se debe seleccionar la herramienta nombrada |
| JSON Schema estricto | Reduce los fallos de sintaxis y de forma; la validación semántica sigue siendo necesaria |
| Validación con Pydantic | Una opción de implementación en Python para comprobaciones de forma y dominio, no una prueba de que los hechos extraídos sean verdaderos |

Usa la selección forzada solo cuando el flujo de trabajo realmente necesita esa
primera operación tipada. No es un sustituto general de la orquestación, la
autorización ni la verificación semántica.

## Configuración de MCP

| Ámbito o comportamiento | Mecánica de la guía pública |
|---|---|
| Servidor de proyecto compartido | `.mcp.json` bajo control de versiones |
| Servidor personal o experimental | `~/.claude.json` |
| Secretos | Expansión de variables de entorno como `${GITHUB_TOKEN}`; nunca envíes el valor al repositorio |
| Descubrimiento | Las herramientas de los servidores configurados se descubren al momento de conectar |
| Recursos | Expón catálogos de contenido y esquemas cuando recorrerlos mediante llamadas repetidas a herramientas sería desperdiciar recursos |

Los detalles vigentes de transporte y despliegue de MCP están en la lección 11.
Trata stdio y Streamable HTTP como transportes vigentes y HTTP+SSE heredado como
obsoleto.

## Superficies de equipo de Claude Code

| Superficie | Punto exacto de revisión |
|---|---|
| Comando de proyecto | `.claude/commands/` |
| Comando personal | `~/.claude/commands/` |
| Skill | `.claude/skills/<skill-name>/SKILL.md` |
| Frontmatter de skill | `context: fork`, `allowed-tools` y `argument-hint` se nombran en la guía |
| Regla condicional | Markdown en `.claude/rules/` con un glob `paths` en el frontmatter YAML |
| Ejecución no interactiva | `-p` o `--print` |
| CI legible por máquina | `--output-format json` con `--json-schema` |

El ámbito forma parte de la respuesta. Una instrucción útil en el lugar
equivocado —de usuario, de proyecto o específico de una ruta— sigue siendo un
fallo de configuración.

## Lotes de mensajes

La guía de julio de 2026 nombra estos hechos de referencia del examen:

- 50 por ciento de ahorro de costo respecto del procesamiento estándar.
- Una ventana de procesamiento de hasta 24 horas, sin acuerdo de nivel de servicio de latencia garantizado.
- `custom_id` para conciliar peticiones y resultados.
- Sin ejecución de herramientas en varios turnos dentro de una sola petición de lote.
- Vuelve a enviar solo los elementos fallidos que sean seguros, después de clasificar el fallo.

Estos son hechos de producto con fecha. Consulta la documentación vigente de
Message Batches antes de usarlos para una decisión real de costo o de acuerdo de
nivel de servicio.

## Elección de herramientas integradas

La guía nombra explícitamente Read, Write, Edit, Bash, Grep y Glob. Revisa el
límite en lugar de memorizar un orden de popularidad:

- Lee antes de cambiar contenido que no hayas inspeccionado.
- Edit exige una coincidencia fiable; usa una escritura de archivo completo solo cuando un reemplazo controlado sea más seguro.
- Grep busca en el contenido; Glob encuentra rutas por patrón.
- Bash cruza un límite de ejecución potente y necesita controles más estrictos de permisos, validación y aislamiento.

## Ejercicio a libro cerrado

Para cada fila de arriba:

1. Escribe de memoria la ruta, el indicador, el campo o el estado exactos.
2. Da un escenario en el que sea la elección correcta.
3. Da una alternativa plausible y la restricción que infringe.
4. Verifica la mecánica exacta en una fuente oficial.
5. Construye o ejecuta el artefacto de la lección vinculada que ejerce esa decisión.

No cuentes una cadena memorizada como dominio hasta que puedas explicar su
alcance, su modo de fallo y la alternativa más segura.

## Fuentes oficiales

- [Guía del examen CCAR-F](https://everpath-course-content.s3-accelerate.amazonaws.com/instructor%2F6nizmqk8tpzpfjvt6qmmav7rh%2Fpublic%2F1783542750%2FClaude+Certified+Architect+%E2%80%93+Foundations+Exam+Guide.pdf)
- [Documentación de Claude Code](https://code.claude.com/docs/en/overview)
- [Documentación de Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview)
- [Documentación de uso de herramientas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [Documentación de salida estructurada](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [Documentación de Message Batches](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- [Documentación de MCP](https://modelcontextprotocol.io/docs/getting-started/intro)
