# Contratos y contenido de herramientas MCP

> Una herramienta es segura de automatizar solo cuando el descubrimiento, los argumentos, los resultados, la paginación y los metadatos de transporte concuerdan en un mismo contrato.

**Tipo:** Construir
**Lenguajes:** Python, TypeScript
**Prerrequisitos:** Fase 13, Lecciones 07, 09 y 10
**Tiempo:** ~120 minutos

## Objetivos de aprendizaje

- Definir entradas y salidas de herramientas con JSON Schema 2020-12.
- Validar resultados estructurados sin suponer que son objetos JSON.
- Elegir entre texto, imagen, audio, enlaces a recursos y recursos embebidos.
- Rechazar definiciones inseguras de `x-mcp-header` antes de que una herramienta llegue al modelo.
- Codificar los valores de las cabeceras de parámetros y verificar la paridad exacta entre cabecera y cuerpo.
- Recorrer la paginación por cursor sin interpretar los valores del cursor.
- Delimitar y autorizar las sugerencias de `completion/complete`.

## El problema

Llamar a una función de Python es fácil. Llamar a una capacidad remota a través de un host de IA es un problema de contrato.

El servidor publica un descriptor. El cliente convierte ese descriptor en contexto del modelo e interfaz de usuario. El modelo crea argumentos. Una gateway puede enrutar la solicitud a partir de cabeceras reflejadas. El servidor ejecuta la herramienta. El cliente decide entonces si el resultado es suficientemente seguro y válido para devolverlo al modelo.

Un solo límite débil corrompe toda la cadena.

Considere cinco fallos:

- El descriptor dice que el resultado es un objeto, pero el servidor devuelve un array.
- El cliente detiene la paginación cuando `nextCursor` es una cadena vacía.
- Un parámetro de token se refleja en una cabecera HTTP y queda visible para los intermediarios.
- Un valor de enrutamiento Unicode se envía como cabecera en bruto y después la gateway y el origen interpretan bytes distintos.
- Un endpoint de completado sugiere un entorno de producción a un llamador que no puede acceder a él.

Ninguno de estos fallos se corrige con mejores prompts. Requieren contratos explícitos de protocolo y de aplicación.

## El pipeline de contratos

Trate cada llamada a una herramienta como cinco controles:

1. **Descubrir.** Leer una lista de herramientas determinista y paginada.
2. **Admitir.** Validar cada descriptor y aplicar la política de seguridad local.
3. **Invocar.** Validar los argumentos y construir los metadatos de transporte.
4. **Ejecutar.** Ejecutar el handler y clasificar los fallos correctamente.
5. **Consumir.** Validar los bloques de contenido y la salida estructurada antes de su uso por el modelo.

```figure
mcp-contract-pipeline
```

El host es el responsable de los controles de admisión y consumo. Un servidor no puede obligar a un cliente a confiar en sus anotaciones, esquemas o salidas.

## JSON Schema es un límite en tiempo de ejecución

En MCP `2026-07-28`, `inputSchema` y `outputSchema` usan JSON Schema. Cuando `$schema` está ausente, el dialecto predeterminado es 2020-12.

El esquema de entrada debe ser un objeto de esquema. Una herramienta sin argumentos aun así debe decir exactamente lo que acepta:

```json
{
  "type": "object",
  "additionalProperties": false
}
```

Esto es más estricto que `{ "type": "object" }`, que acepta propiedades arbitrarias.

El esquema de salida es opcional. Una vez que un servidor publica uno, cada resultado de herramienta completo se compromete a devolver `structuredContent` conforme, incluidos los resultados con `isError: true`. La marca de error clasifica el desenlace de la ejecución; no exime del contrato de salida publicado. Los clientes deben validar el resultado en lugar de confiar en el descriptor.

### El contenido estructurado es cualquier valor JSON

No codifique de forma fija `structuredContent` como un diccionario. Puede ser:

- un objeto;
- un array;
- una cadena;
- un número;
- un booleano;
- `null`.

