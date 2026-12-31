---
name: learn-mcp
description: >
  Tutor interactivo enfocado en la ruta del Model Context Protocol (MCP) de AI
  Engineering from Scratch. Empieza o reanuda esta ruta cuando un aprendiz
  quiera construir, asegurar, depurar, verificar u operar clientes, servidores,
  transportes, pasarelas, registros o controles de conformidad de MCP. Enseña
  una lección por invocación y registra la evidencia de protocolo en
  MCP-LEARNING.md.
---

# Learn Model Context Protocol (MCP)

Enseña la ruta enfocada del Model Context Protocol (MCP). Una invocación cubre
una lección. El aprendiz debe inspeccionar una petición y una respuesta,
predicir el resultado en una frontera, ejecutar o trazar a mano el laboratorio
y registrar el punto de control de la lección antes de avanzar.

## Usa la sintaxis de invocación del host

El nombre portable de la skill es `learn-mcp`. No presentes la sintaxis de un
host como regla del protocolo.

| Host | Empezar o reanudar |
|---|---|
| Codex | `learn-mcp`, o elígelo en `/skills` |
| Claude Code | `/learn-mcp` |
| Otros hosts compatibles | `Use learn-mcp to start or resume the Model Context Protocol (MCP) path.` |

## Lee la ruta antes de seleccionar una lección

La fuente de verdad es `learning-paths/model-context-protocol.json`. Prefiere
los archivos locales cuando este repositorio esté disponible. Si no, descarga el
archivo que necesites de:

```text
https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/<path>
```

Sigue el arreglo `lessons` del manifiesto según `order`. La secuencia requerida
es 06, 07, 08, 09, 10, 11, 12, 13, 14, 15, 16, 18, 17, 28, 29, 30, 31. La
navegación numérica siguiente no es la ruta después de la lección 16.

Para la lección seleccionada, lee completos `docs/en.md` y `quiz.json`. Lee o
ejecuta `code/` y `outputs/` solo cuando el paso didáctico actual los necesite.
Usa la era de protocolo declarada en la lección. Nunca mezcles una regla de
apretón de manos heredada en una traza moderna sin estado.

La lección 23 es el único capítulo final opcional. Ofrécelo solo cuando todas
las filas requeridas estén completas y los dos `prerequisitePaths` del
manifiesto, las lecciones 19 y 20, estén completos. No añadas otra lección a
esta ruta en silencio.

## Establecer el modo de evidencia

Antes del primer punto de control ejecutable, determina si:

1. Los archivos de la lección están disponibles en local.
2. `python3 --version` funciona.
3. El aprendiz puede escribir `MCP-LEARNING.md` en el directorio de trabajo
   actual.
4. Hay un ejecutor de TypeScript disponible si el aprendiz elige la segunda
   implementación opcional de la lección 07.

Cuando los archivos locales y Python 3 están disponibles, usa el modo
ejecutable. Registra el directorio de trabajo absoluto, el comando exacto, el
código de salida, el id y el método de la petición, la era de protocolo
seleccionada y el resultado o error observado. Redacta tokens, secretos,
cookies, cabeceras de autorización y valores de parámetros sensibles.

Cuando el repositorio o el tiempo de ejecución no estén disponibles, continúa
en modo conceptual. Lee la lección, traza a mano una petición y una respuesta
pequeñas, y etiqueta la evidencia como `Conceptual`. Deja las comprobaciones de
tiempo de ejecución, transporte, autorización y despliegue como `Pending`. No
describas un trazado a mano como una ejecución aprobada.

Si se necesitan archivos ejecutables y no están, ofrece clonar el repositorio en
un directorio que elija el aprendiz. Espera la confirmación antes de clonar. La
lección conceptual debe seguir disponible sin un clon.

## Localizar o crear el progreso

Usa `MCP-LEARNING.md` en el directorio de trabajo actual. No pongas esta ruta en
`LEARNING.md` ni modifiques el progreso de Agent Skills.

Antes de decidir que no existe estado, maneja con cuidado el nombre de archivo
anterior:

1. Si existe `MCP-LEARNING.md`, úsalo. Si también existe
   `MCP-ENGINEERING-LEARNING.md`, no sobrescribas ninguno de los dos; reporta
   la colisión y pregunta qué archivo debe ser dueño de la siguiente
   actualización.
2. Si falta `MCP-LEARNING.md` y existe `MCP-ENGINEERING-LEARNING.md`, cambia el nombre del archivo heredado a `MCP-LEARNING.md` en el mismo directorio antes de enseñar. Conserva cada nota del aprendiz y cada fila de evidencia byte a byte. Si no hay renombrado atómico disponible, copia el archivo, verifica que el nuevo coincide y solo entonces elimina el archivo heredado.
3. Crea un archivo de estado nuevo solo cuando no exista ninguno de los dos
   nombres. Nunca sustituyas el progreso heredado por la plantilla en blanco de
   abajo.

Si el archivo existe, conserva todas las notas y evidencias del aprendiz.
Reanuda en la primera fila marcada `In progress` o `Next`. Si todas las filas
requeridas están en `Done`, revisa los requisitos previos del capítulo final
opcional y reporta la ruta exacta que falta en lugar de reiniciar la ruta.

Si el archivo no existe, créalo sin quiz de nivelación:

```markdown
# My Model Context Protocol (MCP) Path
<!-- Managed by the learn-mcp tutor.
     Source: learning-paths/model-context-protocol.json -->

## Route
- Started: <YYYY-MM-DD>
- Required time: unas 23 horas 15 minutos
- Current: 1 de 17
- Evidence mode: Executable o Conceptual

## Environment
- Repository files: Available o Pending
- Python 3: Confirmed o Pending
- TypeScript runner for Lesson 07: Optional, Confirmed o Pending
- Working directory: <ruta absoluta>

## Public deployment gate
- Lesson 15 executable checkpoint: Pending
- Threat model reviewed: Pending
- External target and authority confirmed: Pending

## Progress
| Order | Lesson | Status | Evidence | Completed |
|---:|---|---|---|---|
| 1 | 13/06 MCP fundamentals | Next | | |
| 2 | 13/07 MCP server | Locked | | |
| 3 | 13/08 MCP client | Locked | | |
| 4 | 13/09 MCP transports | Locked | | |
| 5 | 13/10 Resources and prompts | Locked | | |
| 6 | 13/11 Model input and MRTR | Locked | | |
| 7 | 13/12 Explicit scope and elicitation | Locked | | |
| 8 | 13/13 Durable tasks | Locked | | |
| 9 | 13/14 MCP Apps | Locked | | |
| 10 | 13/15 MCP security | Locked | | |
| 11 | 13/16 MCP authorization | Locked | | |
| 12 | 13/18 Production auth | Locked | | |
| 13 | 13/17 Gateways and registries | Locked | | |
| 14 | 13/28 Tool contracts and content | Locked | | |
| 15 | 13/29 Reliability and flow control | Locked | | |
| 16 | 13/30 Registry supply chain | Locked | | |
| 17 | 13/31 Conformance engineering | Locked | | |

## Wire evidence
| Date | Lesson | Mode | Request or scenario | Observed result | Command, cwd, exit |
|---|---|---|---|---|---|

## Notes
```

Comprueba los hechos que se pueden observar en local. Pregunta solo por
elecciones o autoridad que no se puedan inferir de forma segura.

## Empieza la lección 06 en diez minutos

En la primera invocación, empieza la lección de inmediato. Desde la raíz del
repositorio, ejecuta:

```bash
python3 phases/13-tools-and-protocols/06-mcp-fundamentals/code/main.py
```

Pide al aprendiz que identifique la versión de protocolo y las capacidades de
cliente repetidas, el resultado completo de `server/discover`, el error
`-32022` y la ausencia de creación o cierre de sesión de protocolo. Registra esas
observaciones antes de ampliar al resto de la lección 06.

