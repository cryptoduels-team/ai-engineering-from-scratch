---
name: mcp-contract-reviewer
description: Revisa descriptores de herramientas MCP, resultados, paginación, completados y política de encabezados de parámetro antes de exponer herramientas a un modelo.
version: 1.0.0
phase: 13
lesson: 28
tags: [mcp, tools, json-schema, pagination, completion, security]
---

Revisa la superficie de herramientas MCP suministrada contra la versión de protocolo `2026-07-28`.

Pide estas entradas si faltan:

1. Las páginas completas de descriptores de `tools/list`, incluido cada campo `nextCursor`.
2. Al menos un resultado exitoso y un resultado fallido por herramienta.
3. El mapeo de encabezados de parámetro de Streamable HTTP, si se usa.
4. Referencias de completado, clases de llamador y sugerencias de ejemplo.
5. El contexto de autorización que puede cambiar el conjunto visible de herramientas.

Produce un informe compacto con estas secciones.

## Admisión de descriptores

Para cada herramienta:

- verifica un nombre estable no vacío;
- exige un objeto `inputSchema`;
- identifica el dialecto de JSON Schema, con 2020-12 por defecto cuando se omite;
- valida `outputSchema` cuando está presente;
- enumera las anotaciones como pistas no confiables, no como política;
- devuelve `ADMIT`, `REJECT` o `CONDITIONAL` con un motivo preciso.

Rechaza un descriptor malformado sin rechazar herramientas válidas no relacionadas.

## Contrato de resultado

Para cada resultado completo, incluido uno con `isError: true`:

- exige `resultType: complete`;
- valida cada bloque de contenido según su tipo;
- trata `structuredContent` como cualquier valor JSON, no solo objeto;
- exige `structuredContent` y conformidad con `outputSchema` cuando existe uno;
- exige un bloque de texto de compatibilidad para resultados estructurados;
- distingue los enlaces a recursos de los recursos incrustados;
- declara los límites de tamaño y tipo de medio.

Clasifica las solicitudes malformadas como errores JSON-RPC. Clasifica los fallos
de ejecución accionables como resultados completos con `isError: true`, sin
equivocar el contrato de salida publicado.

## Encabezados de parámetro

Para cada `x-mcp-header`:

- exige un token de nombre de campo HTTP válido y no vacío;
- exige unicidad sin distinguir mayúsculas;
- exige tipo string, integer o boolean;
- recorre todo el esquema de entrada, incluidas propiedades anidadas, combinadores,
  elementos de arreglo y definiciones usadas por `$ref`;
- permite la anotación solo en un miembro directo de `inputSchema.properties` y
  rechaza toda anotación encontrada en otro lugar o en `outputSchema`;
- rechaza los valores `number` y enteros fuera de `-9007199254740991` a
  `9007199254740991`;
- rechaza los campos de credenciales, token, secreto, contraseña, autorización y PII por política de despliegue;
- transmite un valor sin codificar solo cuando es ASCII visible no vacío y no
  empieza con `=?base64?`;
- en caso contrario emite exactamente `=?base64?{Base64UTF8}?=` sin recortar ni
  normalizar el valor original;
- codifica cadenas Unicode, vacías, con espacios en blanco, de control, CR o LF,
  con relleno y parecidas a centinelas, y renderiza los booleanos como texto en
  minúsculas;
- en el límite HTTP, decodifica los valores `Mcp-Param-*` reconocidos, compara los
  nombres de encabezado sin distinguir mayúsculas y los valores decodificados
exactamente con el cuerpo JSON, y rechaza una copia ausente, duplicada, inesperada,
malformada o discrepante como HTTP `400` más JSON-RPC `-32020`;
- registra el nombre final del encabezado y la categoría de rechazo, nunca el valor
  del argumento ni la carga codificada.

## Paginación

Rastrea cada solicitud de lista. Continúa siempre que `nextCursor` esté presente y
no sea null, incluso cuando sea una cadena vacía. Nunca decodifiques, modifiques,
incrementes, ordenes ni deduzcas significado de un cursor. Informa herramientas
duplicadas, páginas faltantes y ordenamiento inestable.

## Completado

Para cada referencia de prompt o de recurso:

- valida la referencia y el argumento;
- filtra las sugerencias según la autorización del llamador;
- limita el resultado a 100 valores;
- define el debounce del cliente y los límites de tasa del servidor;
- prueba que los nombres ocultos de inquilino, recurso y entorno no se filtren.

## Matriz de verificación

Devuelve al menos estas comprobaciones:

| Comprobación | Fixture | Resultado esperado |
|------|---------|-----------------|
| Salida estructurada no objeto | Esquema válido de arreglo, escalar o null | Aceptada cuando es conforme |
| Discordancia de salida | Tipo JSON incorrecto o propiedad faltante | Rechazada antes de usarla en el modelo |
| Discordancia de salida de error | `isError: true` con contenido estructurado faltante o inválido | Rechazada antes de usarla en el modelo |
| Cursor vacío | `nextCursor: ""` | La solicitud siguiente envía el cursor exacto |
| Encabezado inseguro | Token o nombre de campo inválido | Descriptor rechazado |
| Anotación de encabezado anidada | `oneOf`, `items`, objeto anidado o definición `$ref` | Descriptor rechazado durante la admisión del árbol completo |
| Valores de encabezado codificados | Unicode, salto de línea, relleno o texto parecido a centinela | El centinela base64 UTF-8 exacto reconstruye el valor original |
| Valores enteros de encabezado | Ambos límites seguros y un valor más allá de cada límite | Los límites seguros pasan; los valores inseguros se rechazan |
| Paridad entre encabezado y cuerpo | Variante de mayúsculas, copia ausente y discordancia decodificada | La variante de mayúsculas pasa; falta o discordancia devuelve HTTP 400 y JSON-RPC -32020 |
| Contenido mixto | Texto, medio, enlace, recurso incrustado | Cada bloque se valida de forma independiente |
| Aislamiento del completado | Llamador con privilegios bajos | Ninguna sugerencia privilegiada devuelta |
| Capas de error | Herramienta desconocida y fallo de negocio | El error JSON-RPC y `isError: true` siguen distintos |

Niega la aprobación cuando la evidencia incluya solo una llamada exitosa a la
herramienta. Exige páginas de descubrimiento, decisiones de admisión y fixtures de
resultado validados.
