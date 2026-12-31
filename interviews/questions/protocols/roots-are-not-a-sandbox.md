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

Un servidor MCP de filesystem lee la lista de Roots del cliente una vez y trata cualquier ruta bajo un root como autorizada para borrar. El cliente anuncia un directorio de workspace. Llegan dos solicitudes de borrado: una para un directorio hermano cuyo nombre empieza con el nombre del workspace, y una que alcanza al padre a través de un segmento dot-dot codificado. ¿Qué tiene de malo este diseño, y cómo lo reemplazas?

## Respuesta corta

Los roots eran guía informacional, nunca autorización ni un sandbox, y la revisión actual los depreca. Una comprobación de prefijo de cadena acepta ambas rutas hostiles, porque ambas empiezan con el texto del workspace. Reemplaza el root con un argumento explícito `workspaceUri` o una URI de recurso, luego aplica tres capas: autoriza al principal para ese workspace, normaliza la URI y revisa la contención por componentes de ruta, y ejecuta el servidor bajo un sandbox del sistema operativo.

## Respuesta completa

### Qué eran los roots

Revisiones anteriores permitían a un cliente anunciar Roots y enviar `notifications/roots/list_changed`. Un root le decía al servidor dónde estaba trabajando el usuario. No limitaba lo que el proceso del servidor podía leer, no autorizaba a quien hace la llamada, y no creaba ninguna frontera del sistema operativo. La revisión actual depreca `roots/list` para diseños nuevos.

### Los reemplazos explícitos

| Situación | Reemplazo |
|---|---|
| el scope varía por llamada | un argumento de tool `workspaceUri` o `directory` |
| la operación ya apunta a un recurso | la URI del recurso |
| un despliegue posee un workspace fijo | configuración del servidor |
| el código debe ser incapaz de escapar | un sandbox de proceso o filesystem jailed |

El modelo puede ver y repetir un handle explícito. Un scope de sesión oculto es más difícil de inspeccionar, reproducir, auditar y dirigir.

### Tres capas, siempre

1. Autorización: ¿puede este principal autenticado usar este workspace?
2. Contención: ¿el objetivo normalizado se queda dentro de la frontera del workspace?
3. Sandbox: ¿puede el sistema operativo detener un servidor comprometido de todos modos?

### Por qué la comprobación de prefijo falla

```text
allowed:   file:///work/notes
attacker:  file:///work/notes-evil/secret.md
traversal: file:///work/notes/%2e%2e/private.md
```

Ambas rutas hostiles empiezan con el texto permitido. Normaliza primero los segmentos percent-encoded, luego compara componentes de ruta. Vuelve a comprobar la contención justo antes de la mutación, porque un objetivo puede moverse después de que la solicitud fue validada. Un servidor de filesystem real también necesita una política de symbolic-link y manejo de rutas específico de plataforma.

### El adaptador de migración

Si un peer aún necesita `roots/list` durante la ventana de deprecación, el servidor embebe esa request en un resultado MRTR `input_required`. Nunca envía una solicitud inversa en vivo. Etiqueta el adaptador como legacy, y nunca dejes que una lista de roots legacy omita la autorización del servidor.

## Preguntas de seguimiento

- **Nivel 2:** ¿Cuándo es la configuración del servidor el reemplazo correcto? Esperado: cuando un despliegue posee un workspace fijo; el scope por llamada pertenece a un argumento `workspaceUri`.
- **Nivel 3:** ¿Por qué volver a comprobar la contención inmediatamente antes del borrado? Esperado: el registro en vivo puede moverse fuera del workspace entre la validación y la mutación, y una carrera no debe borrar el objetivo equivocado.
- **Nivel 3:** ¿Por qué la contención léxica sola no detiene una escapada por symlink? Esperado: un link dentro de la frontera resuelve a una ruta fuera de ella, así que la capa de filesystem necesita una política de symlink y resolución de la ruta real.
- **Nivel 4:** Un peer legacy fijado aún envía `roots/list`. ¿Cómo lo sirves sin debilitar el controlador moderno? Esperado: un adaptador aislado que embebe la solicitud en las input requests MRTR, etiquetado legacy, con la autorización y la contención aún impuestas por el servidor.

## Respuestas incorrectas

- "El cliente declaró el root, así que el servidor puede confiar en el scope." Un root es un hint autorreportado. La autorización viene del principal autenticado y la política del servidor.
- "Comprueba `startswith` sobre la URI permitida." Un directorio hermano y una traversada codificada pasan ambos. Normaliza, luego compara componentes de ruta.
- "Un sandbox del sistema operativo hace innecesaria la comprobación de autorización." El sandbox es la tercera capa para un proceso comprometido. No decide qué principal puede tocar qué workspace.

## Enseñado en

La [lección de roots y elicitation](../../../phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/) enuncia la regla de las tres capas y muestra ambas rutas hostiles fallando la contención.