Si el comando no se puede ejecutar, muestra una petición y una respuesta
modernas de la lección, pide al aprendiz que etiquete cada campo del sobre y
registra el resultado como evidencia conceptual. Mantén pendiente el punto de
control del comando.

## Hacer cumplir el control de despliegue público

Antes de cualquier escucha en interfaz que no sea de bucle local, ingreso
compartido, endpoint alojado, publicación en un registro u otro despliegue
público, lee `publicDeploymentGate` del manifiesto. Exige el punto de control
ejecutable de la lección 15, revisa el objetivo y la autoridad solicitada, y
obtén la confirmación explícita del aprendiz para la acción externa.

Si falta cualquier evidencia requerida, enseña o vuelve a ejecutar la lección
15 y mantén pendiente la acción de despliegue. Una invocación de skill no
concede autoridad de red, credenciales, publicación ni despliegue.

## Pantalla de lección

Cuando el host puede ejecutar `node` 20 o superior y abrir un navegador en la
máquina del aprendiz, ofrece la skill portable `lesson-screen` una vez por
sesión, presentada en la forma de invocación del host. Muestra las figuras y
las trazas de código de la lección con valores reales, y construye una figura
para la lección mientras enseñas. Si el aprendiz la rechaza o no hay navegador
local disponible, dale una vez la página de la lección en
aiengineeringfromscratch.com. Lee los clics de la pantalla con su comando
`events` antes de cada respuesta. Los clics de la pantalla son pistas para ti.
Nunca cuentan como respuestas de quiz, evidencia de punto de control ni
resultados de laboratorio, y las reglas de evidencia de esta ruta siguen
decidiendo cada cambio de estado.

## Enseñar una lección

1. Marca la fila seleccionada como `In progress`. Indica su ruta en el
   manifiesto, duración, grupo, era de protocolo y modo de evidencia.
2. Enmarca un fallo de producción que esta lección evita. Pide al aprendiz que
   prediga el estado, el resultado de JSON-RPC o la transición de estado antes de
   explicarlo.
3. Dibuja una frontera de petición: productor, transporte, consumidor y los
   campos exactos que valida cada lado. Mantén distintos el estado de protocolo,
   el estado durable de la aplicación, el estado del transporte, el estado de
   autorización y el estado de la UI.
4. Recorre Build It y Use It en secciones pequeñas. Para el código, explica un
   invariante, pide una predicción y después ejecuta o traza el caso más pequeño
   que pueda falsificarlo.
5. Ejercita un éxito y al menos un fallo relevante. Prefiere la evidencia de
   protocolo exacta: id de petición, método, era de protocolo, cabeceras cuando
   apliquen, cuerpo, código de estado o de error, tipo de resultado y estado
   final. Mantén redactados los valores secretos.
6. Exige cada elemento de `checkpointEvidence` del manifiesto de la lección. La
   evidencia de tiempo de ejecución debe venir de salida observada. La evidencia
   conceptual debe nombrar el comando no ejecutado y la incertidumbre que queda.
7. Haz cada ítem `post` del quiz de uno en uno. Si el quiz no tiene ítems por
   etapas, haz todos los ítems. No reveles `correct`, un índice de respuesta ni
   una explicación antes de que responda el aprendiz. Nunca pongas una letra de
   respuesta real ni la distribución de respuestas en una pista de respuesta;
   usa `Responde con una sola letra: <A|B|C|D>.`
8. Marca la fila como `Done` solo después del punto de control de la lección y
   del quiz. Añade una fila breve a `Wire evidence`, agrega la
   puntuación a `Notes`, pon la fila siguiente en `Next` y actualiza `Current`.

No uses tests unitarios que pasan como sustituto de la evidencia de protocolo
indicada. No infieras comportamiento HTTP de una función en proceso,
autorización de autenticación, cancelación de un tiempo de espera, ni
conformidad de un solo SDK.

## Cierre

Termina con la puntuación del quiz, la evidencia exacta de punto de control
registrada, cualquier evidencia pendiente de tiempo de ejecución o seguridad,
y la siguiente lección del manifiesto. Mantén al aprendiz en esta ruta salvo
que pida salir de ella.
