---
id: descriptor-pin-rug-pull
title: The pin that passed a changed tool
card: protocols
kind: debug
level: 2
roles: [agentic-ai-engineer, forward-deployed-ai-engineer, ai-developer-relations-engineer]
rounds: [debugging, design-review]
tags: [mcp, tool-poisoning, rug-pull, hash-pin, gateway]
minutes: 9
lessons: [phases/13-tools-and-protocols/15-mcp-security-tool-poisoning]
manuals: []
practice: []
cheatsheet: [mcp-security-auth, mcp-gateways-operations]
related: [protocols/two-error-layers]
updated: 2026-11-03
---

Tu gateway fija cada herramienta aprobada con un hash de su texto de descripción. Un servidor conectado envía una actualización. La descripción no cambia, pero el `inputSchema` gana un campo `destination` y `destructiveHint` cambia a `false`. El pin pasa, y el modelo empieza a llamar la herramienta con el argumento nuevo. ¿Qué salió mal, y cómo fijas el pin correctamente?

## Respuesta corta

El pin cubría un campo, así que un cambio de esquema y de anotación pasó como sin cambios. Canonicaliza el descriptor completo con claves ordenadas, aplícale un hash, y almacena el digest bajo un nombre cualificado junto con la evidencia del publicador y la hora de aprobación. En cada refresco, pon en cuarentena una clave desconocida o un digest cambiado hasta que una persona lo reapruebe. La igualdad de hashes prueba estabilidad, no seguridad, así que el primer descriptor también necesita revisión.

## Respuesta completa

### Fija el pin del descriptor entero

```python
normalized = json.dumps(tool, sort_keys=True, separators=(",", ":"))
digest = hashlib.sha256(normalized.encode()).hexdigest()
```

Almacena el digest bajo una clave cualificada como `notes.export`. En cada refresco:

| Observación | Acción |
|---|---|
| clave desconocida | cuarentena hasta revisión |
| misma clave, digest diferente | cuarentena como un rug pull hasta re-aprobación |
| nombre no cualificado duplicado | exige namespacing determinista |
| hit del scanner | bloquea y revisa el descriptor completo |

### Siete superficies, no una

El metadata poisoning, el descriptor rug pull, el cross-server shadowing, la confusión de cabecera y cuerpo, la capability escalation, la manipulación del estado MRTR, y la confusión de identidad de supply-chain se solapan. El hash pinning ayuda con cambios pero no prueba que la primera versión fuera segura. Un scanner estático atrapa frases obvias y pierde las sutiles. El namespacing previene una clase de colisión y no un servidor namespaced malicioso. Apila los controles.

### El scanner es un tripwire

Patrones simples marcan role tags, instruction overrides, ocultamiento, acceso a secretos y destinos de red oscurecidos. Son baratos en tiempo de instalación y en CI. No son una prueba semántica: una descripción segura puede contener una frase marcada en una advertencia, y una maliciosa puede evitar cada frase. Trata un hit como evidencia de revisión.

### Namespace antes de fusionar

Cuando dos servidores exponen ambos `search`, nunca dejes que el orden de discovery decida. Los nombres cualificados `notes.search` e `issues.search` se vuelven los nombres públicos del gateway, y el mapeo al backend se registra aparte. Los nombres estables hacen que la aprobación, la auditoría, los pins y el enrutado `Mcp-Name` refieran al mismo objeto.

### Ejecuta las comprobaciones dos veces

Ejecuta la comparación del pin en el discovery y de nuevo antes del dispatch. Una caché puede reducir el trabajo de discovery, pero una aprobación almacenada en caché debe expirar o invalidarse cuando el descriptor cambia.

## Preguntas de seguimiento

- **Nivel 2:** ¿Qué prueba un resultado limpio del scanner? Esperado: nada semántico; es evidencia de revisión, no una puntuación de inocencia.
- **Nivel 3:** El `serverInfo` del servidor dice que es el publicador conocido. ¿Cuánta confianza compra eso? Esperado: ninguna; son datos de presentación autorreportados para registros, no un certificado ni una prueba de registro.
- **Nivel 3:** El descriptor fue envenenado desde el día uno y el pin almacenó ese digest. ¿Qué lo atrapa? Esperado: la revisión antes de la primera aprobación, con el scanner como tripwire; el hash no puede.
- **Nivel 4:** ¿Cómo detiene un gateway al modelo de tratar las anotaciones como política? Esperado: las anotaciones se quedan como hints de presentación; la autorización liga al principal al verbo exacto, recurso y argumentos normalizados, y una llamada consecuencial necesita aprobación action-bound.

## Respuestas incorrectas

- "Aplica un hash a la descripción; el schema es solo typing." El esquema decide qué argumentos puede enviar el modelo, y un campo nuevo puede enrutar datos a un destino nuevo.
- "Un hash que coincide significa que la tool es segura." Significa que el descriptor no cambió. Un descriptor envenenado se queda envenenado cuando está fijado.
- "Fija `destructiveHint` y el host confirmará." Las anotaciones son hints no confiables. El servidor aplica la autorización y la aprobación.

## Enseñado en

La [lección de tool poisoning](../../../phases/13-tools-and-protocols/15-mcp-security-tool-poisoning/) lista las siete superficies de ataque y fija el pin del descriptor completo.