Esta herramienta devuelve un array:

```json
{
  "name": "tag_catalog",
  "inputSchema": {
    "type": "object",
    "additionalProperties": false
  },
  "outputSchema": {
    "type": "array",
    "items": {"type": "string"}
  }
}
```

Su resultado exitoso es válido:

```json
{
  "resultType": "complete",
  "content": [
    {
      "type": "text",
      "text": "[\"contracts\", \"mcp\", \"stateless\"]"
    }
  ],
  "structuredContent": ["contracts", "mcp", "stateless"],
  "isError": false
}
```

Por compatibilidad, los resultados estructurados también deben incluir JSON serializado en un bloque de texto. El texto no es la fuente de validación. `structuredContent` lo es.

### Un validador pequeño sigue enseñando el límite

La lección usa un subconjunto deliberado de JSON Schema porque se mantiene dentro de la biblioteca estándar de Python. Comprueba los mecanismos que usan las herramientas de ejemplo:

- tipos object, array, string, integer, number, boolean y null;
- propiedades requeridas;
- `additionalProperties: false`;
- elementos de array;
- valores de enum;
- longitud mínima de cadena.

Esto no sustituye a un validador completo de producción. La lección reutilizable es dónde ocurre la validación: tras el descubrimiento para los descriptores, antes de la ejecución para los argumentos y antes del consumo para los resultados estructurados.

## Los bloques de contenido tienen costos diferentes

El array `content` puede combinar varios tipos de contenido.

| Tipo | Úselo para | Límite principal |
|------|------------|------------------|
| `text` | Resúmenes legibles por humanos y por modelos | Tratar el texto como salida no confiable |
| `image` | Evidencia visual codificada en base64 | Validar el tipo de medio y el tamaño |
| `audio` | Salida hablada o grabada codificada en base64 | Validar el tipo de medio y los límites de duración |
| `resource_link` | Un URI que el cliente puede recuperar más adelante | Reautorizar la lectura posterior del recurso |
| `resource` | Datos embebidos directamente en el resultado | Aplicar ahora los límites de carga útil y de contenido |

Un enlace a recurso no prueba que el recurso aparezca en `resources/list`. Es una referencia devuelta por esta llamada a la herramienta. El cliente aún aplica su política de recursos cuando sigue el URI.

Un recurso embebido evita otro viaje de ida y vuelta, pero aumenta el tamaño de la respuesta actual. Use enlaces para artefactos grandes o que cambian de forma independiente. Use recursos embebidos para evidencia pequeña que debe viajar atómicamente con el resultado.

El resultado `evidence_bundle` de la lección incluye los cinco tipos. El cliente valida cada bloque antes de aceptar el resultado.

## `x-mcp-header`: metadatos de enrutamiento

Una propiedad dentro de `inputSchema` puede declarar `x-mcp-header`. Sobre Streamable HTTP, el cliente refleja ese argumento en `Mcp-Param-{name}`.

```json
{
  "region": {
    "type": "string",
    "x-mcp-header": "Region"
  }
}
```

Con `region: "eu-west"`, el transporte puede emitir:

```http
Mcp-Param-Region: eu-west
```

La anotación existe para que un balanceador de carga, una gateway o un motor de políticas pueda enrutar sin analizar el cuerpo JSON. No es un lugar para colocar credenciales.

El protocolo restringe la anotación:

- el nombre de la cabecera no está vacío y sigue la sintaxis de token de nombre de campo HTTP;
- los nombres de cabecera son únicos sin tener en cuenta mayúsculas y minúsculas;
- el tipo de la propiedad es string, integer o boolean;
- no se permite `number`;
- la anotación aparece solo en un miembro directo de `inputSchema.properties`;
- los valores enteros se mantienen entre `-9007199254740991` y `9007199254740991`.

