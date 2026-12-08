---
id: roots-are-not-a-sandbox
title: A root is a hint, not a permission
card: protocols
kind: concept
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [ml-depth, design-review]
tags: [mcp, roots, authorization, path-containment, scope]
minutes: 8
lessons: [phases/13-tools-and-protocols/12-mcp-roots-and-elicitation]
manuals: []
practice: []
cheatsheet: [mcp-security-auth]
related: [protocols/mrtr-confirmation-state]
updated: 2026-11-03
---

Un servidor MCP de filesystem lee la lista de Roots del cliente una vez y trata cualquier path bajo un root como autorizado para borración. El cliente anuncia un directorio de workspace. Llegan dos requests de borrado: una para un directorio hermano cuyo nombre empieza con el nombre del workspace, y una que alcanza al padre a través de un segmento dot-dot encodeado. ¿Qué tiene de malo este diseño, y cómo lo reemplazas?

## Respuesta corta

Los roots eran guía informacional, nunca autorización ni un sandbox, y la revisión actual los depreca. Un chequeo de prefijo de string acepta ambos paths hostiles, porque ambos empiezan con el texto del workspace. Reemplaza el root con un argumento explícito `workspaceUri` o una URI de recurso, luego enforcement tres capas: autoriza al principal para ese workspace, normaliza la URI y revisa la contención por componentes de path, y corre el servidor bajo un sandbox del sistema operativo.

## Respuesta completa

### Qué eran los roots

Revisiones anteriores permitían a un cliente anunciar Roots y enviar `notifications/roots/list_changed`. Un root le decía al servidor dónde estaba trabajando el usuario. No constrainteaba lo que el proceso del servidor podía leer, no autorizaba al caller, y no creaba ninguna frontera del sistema operativo. La revisión actual depreca `roots/list` para diseños nuevos.

### Los reemplazos explícitos

| Situación | Reemplazo |
|---|---|
| el scope varía por llamada | un argumento de tool `workspaceUri` o `directory` |
| la operación ya apunta a un recurso | la URI del recurso |
| un despliegue posee un workspace fijo | configuración del servidor |
| el código debe ser incapaz de escapar | un sandbox de proceso o filesystem jailed |

El modelo puede ver y repetir un handle explícito. Un scope de sesión oculto es más difícil de inspeccionar, replayear, auditar y rutear.

### Tres capas, siempre

1. Autorización: ¿puede este principal autenticado usar este workspace?
2. Contención: ¿el target normalizado se queda dentro de la frontera del workspace?
3. Sandbox: ¿puede el sistema operativo detener un servidor comprometido de todos modos?

### Por qué el chequeo de prefijo falla

```text
allowed:   file:///work/notes
attacker:  file:///work/notes-evil/secret.md
traversal: file:///work/notes/%2e%2e/private.md
```

Ambos paths hostiles empiezan con el texto permitido. Normaliza primero los segmentos percent-encoded, luego compara componentes de path. Re-chequea la contención justo antes de la mutación, porque un target puede moverse después de que la request fue validada. Un servidor de filesystem real también necesita una política de symbolic-link y manejo de paths específico de plataforma.

### El adapter de migración

Si un peer aún necesita `roots/list` durante la ventana de deprecación, el servidor embebe esa request en un resultado MRTR `input_required`. Nunca envía una request inversa en vivo. Etiqueta el adapter como legacy, y nunca dejes que una lista de roots legacy bypassee la autorización del servidor.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuándo es la configuración del servidor el reemplazo correcto? Esperado: cuando un despliegue posee un workspace fijo; el scope por llamada pertenece a un argumento `workspaceUri`.
- **Nivel 3:** ¿Por qué re-chequear la contención inmediatamente antes de la borración? Esperado: el registro en vivo puede moverse fuera del workspace entre la validación y la mutación, y una carrera no debe borrar el target equivocado.
- **Nivel 3:** ¿Por qué la contención léxica sola no detiene una escapada por symlink? Esperado: un link dentro de la frontera resuelve a un path fuera de ella, así que la capa de filesystem necesita una política de symlink y resolución del path real.
- **Nivel 4:** Un peer legacy pineado aún envía `roots/list`. ¿Cómo lo sirves sin debilitar el handler moderno? Esperado: un adapter aislado que embebe la request en las input requests MRTR, etiquetado legacy, con la autorización y la contención aún enforcement por el servidor.

## Respuestas incorrectas

- "El cliente declaró el root, así que el servidor puede confiar en el scope." Un root es un hint autorreportado. La autorización viene del principal autenticado y la política del servidor.
- "Chequea `startswith` sobre la URI permitida." Un directorio hermano y una traversada encodeada pasan ambos. Normaliza, luego compara componentes de path.
- "Un sandbox del sistema operativo hace innecesario el chequeo de autorización." El sandbox es la tercera capa para un proceso comprometido. No decide qué principal puede tocar qué workspace.

## Enseñado en

La [lección de roots y elicitation](../../../phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/) enuncia la regla de las tres capas y muestra ambos paths hostiles fallando la contención.