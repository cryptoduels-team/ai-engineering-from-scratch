---
id: governance-narrows-never-widens
title: One allowlist for every laptop, and who can widen it
card: sandboxes
kind: tradeoff
level: 3
roles: [forward-deployed-ai-engineer, agentic-ai-engineer, ai-evaluation-reliability-engineer]
rounds: [system-design, design-review]
tags: [sandbox, governance, audit-log, network-policy, compliance]
minutes: 10
lessons: []
manuals: [docker-sandboxes-101#s-org-policies-profiles-and-the-audit-log, docker-sandboxes-101#s-sbx-policy-init-allow-deny-and-check-network]
practice: []
cheatsheet: [sandbox-policy, ai-governance]
related: [sandboxes/deny-wins-and-the-two-scopes]
updated: 2026-11-03
---

Seguridad quiere una sola lista de allow en todas las laptops de desarrollo, un registro de cada host que alcanzó un agente, y prueba de que ningún desarrollador puede ensanchar la lista. Compara la política local en cada laptop con una política de organización del producto de governance. ¿Qué cambia en una laptop en el momento en que una política se vuelve activa, y qué guarda un registro de auditoría?

## Respuesta corta

La política local da a cada laptop su propio preset y reglas, un `policy log` por host, y un desarrollador que puede agregar un allow global a voluntad, así que falla el tercer requisito. Una política de organización se escribe de forma centralizada, llega al daemon en menos de 5 minutos, y de ahí en adelante solo las reglas de allow de organización otorgan acceso: las reglas de allow locales y de kit quedan inactivas, las reglas de deny locales y de kit siguen aplicando, y un deny local incluso gana a un requisito de aprobación de organización. El daemon luego escribe un registro de auditoría JSONL por decisión, guardando metadatos como la decisión, el recurso, la razón del deny, el tipo de acción y el agente, y nunca contenido del prompt, salida del agente ni valores de parámetros; el costo es una suscripción paga, y la cobertura es solo sandboxes locales.

## Respuesta completa

### Qué puede escribir la organización

Existen tres clases de política: acceso de red, acceso de filesystem y acceso MCP. Una regla de red es HTTP, un destino con métodos y patrones de ruta, o todo el tráfico sobre TCP, UDP o ambos, con allow o deny, y puede exigir aprobación para que cada destino permitido espere una vez la confirmación del desarrollador. Una política MCP es Cedar en el namespace `MCP`, deny por defecto, donde un `forbid` gana sobre todo `permit`. Una organización retiene como máximo 100 políticas de 250 reglas y 400 KB cada una. Las reglas de red aplican a la siguiente petición, las reglas de filesystem solo cuando se crea un sandbox, y las reglas de registro MCP en el siguiente `sbx mcp add`.

### Qué pierde y qué mantiene la laptop

| Regla | Evaluada bajo governance |
|---|---|
| allow de organización | sí |
| deny de organización | sí |
| allow local | no |
| deny local | sí |
| allow de kit | no |
| deny de kit | sí |

`sbx policy reset` fuerza el pull al precio de toda regla local y aprobación grabada. La prueba de una política activa es la línea `Governance: Managed by <org>` en `sbx policy ls`, y `check network` reporta `"governance": {"active": false}` en una máquina no administrada, que es lo que mostró la captura grabada. La ejecución de sign-in lista `allowedOrgs` en un perfil administrado, y `sbx login` luego revoca una credencial de cualquier otra cuenta.

### El registro de auditoría

El daemon escribe registros solo para un usuario con sign-in y licencia de governance bajo una política ejecutada; la CLI nunca escribe uno. Los archivos se nombran `audit-<utc-timestamp>-<process-uuid>-<seq>.jsonl`, se finalizan desde `.tmp` cada 5 minutos, 1000 eventos o 50 MiB, y nunca se eliminan. `category` es management, evaluation o execution; `decision` tiene cinco valores de allow hasta approval-deny; `action_type` nombra el contenido, como `network_egress`, `http_request` con método, host, puerto y ruta, o `tool_invocation`. El `deny_reason` del registro de muestra lleva la misma cadena que imprime un `policy log` local: `no applicable policies for op(action=net:connect:tcp, resource=net:domain:example.com:443)`. La entrega a la nube mantiene los eventos buscables por 90 días y los reenvía a SIEMs.

### Dónde se detiene governance

Cubre solo sandboxes locales; un sandbox cloud usa su propia cuenta y almacén de políticas. Un servidor registrado en el host con `--command` corre como el usuario del host fuera del proxy. Y una regla que permite un host aún permite cualquier petición a él salvo que una regla HTTP la reduzca.

## Seguimientos

- **Nivel 3:** Un desarrollador agrega un allow global para un host nuevo bajo governance. ¿El agente lo alcanza? Esperado: no; las reglas de allow locales están inactivas mientras una política está activa, y solo los allows de la organización otorgan.
- **Nivel 3:** La organización endurece una regla de filesystem. ¿Qué sandboxes la ven? Esperado: los nuevos; las reglas de filesystem aplican en la creación, así que elimina y recrea las que están corriendo.
- **Nivel 4:** ¿Qué no debe esperar una pipeline SIEM de estos registros? Esperado: texto de prompt, salida o valores de parámetros; mapea los campos por `schema_version` y colecta solo archivos `.jsonl` finalizados.
- **Nivel 4:** ¿Dónde ensancharía aún el egress un atacante que controla una laptop? Esperado: en ninguna parte a través de la política; un servidor MCP `--command` del lado del host o un sandbox cloud bajo otra cuenta queda fuera del proxy gobernado.

## Respuestas equivocadas

- "Una política de organización se suma a la lista de allow local." La reemplaza; los allows locales y de kit dejan de otorgar mientras esté activa.
- "Todas las laptops tienen el log de auditoría." Solo un usuario con licencia y sign-in bajo una política ejecutada produce registros; la captura grabada no produjo ninguno.
- "Un deny local bajo governance pide aprobación." Bloquea sin prompt; un deny gana al requisito de aprobación.

## Enseñado en

La [sección de governance](../../../manuals/docker-sandboxes-101/sections/7-2-org-policies-profiles-and-the-audit-log.md) imprime la tabla de precedencia y el registro de muestra, y la [sección de política](../../../manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md) muestra la bandera de governance en `check network`.