La regla de ubicación es sintáctica y de fallo cerrado. Recorra el árbol de esquema completo, no solo las propiedades que su validador entiende. Rechace una anotación bajo el `properties` de un objeto anidado, una rama `oneOf`, `items`, una definición alcanzada mediante `$ref` o cualquier esquema de salida. Resolver una referencia no convierte el nodo referenciado en una propiedad directa de nivel superior.

Esta lección añade una política de despliegue: rechazar los descriptores que reflejen nombres como `password`, `secret`, `token`, `api_key` o `authorization`. La especificación oficial recomienda a los autores de servidores no reflejar parámetros sensibles. Un cliente puede convertir esa recomendación en una regla de admisión estricta.

Audite el nombre de la cabecera, no su valor. El código de ejemplo registra `Mcp-Param-Region` mientras mantiene `eu-west` fuera del evento de auditoría.

### Codificar los valores antes de construir las cabeceras HTTP

Un valor de parámetro puede viajar como texto plano solo cuando es una cadena no vacía de caracteres ASCII visibles desde `!` hasta `~` y no se parece al sentinela de codificación. Todo lo demás usa esta forma exacta:

```text
=?base64?{Base64UTF8}?=
```

`Base64UTF8` es base64 estándar sobre los bytes UTF-8 exactos. No recorte, normalice ni reemplace antes el valor. Codifique Unicode, cadenas vacías, espacios, tabulaciones, caracteres de control, CR o LF, espacios en blanco al inicio o al final y cualquier valor que comience con `=?base64?`. Volver a codificar un valor con apariencia de sentinela es lo que permite al receptor recuperar el texto original literal en lugar de decodificarlo como sintaxis de transporte.

Los booleanos se representan como `true` o `false` en minúsculas. Los enteros se representan en base 10 y deben mantenerse dentro del rango de enteros seguros de JavaScript. Los valores fuera de ese rango se rechazan en lugar de ser redondeados por un intermediario.

### El servidor comprueba la copia reflejada

La generación de cabeceras es solo la mitad del cliente. En el límite de Streamable HTTP, el servidor debe:

1. encontrar los nombres `Mcp-Param-*` reconocidos sin distinguir mayúsculas de minúsculas;
2. decodificar la forma sentinela base64 exacta cuando esté presente;
3. comparar el texto decodificado con el argumento correspondiente del cuerpo JSON de forma exacta;
4. rechazar una cabecera reconocida ausente, duplicada, inesperada, mal formada o discordante antes de despachar.

El rechazo es HTTP `400` con el código de error JSON-RPC `-32020`. Ni el valor del cuerpo ni su forma codificada en cabecera pertenecen al registro de auditoría. Registre solo el nombre de la cabecera reconocida y la categoría del rechazo.

`code/main.py` modela este límite directamente. La [Lección 09](../../09-mcp-transports/) cubre el orden de validación más amplio de Streamable HTTP, incluida la paridad de método y de versión de protocolo.

## Los cursores de paginación son opacos

Las operaciones de lista de MCP usan paginación por cursor. El servidor elige el tamaño de página y el formato del cursor. El cliente toma una sola decisión:

```python
if result.get("nextCursor") is None:
    break
cursor = result["nextCursor"]
```

No escriba esto:

```python
if not result.get("nextCursor"):
    break
```

Una cadena vacía es un cursor válido. Evaluar por veracidad detendría demasiado pronto.

Los clientes no deben decodificar un cursor, incrementarlo, compararlo con un cursor anterior para establecer un orden ni inferir un número de página. Un servidor puede firmar un cursor, vincularlo a una versión de catálogo o asignarlo a un estado privado. Eso es un detalle de implementación del servidor.

El servidor de ejemplo devuelve deliberadamente `""` después de la primera página. El cliente debe enviar ese valor exacto en la segunda solicitud. Su traza es:

```text
<first request with no cursor>
<second request with cursor "">
```

Los cursores inválidos producen un invalid params de JSON-RPC, con código `-32602`.

## El completado es una superficie de autorización

`completion/complete` proporciona sugerencias para los argumentos de prompts y de plantillas de recursos. Es útil para formularios interactivos, pero puede exponer nombres que los métodos de lista ordinarios protegen.

