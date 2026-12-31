# Cómo adaptar MCP a las necesidades de la tarea

> Cuatro preguntas, quién inicia la llamada, qué tan sensible son los datos, cuánto corre el trabajo, y si una persona necesita verlo, convierten una petición vaga en una elección específica de primitiva, transporte, camino de auth y extensión.

**Tipo:** Referencia
**Idiomas:** Python
**Prerequisitos:** Lección 28
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Mapear siete familias de casos de uso operativos, herramientas para desarrolladores, acceso a datos, sistemas empresariales de registro, automatización de flujo de trabajo de larga duración, UIs interactivas, flujos reutilizables e integración máquina a máquina, a la primitiva, el transporte y la extensión que le corresponden a cada uno
- Elegir entre una herramienta, un recurso y un prompt preguntando quién controla la acción: el modelo, la aplicación o el usuario
- Reconocer cuándo MCP es la herramienta equivocada para un trabajo y nombrar a qué debería recurrir en su lugar un equipo
- Razonar sobre las cuatro preocupaciones operativas, camino de autorización, alcance de caché, consentimiento y observabilidad, que cualquier diseño de caso de uso tiene que responder
- Leer un resultado server/discover y un intercambio tools/call y conectar sus pistas de caché y declaraciones de extensión de vuelta al caso de uso que los produjo

## El problema

Un equipo que ya aprendió las formas de mensaje de MCP choca con una pregunta más difícil en el momento en que un proyecto real aterriza en su escritorio: dado este trabajo, ¿cuál de las formas del protocolo encaja de verdad? Las reglas del protocolo valen por igual para una consulta de cinco segundos y una tubería de veinte minutos, así que nada en el envoltorio JSON-RPC fuerza la elección por sí solo. A la instinto, dos errores aparecen constantemente. Algunos equipos recurren a una herramienta para todo, incluidos datos que un host debería simplemente leer al contexto por su cuenta, así que cada recuperación se vuelve una decisión del modelo en vez de una de la aplicación, y cada respuesta cuesta un viaje de ida y vuelta que el modelo tiene que pedir por nombre. Otros equipos tratan MCP como la capa de integración por defecto para problemas que nunca salen de un proceso, envolviendo un formateador de moneda o una plantilla de cadena en un servidor que nadie más llamará jamás, y pagan el overhead de un protocolo por cero beneficio de interoperabilidad. El trabajo operativo real también apila preocupaciones que las formas básicas de mensaje no resuelven por sí solas: quién autoriza una llamada cuando ninguna persona está mirando, si la lista en caché de la semana pasada es segura de reutilizar para este usuario, y cómo un auditor traza un resultado de vuelta a la petición que lo produjo. Este dominio es la parte del examen que comprueba si un candidato puede responder esas preguntas a partir de una descripción del trabajo, no a partir de un diagrama ya etiquetado con la respuesta correcta.

## El concepto

Empieza con una regla ya ganada en este curso: las herramientas están controladas por el modelo, los recursos son impulsados por la aplicación, y los prompts están controlados por el usuario. Esa separación responde la primera y más grande pregunta que hace un caso de uso, quién se supone que decide que esta capacidad corre. Una búsqueda de código a la que el modelo recurre a mitad de conversación es una herramienta. El estado actual de un ticket que el host deja caer discretamente al contexto antes de que el modelo responda nunca es un recurso. Una lista de comprobación de revisión de código que el usuario elige explícitamente de un menú es un prompt, y cuando esa lista es realmente un procedimiento de varios pasos catalogado con archivos de apoyo en vez de una sola plantilla, la extensión Skills over MCP (`io.modelcontextprotocol/skills`) sirve sus instrucciones a través de la misma llamada `resources/read` que esta ruta ya cubre, descubrible primero a través de `skills/list` y `skills/get`.

Cuatro preguntas más completan el diseño. ¿El sistema que esto envuelve vive en la misma máquina que el host, o en algún lugar remoto? Un filesystem local o una base de datos local responden con stdio, y las implementaciones stdio no deberían correr un flujo de OAuth en absoluto, leen credenciales del entorno. Un sistema remoto responde con Streamable HTTP, y ahora la autorización entra en escena: una persona aprobando una redirección consigue el flujo interactivo de OAuth 2.1 del marco central, un trabajo en segundo plano con nadie mirando consigue la extensión de autorización OAuth client credentials (`io.modelcontextprotocol/oauth-client-credentials`), y una organización con un proveedor de identidad central consigue la extensión Enterprise-Managed Authorization (`io.modelcontextprotocol/enterprise-managed-authorization`) en vez de pedirle a cada empleado que otorgue cada servidor individualmente.

¿Cuánto toma el trabajo? Una llamada que puede terminar dentro de un par petición-respuesta se queda como un resultado simple. Una tubería de despliegue o una importación por lotes que puede correr minutos devuelve un `CreateTaskResult` de la extensión de tareas (`io.modelcontextprotocol/tasks`) en vez de eso, para que el cliente sondee un `taskId` durable en vez de sostener una conexión abierta contra un timeout:

```json
{
  "jsonrpc": "2.0",
  "id": 9,
  "result": {
    "resultType": "task",
    "taskId": "task_4471",
    "status": "working",
    "ttlMs": 3600000,
    "pollIntervalMs": 2000
  }
}
```

¿El resultado necesita una superficie interactiva? Un número o un párrafo corto se queda como contenido simple. Un tablero que un usuario realmente quiere recorrer con clics llama a MCP Apps (`io.modelcontextprotocol/ui`), una herramienta cuya definición apunta a un recurso `ui://` que el host dibuja en un iframe aislado, pero solo una vez que quien llama declara la extensión:

```json
{
  "_meta": {
    "io.modelcontextprotocol/clientCapabilities": {
      "extensions": { "io.modelcontextprotocol/ui": {} }
    }
  }
}
```

Un servidor que ofrece esto bien aún responde a quien llama nunca declaró ese bloque con contenido de texto ordinario en vez de un error, la degradación elegante que el marco de extensiones espera de ambos lados.

¿Qué tan sensible son los datos, y hay una persona presente para opinar? Los resultados sensibles llevan `cacheScope: "private"` en cualquiera de las seis operaciones cacheables que los produjo, nunca como control de acceso por sí solo, solo como la promesa de no entregar la respuesta en caché de un usuario a otro. Una persona presente para una acción sensible o lenta vale una elicitation MRTR confirmando el detalle específico antes de que el servidor se comprometa, haciendo eco del patrón de reintento que esta ruta ya construye en otros lugares; nadie presente en absoluto significa que la llamada corre dentro del alcance que ya se le otorgó, sin ninguna elicitation que responder. Cada camino aún termina igual para un auditor: el contexto de traza en `_meta` sigue una llamada a través de cada salto, y el registro de auditoría indexa por el principal autenticado que nombra un token, nunca por el `clientInfo` auto-reportado en el que un cliente podría poner cualquier cosa.

No todo trabajo merece siquiera una frontera de protocolo. Una capacidad que nunca sale de un proceso, formatear una cadena, redondear un número, componer un prompt desde variables locales, no tiene un segundo consumidor para el que la interoperabilidad de MCP pague, ni un sistema separado entre el cual un cliente y un servidor deban pararse. Montar un servidor para eso añade un envoltorio JSON-RPC, un viaje de ida y vuelta de descubrimiento y una decisión de autorización encima de una llamada a función que ya funcionaba. Las siete familias de casos de uso de arriba son las que en las que un segundo consumidor, un segundo host, o una frontera que vale la pena custodiar están genuinamente en juego; cuando ninguno de esos sostiene, una llamada a una librería es la respuesta correcta, no un servidor MCP mal construido.

```figure
mcpa-29-use-case-matrix
```

## Laboratorio interactivo

La figura alinea seis entradas del catálogo de esta lección contra las preguntas que las moldean más visiblemente: quién controla la primitiva, en qué transporte va, y qué extensión, si alguna, declara. Sigue primero la fila de herramientas para desarrolladores: una herramienta, stdio, sin extensión, porque una búsqueda de código que un modelo dispara en una máquina local no necesita nada más allá de un subproceso confiable leyendo su propio entorno. Luego sigue las tres filas inferiores, un trabajo largo usando la extensión de tareas, un tablero interactivo usando la extensión ui, y una sincronización máquina a máquina usando la extensión OAuth client credentials, y nota que cada extensión responde una diferente de las cuatro preguntas: duración, interactividad y quién está presente para autorizar. Las dos filas del medio, acceso a datos y flujo reutilizable, muestran la otra mitad de la separación de primitivas: una aplicación leyendo discretamente el contexto de un ticket se convierte en un recurso, mientras que un usuario eligiendo explícitamente una lista de comprobación se convierte en un prompt aunque ambos vayan por el mismo transporte remoto.

## Laboratorio de práctica

Abre `code/main.py`. `CATALOG` sostiene ocho entradas `UseCaseProfile`: una por cada una de las siete familias de casos de uso de arriba, más el caso in-process donde MCP no encaja en absoluto. `recommend()` convierte cada perfil en una `Recommendation` que lleva su propia trail de `reasoning`. Ejecútalo:

```bash
python3 code/main.py
```

Lee el catálogo impreso contra la sección del concepto de arriba, luego encuentra `run_scenario()`. Conduce un servidor `opsdesk` a través de una llamada `server/discover`, una llamada `tools/list`, una llamada exitosa `search_internal_docs`, y dos llamadas a `usage_dashboard`, una sin la extensión ui declarada y una con ella, terminando con una llamada a una herramienta que no existe. Confirma que el resultado `tools/list` lleva `cacheScope: "private"` mientras que `server/discover` lleva `"public"`, ya que la descripción de capacidades del servidor mismo no es sensible aunque las herramientas detrás de ella sí lo sean. Luego añade un noveno perfil a `CATALOG` para un caso de uso de tu propia elección, una alerta de monitoreo que busca a una persona después de diez minutos de silencio, digamos, rellena sus campos, predice lo que `recommend()` devolverá antes de volver a ejecutar el script, y comprueba tu predicción contra el reasoning impreso.

