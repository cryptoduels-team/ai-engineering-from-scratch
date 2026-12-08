---
id: mrtr-confirmation-state
title: Confirm a deletion without a session
card: protocols
kind: design
level: 3
roles: [agentic-ai-engineer, forward-deployed-ai-engineer]
rounds: [system-design, design-review]
tags: [mcp, elicitation, mrtr, request-state, replay, confirmation]
minutes: 12
lessons: [phases/13-tools-and-protocols/12-mcp-roots-and-elicitation, phases/13-tools-and-protocols/15-mcp-security-tool-poisoning]
manuals: []
practice: []
cheatsheet: [mcp-tasks-elicitation-apps, mcp-security-auth]
related: [protocols/roots-are-not-a-sandbox, protocols/header-body-mismatch-order]
updated: 2026-11-03
---

Una tool que borra notas, `notes_delete`, encuentra tres notas que matchean el título que dio el usuario. Diseña el flow de confirmación bajo la revisión actual de MCP: cómo el servidor le pide al usuario escoger una y confirmar, cómo vuelve la respuesta, y qué impide que un cliente responda otra pregunta o replaye una confirmación con argumentos cambiados.

## Respuesta corta

El servidor responde con un resultado tipado `input_required` que embebe una request de formulario `elicitation/create` listando los tres candidate ids y un boolean `confirm`, más un `requestState` protegido por integridad. El cliente muestra el formulario y reintenta el `tools/call` original con un request id nuevo, echoeando `requestState` y los `inputResponses`. El servidor firma el estado sobre el principal, el método, un digest de los argumentos, el conjunto de candidatos, la fase y una expiración, verifica el echo, revisa que el id escogido estaba en el conjunto firmado, re-autoriza el workspace y re-chequea la contención, y consume un nonce de un solo uso en un replay store compartido antes de borrar.

## Respuesta completa

### La primera respuesta

```json
{
  "resultType": "input_required",
  "inputRequests": {
    "delete_choice": {
      "method": "elicitation/create",
      "params": {
        "mode": "form",
        "message": "Choose one matching note and confirm deletion.",
        "requestedSchema": {
          "type": "object",
          "properties": {
            "note_id": {"type": "string", "enum": ["note-3", "note-7", "note-14"]},
            "confirm": {"type": "boolean"}
          },
          "required": ["note_id", "confirm"]
        }
      }
    }
  },
  "requestState": "integrity-protected-delete-state"
}
```

Un servidor actual no envía ninguna request JSON-RPC inversa. La request embebed está completa, con `method` y `params`, y su key debe matchear la entrada en `inputResponses` en el retry.

### Las capabilities se chequean en esta request

El servidor puede embeber un formulario solo cuando las `clientCapabilities` de la request actual lo soportan. `{"elicitation": {}}` y `{"elicitation": {"form": {}}}` ambos soportan el modo form. Una declaración solo-URL no, y el servidor devuelve `-32021` con `data.requiredCapabilities` igual a `{"elicitation":{"form":{}}}`. La declaración de una request anterior nunca cuenta.

### El modo form tiene límites

El root es un objeto con campos primitivos planos o enums soportados. Úsalo para escogir entre candidatos, confirmar una operación destructiva o recopilar preferencias no sensibles. Nunca recopiles passwords, API keys ni credenciales de pago en él, porque pasarían por el cliente y podrían llegar a logs o contexto de modelo. El modo URL existe para ese flow externo.

### Tres resultados, tres comportamientos

| Acción | Significado | Comportamiento del servidor |
|---|---|---|
| `accept` | el usuario envió el formulario | valida el contenido y continúa |
| `decline` | el usuario se negó | devuelve una negativa completa, no un error; consume el nonce sin borrar |
| `cancel` | el usuario lo descartó o no pudo terminar | para de forma segura; el estado se queda retryable hasta la expiración |

Nunca leas contenido faltante como consentimiento, y nunca conviertas un decline en un prompt repetido.

### Qué liga el estado firmado

El estado sostiene el principal autenticado, el método originante, un digest de `workspaceUri` y `title`, los note ids permitidos mostrados en el formulario, la fase de la operación y una expiración corta. En el retry el servidor verifica la firma, valida la respuesta contra el schema, revisa que `note_id` está en el conjunto candidato firmado, re-autoriza el workspace, re-chequea la contención, y solo entonces muta. Un título cambiado no puede reusar el estado original.

### Por qué solo HMAC no basta

Un estado válido puede replayearse dentro de su expiración. Almacena y consume un nonce exactamente una vez en un replay store compartido por cada instancia de handler, y sostiene el claim atómico mientras la borración corre. Una database acopla el claim y la mutación en una transacción. Valida antes de hacer claim: una respuesta mal formada o un cancel no reclaman nada.

## Preguntas de seguimiento

- **Nivel 3:** El cliente declara solo `{"elicitation": {"url": {}}}`. ¿Qué hace el servidor? Esperado: devuelve `-32021` con la capability de form requerida en `data`; no debe embeber un modo que la request actual no declaró.
- **Nivel 3:** El usuario descarta el diálogo. ¿Qué acción, y qué pasa con el estado? Esperado: `cancel`; nada muta y el estado se queda retryable hasta que expire, a diferencia de `decline`, que es terminal.
- **Nivel 4:** Dos instancias de servidor comparten el store de notas. ¿Cómo evitas que ambas ejecuten una confirmación? Esperado: un replay store compartido con un claim atómico de nonce acoplado a la mutación; el test de la lección corre dos objetos de servidor contra un estado.
- **Nivel 4:** Una nota se mueve fuera del workspace después de que se mostró el formulario. ¿Qué lo atrapa? Esperado: la revisión del registro en vivo y el re-chequeo de contención antes de la mutación, no el estado firmado solo.

## Respuestas incorrectas

- "Mantén la lista de candidatos en la memoria del servidor con key en la conexión." No hay sesión, y el retry puede llegar a cualquier instancia. Los candidatos viajan dentro del estado firmado.
- "El host validó el formulario, así que el servidor puede confiar en el contenido." El cliente controla todo lo que envía. El servidor valida el schema y el conjunto candidato de nuevo.
- "Pide la password del usuario en el formulario como la confirmación." El modo form no debe llevar secretos. Un flow de credencial externo usa el modo URL y liga al usuario del browser al mismo principal.

## Enseñado en

La [lección de roots y elicitation](../../../phases/13-tools-and-protocols/12-mcp-roots-and-elicitation/) construye este flow con un replay store, y la [lección de seguridad](../../../phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/) trata `requestState` como input hostil.