Una solicitud de completado nombra una referencia y el argumento que se está completando:

```json
{
  "method": "completion/complete",
  "params": {
    "ref": {
      "type": "ref/prompt",
      "name": "deployment_review"
    },
    "argument": {
      "name": "environment",
      "value": "st"
    }
  }
}
```

El resultado devuelve como máximo 100 valores y puede informar `total` junto con `hasMore`.

Aplique el mismo límite de autorización que usa el prompt o el recurso referenciado. Un analista en el ejemplo recibe `development` y `staging`. Solo un operador puede recibir `production`.

El completado en producción también necesita:

- validación de la entrada;
- filtrado que tenga en cuenta al llamador;
- debouncing de solicitudes en el cliente;
- limitación de tasa en el servidor;
- recuentos de resultados acotados;
- registros que no expongan valores de sugerencias sensibles.

El completado es asistencia, no una forma de eludir el descubrimiento.

## Dos capas de errores

Mantenga los errores de protocolo separados de los errores de ejecución de herramientas.

Use un error JSON-RPC cuando la solicitud MCP no se pueda despachar correctamente:

- nombre de herramienta desconocido;
- forma de la solicitud mal formada;
- metadatos de la solicitud faltantes;
- cursor inválido.

Use un resultado de herramienta completo con `isError: true` cuando la invocación llegó a la herramienta y esta informa un fallo accionable:

- una fuente de informe no está disponible;
- una fecha está fuera del rango admitido;
- una regla de negocio rechaza la operación solicitada.

Los modelos a menudo pueden reparar un error de ejecución de herramienta. No pueden reparar un servidor que violó su propio esquema de salida.

Si la herramienta declara un esquema de salida, modele un fallo accionable dentro de ese esquema. El fallo `route_report` del ejemplo devuelve su región solicitada con `accepted: false`, junto con texto de error legible para humanos y `isError: true`.

## Constrúyalo

`code/main.py` construye ambos lados del límite con la biblioteca estándar de Python.

El servidor implementa:

- validación de metadatos MCP por solicitud;
- `server/discover` con las capacidades tools y completions;
- paginación determinista de `tools/list`;
- cuatro descriptores de herramientas, incluido uno que debe rechazarse;
- salida estructurada de tipo array;
- todos los tipos actuales de bloque de contenido de herramientas;
- un control de paridad de Streamable HTTP que decodifica las cabeceras de parámetros reconocidas y devuelve HTTP `400` más JSON-RPC `-32020` ante una discordancia;
- completado autorizado y con limitación de tasa.

El cliente implementa:

- admisión de descriptores;
- validación de la ubicación de `x-mcp-header` en todo el árbol y política de campos sensibles;
- codificación exacta de valores como ASCII visible plano o base64 UTF-8;
- un bucle de cursor opaco que sigue una cadena vacía;
- validación de argumentos y de resultados;
- validación de bloques de contenido;
- eventos de auditoría de cabeceras que contienen nombres pero no valores.

El descriptor deliberadamente inseguro es material didáctico. Demuestra que una herramienta rechazada no impide que se carguen las herramientas válidas.

## Úselo

Desde la raíz del repositorio:

```bash
cd phases/13-tools-and-protocols/28-mcp-tool-contracts-and-content/code
python3 main.py
npx tsx main.ts
python3 -m unittest discover tests -v
```

La demostración imprime las herramientas admitidas, el descriptor rechazado, ambas solicitudes de paginación, el contenido estructurado de tipo array, los tipos de bloques de contenido, los nombres de las cabeceras reflejadas, si el valor requirió codificación, el estado de paridad HTTP y los valores de completado filtrados por llamador.

## Laboratorio interactivo

Abra `code/main.py` y localice `TOOLS`.