## Artefacto entregado

`outputs/use-case-decision-matrix.md` traza las siete familias de casos de uso en una tabla: la primitiva, el transporte, el camino de auth, las extensiones y el alcance de caché que cada una requiere, junto con la prueba de "cuándo MCP no es la herramienta correcta" y las cuatro preocupaciones operativas que recorre esta lección. Mantenlo junto al brief de roles y responsabilidades; ese material nombra a quién le pertenece un despliegue, y este nombra qué deberían construir para el trabajo que tienen de verdad enfrente.

## Verifícalo

Ejecuta los tests desde el directorio de la lección:

```bash
python3 -m unittest discover code/tests
```

Comprueban las afirmaciones de esta lección: un sistema local recomienda una herramienta sobre stdio con credenciales del entorno, un caso iniciado por la aplicación recomienda un recurso, una plantilla iniciada por el usuario recomienda un prompt y la extensión de skills, un trabajo largo recomienda la extensión de tareas, un caso máquina a máquina recomienda la extensión de client credentials, un tablero interactivo recomienda MCP Apps con un mecanismo alternativo a texto, datos privados recomiendan un alcance de caché privado, datos públicos recomiendan un alcance de caché público, un despliegue gestionado por la empresa recomienda la extensión de autorización empresarial, un caso de uso sin sistema externo no se recomienda para MCP en absoluto, los resultados de discover y list de la transcripción de demostración llevan las pistas de caché correctas, la herramienta de tablero cae a texto sin la extensión ui, una herramienta desconocida es un error de protocolo, una petición a la que le faltan sus metadatos es rechazada, y una versión no soportada nombra las versiones que sí soporta el servidor. El verificador de mensajes del protocolo del repositorio también valida la transcripción de la lección contra las reglas 2026-07-28:

```bash
python3 scripts/check_mcpa_wire.py certifications/mcpa/lessons/29-operational-use-cases
```

## Conexión con el proyecto final

La revisión de preparación para el proyecto final pide un diseño defendido de extremo a extremo, no cinco dominios recitados en aislamiento. Esta lección es donde esa defensa empieza: dado un escenario, nombra la primitiva, el transporte, el camino de auth, las extensiones y el alcance de caché antes de escribir un solo mensaje, las mismas cuatro preguntas que el recomendador de esta lección responde en código. Cuando un escenario del proyecto final añade un paso de larga duración o un resultado interactivo a mitad de camino, recurre a la extensión de tareas o a MCP Apps de la manera en que lo hace el catálogo de arriba, y cuando una pieza del escenario resulta no necesitar MCP en absoluto, dilo sin rodeos en vez de forzar un servidor alrededor de ella.

## Términos clave

| Término | Significado |
|------|---------|
| Caso de uso operativo | Un trabajo concreto, herramientas para desarrolladores, acceso a datos, registros empresariales, automatización de larga duración, una UI interactiva, un flujo reutilizable, o integración máquina a máquina, que un diseño tiene que encajar MCP para él |
| Separación de control | La regla de que una herramienta está controlada por el modelo, un recurso es impulsado por la aplicación, y un prompt está controlado por el usuario |
| Extensión de tareas | `io.modelcontextprotocol/tasks`; devuelve un `taskId` durable para trabajo demasiado largo para una sola petición bloqueante |
| MCP Apps | `io.modelcontextprotocol/ui`; dibuja el resultado de una herramienta como una superficie interactiva en un iframe aislado, con un mecanismo alternativo a texto |
| Skills over MCP | `io.modelcontextprotocol/skills`; sirve las instrucciones de un procedimiento multi-paso catalogado a través de `resources/read` |
| Extensión de autorización | Un camino de autorización opt-in, client credentials para un llamador no atendido o gestión empresarial para un proveedor de identidad central, más allá del flujo interactivo central |
| cacheScope | El marcador `public` o `private` en un resultado cacheable que limita el intercambio entre contextos de autorización; nunca un control de acceso por sí solo |
| Degradación elegante | La obligación de un servidor de caer al comportamiento central, o rechazar con un error claro, cuando quien llama no ha declarado una extensión que ofrece |

## Lecturas adicionales

- [MCP server concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts), para la separación de control de herramientas, recursos y prompts sobre la que esta lección construye
- [MCP client concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/client-concepts), para elicitation y las características de cliente que fundamenta
- [Extensions overview](https://modelcontextprotocol.io/extensions/overview), para identificadores de extensión, negociación y degradación elegante
- [MCP Tasks](https://modelcontextprotocol.io/extensions/tasks/overview), [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview), [Skills over MCP](https://modelcontextprotocol.io/extensions/skills/overview) y [authorization extensions](https://modelcontextprotocol.io/extensions/auth/overview)
- `certifications/mcpa/research/mcp-2026-07-28-brief.md`, secciones 10 y 14
- `phases/13-tools-and-protocols/23-capstone-tool-ecosystem`, para un escenario de ecosistema de extremo a extremo trabajado