1. Cambie `tag_catalog.outputSchema.type` de `array` a `object`.
2. Ejecute la demostración. El cliente debe rechazar el array devuelto.
3. Restaure el esquema.
4. Mantenga el `nextCursor` de la primera página como `""` y luego haga que la última página devuelva `nextCursor: None` en lugar de omitir el campo.
5. Ejecute las pruebas y compare la traza del cursor.
6. Añada `x-mcp-header: "Authorization"` a una propiedad de cadena.
7. Confirme que la admisión de descriptores lo rechaza antes de la invocación.
8. Pruebe valores de `region` que contengan Unicode, un salto de línea, espacios alrededor y el texto literal `=?base64?SGVsbG8=?=`. Decodifique cada cabecera emitida y demuestre que el valor original se conserva exactamente.
9. Mueva la anotación bajo `oneOf`, `items` o una definición `$ref`. Confirme que cada descriptor se rechaza aunque la demostración nunca use esa rama.
10. Elimine la cabecera reconocida o cambie su valor decodificado. Confirme que el límite HTTP devuelve el estado `400` y el código JSON-RPC `-32020`.

El objetivo no es memorizar una forma JSON. Es observar cómo falla cada control en el límite al que pertenece.

## Laboratorio de práctica

Amplíe el laboratorio de contratos con una herramienta `search_evidence`.

Requisitos:

1. Su esquema de entrada acepta `query`, `limit` y un campo de enrutamiento `region` seguro.
2. Su esquema de salida es un array de objetos con `uri`, `title` y `score`.
3. El resultado incluye texto de compatibilidad y un enlace a recurso por cada elemento.
4. Los argumentos rechazan propiedades desconocidas.
5. `limit` se acota mediante la validación de la aplicación.
6. Un llamador sin acceso a un URI nunca ve ese URI a través del completado ni de la salida de la herramienta.
7. Las pruebas incluyen una puntuación no conforme, una anotación de cabecera inválida y una lista de dos páginas.
8. Las pruebas de valores de cabecera cubren ASCII visible, Unicode, caracteres de control, espacios en blanco, texto con apariencia de sentinela y ambos límites del rango de enteros seguros de JavaScript.
9. El fixture HTTP acepta nombres de cabecera sin distinción de mayúsculas y minúsculas, pero rechaza los valores reconocidos faltantes o discordantes con el estado `400` y el código `-32020`.

## Artefacto incluido

`outputs/skill-mcp-contract-reviewer.md` es una skill de revisión plana y reutilizable. Entréguele un descriptor de herramienta, resultados de ejemplo, comportamiento de paginación y política de completado. Devuelve una decisión de admisión, un plan de validación de resultados, una política de cabeceras y pruebas de fallo concretas.

## Verifíquelo

La lección se considera completa cuando estas afirmaciones son verdaderas:

- `tools/list` devuelve el mismo orden lógico en llamadas repetidas.
- El cliente realiza una segunda solicitud cuando `nextCursor` es `""`.
- El descriptor inseguro de cabecera sensible queda excluido mientras las demás herramientas siguen disponibles.
- Un array supera su esquema de salida de array.
- Un objeto no supera ese mismo esquema de array.
- Los resultados de error no pueden omitir ni violar un esquema de salida publicado.
- Los bloques de texto, imagen, audio, enlace a recurso y recurso embebido se validan.
- Los eventos de auditoría de cabeceras contienen nombres y ningún valor.
- El ASCII visible plano permanece plano; los valores Unicode, de control, con relleno, vacíos y con apariencia de sentinela hacen un ciclo de ida y vuelta mediante la codificación base64 UTF-8 exacta.
- Los enteros reflejados fuera del rango seguro de JavaScript se rechazan.
- Las anotaciones bajo `oneOf`, `items`, objetos anidados, definiciones `$ref` o esquemas de salida se rechazan durante la admisión.
- Los nombres de cabecera reconocidos sin distinción de mayúsculas y minúsculas pasan solo cuando el valor decodificado coincide exactamente con el cuerpo; las copias faltantes o discordantes producen HTTP `400` y JSON-RPC `-32020`.
- El completado para el analista nunca devuelve `production`.
- Un fallo de herramienta usa `isError: true`; una llamada de protocolo mal formada usa JSON-RPC `error`.

## Modos de fallo en producción

| Fallo | Lo que ve el estudiante | Respuesta correcta |
|-------|-------------------------|--------------------|
| El cliente asume salida de objeto | Los arrays válidos fallan o se envuelven silenciosamente | Validar contra el esquema publicado sin tipos exclusivos de objetos |
| Cursor vacío tratado como falso | Las páginas finales desaparecen | Continuar siempre que `nextCursor` esté presente y no sea null |
| Valor sensible reflejado | El secreto aparece en datos de proxy, WAF o trazas | Rechazar el descriptor y mantener los secretos en datos de solicitud protegidos |
| Unicode en bruto o espacios en blanco reflejados | La gateway y el origen discrepan o el valor se normaliza | Usar la codificación sentinela base64 UTF-8 exacta y comparar después de decodificar |
| Anotación oculta en una rama del esquema | Un cliente pierde los metadatos de enrutamiento durante la admisión | Recorrer todo el árbol de esquema y permitir solo propiedades directas de nivel superior |
| Entero grande reflejado | Un intermediario de JavaScript redondea el valor de enrutamiento | Rechazar los valores fuera del rango de enteros seguros de JavaScript |
| La cabecera y el cuerpo discrepan | La gateway enruta a un objetivo mientras el origen ejecuta otro | Rechazar antes de despachar, con HTTP `400` y JSON-RPC `-32020` |
| Esquema de salida ignorado | El código posterior consume una estructura corrupta | Validar antes del uso por el modelo o la aplicación |
| Enlace a recurso confiado de forma automática | El llamador sigue un URI no autorizado | Reautorizar cada lectura de recurso |
| El completado comparte sugerencias globales | Se filtran nombres de inquilinos ocultos | Filtrar por llamador, referencia y autorización |
| Anotaciones de herramienta tratadas como política | Una operación destructiva evade la confirmación | Aplicar la autorización y la aprobación fuera de las anotaciones |
| Una herramienta mal formada rompe el descubrimiento | Todo el servidor deja de estar disponible | Rechazar el descriptor defectuoso y admitir las herramientas válidas de forma independiente |

## Conexión con el proyecto final

El proyecto final de la Fase 13 necesita una gateway que pueda combinar herramientas de varios servidores. Esta lección aporta su núcleo de admisión.

Use el artefacto para calificar cuatro evidencias del proyecto final:

- descubrimiento paginado determinista y completo;
- validación de descriptores antes de la exposición al modelo;
- salida estructurada validada más bloques de contenido acotados;
- completado y metadatos de enrutamiento que preservan los límites de autorización.

No afirme compatibilidad de gateway basándose solo en un `tools/call` exitoso. Capture el descriptor, la traza de páginas, el conjunto de herramientas admitidas, el conjunto de herramientas rechazadas y un resultado validado.

## Términos clave

| Término | Significado |
|---------|-------------|
| `inputSchema` | Objeto de JSON Schema que define los argumentos de herramienta aceptados |
| `outputSchema` | JSON Schema opcional que define `structuredContent` |
| `structuredContent` | Cualquier valor JSON producido por un resultado de herramienta |
| Bloque de contenido | Texto, imagen, audio, enlace a recurso o recurso embebido, con tipo |
| `x-mcp-header` | Anotación de esquema que refleja un argumento primitivo en los metadatos de Streamable HTTP |
| Cursor opaco | Token de paginación emitido por el servidor cuyo valor el cliente no interpreta |
| Referencia de completado | Nombre de prompt o URI/plantilla de recurso cuyo argumento se está completando |
| Admisión | Decisión del cliente de exponer o rechazar un descriptor descubierto |

## Lecturas adicionales

- [Herramientas MCP](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [Completado MCP](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/completion)
- [Paginación MCP](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination)
- [Cabeceras de parámetros de Streamable HTTP de MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http#custom-headers-from-tool-parameters)