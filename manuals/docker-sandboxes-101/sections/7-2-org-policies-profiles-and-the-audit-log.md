# sbx policy ls --source org, --profile y el audit JSONL

> Una organización escribe políticas en Docker Home, el daemon las trae en menos de cinco minutos, las reglas locales solo pueden estrechar, y cada decisión se escribe en un archivo JSONL rotativo.

Tu equipo de seguridad pregunta a qué hosts llegaron los agentes la semana pasada, quién permitió cada uno y si un desarrollador pudo haber ampliado la lista. En una sola laptop la respuesta es `sbx policy log`, y en toda una empresa es una política de organización con un log de auditoría detrás. Al terminar esta sección puedes decir qué cambia una política de organización en una máquina de desarrollador y leer un registro de auditoría.

## Lo que puede fijar una organización

**Política de organización:** un conjunto nombrado de reglas escrito en Docker Home, aplicado a toda sandbox local de la organización o de equipos elegidos {{docs-sbx Organization policies}}. Existen tres tipos: Network access, Filesystem access y MCP access. Una regla de red es HTTP, un destino con métodos y patrones de path, o All traffic sobre TCP, UDP o ambos, con Allow o Deny {{docs-sbx Organization policies}}. Una política de red puede requerir aprobación, así que cada destino que permite espera una vez la confirmación del desarrollador. Una política MCP es Cedar en el namespace `MCP`, deny por defecto, donde un `forbid` gana sobre todo `permit` {{docs-sbx Policy concepts}}. Una organización guarda como máximo 100 políticas de 250 reglas y 400 KB cada una {{docs-sbx Policy concepts}}.

Un cambio llega a las máquinas de los desarrolladores en menos de 5 minutos, y `sbx policy reset` fuerza la trae al precio de toda regla local y toda aprobación grabada {{docs-sbx Organization policies}}. Las reglas de red aplican a la siguiente petición, las reglas de filesystem solo cuando se crea una sandbox, y las reglas de registro MCP en el siguiente `sbx mcp add`. La aplicación del inicio de sesión lista `allowedOrgs` en un perfil `com.docker.sbx` administrado en macOS, la clave `HKLM\SOFTWARE\Policies\Docker\SBX` en Windows, o `/etc/docker-sbx/config.json` en Linux {{docs-sbx Sign-in enforcement}}. `sbx login` entonces revoca una credencial de cualquier otra cuenta. Todo esto es una suscripción de pago aparte, Docker AI Governance, y el uso local sigue siendo gratuito {{docs-sbx FAQ}}.

## Lo que no puede hacer una organización

La gobernanza estrecha y nunca amplía. Cuando una política está activa, solo las reglas allow de la organización conceden acceso, y las reglas deny de cualquier fuente siguen aplicando {{docs-sbx Policy concepts}}. Las reglas allow locales y del kit están inactivas. El help text de `--deny-network` dice lo mismo:

```rule
label: la regla de estrechar
source: help-sbx sbx create --deny-network
---
A local deny is safe under central governance, because it can only make egress narrower, never wider.
```

Un deny local incluso gana sobre un requisito de aprobación de la organización, así que la petición se bloquea y no aparece ningún prompt {{docs-sbx Policy concepts}}.

| Regla | ¿Se evalúa bajo gobernanza de organización? |
|---|---|
| Allow de organización | sí |
| Deny de organización | sí |
| Allow local | no |
| Deny local | sí |
| Allow definido por el kit | no |
| Deny definido por el kit | sí |

La gobernanza cubre solo sandboxes locales, y una sandbox en la nube usa su propia cuenta y su propia política de sandbox, como describe [la sección de nube](#s-sbx-cloud-run-move-and-ttl) {{docs-sbx Governance}}. Los registros de auditoría guardan metadata y nunca contenido del prompt, salida del agente o valores de parámetros {{docs-sbx AI Governance Audit Logs}}.

## Esta captura no tiene organización

```listing
title: los filtros de organización en una máquina sin gobernanza
source: capture/out/03-policy-org.txt
lang: text
note: Ambos comandos como fueron grabados. El segundo muestra la única política local y sin columna STATUS, porque nada está inactivo.
---
$ sbx policy ls --source org
No policies match the selected filters.
[exit 0]

$ sbx policy ls --include-inactive
POLICY         SOURCE   APPLIES TO   SUMMARY
local-policy   local    all          network: 194 allow; filesystem read: 1 allow; filesystem write: 1 allow
[exit 0]
```

```listing
title: ningún perfil de la gobernanza remota
source: capture/out/03-policy-profile-ls.txt
lang: json
note: Solo la forma JSON. La forma de texto imprime "No policy profiles found".
---
{
  "profiles": [],
  "policy_rules_unavailable": false
}
```

No aparece ninguna línea `Governance: Managed by <org>`, y las docs nombran esa línea como la prueba de una política activa {{docs-sbx Local audit logs}}. Cada `policy check` de esta captura reporta `"governance": {"active": false}` ([la captura](manuals/docker-sandboxes-101/capture/out/09-check-verbose.json)). **Perfil:** un grupo nombrado de políticas de organización que un desarrollador asigna con `--profile` en la creación, listado por `sbx policy profile ls` {{help-sbx sbx policy profile ls}}. Cuando ninguna regla coincide y ninguna organización gobierna la máquina, el proxy pide aprobación. Su body 403 nombra `sbx policy approval ls` ([la captura](manuals/docker-sandboxes-101/capture/out/09-blocked.txt)), un comando que el árbol de help de v0.47.0 no lista ([el conflicto C16](#s-ref-sources-and-the-conflicts-register)).

## El registro de auditoría

**Registro de auditoría:** un objeto JSON por cada decisión de política o evento de sesión del daemon, escrito por el daemon y nunca por la CLI {{docs-sbx Local audit logs}}. Los registros existen desde v0.32.0 {{rel-sbx v0.32.0}}. El daemon los escribe solo para un usuario con inicio de sesión y una licencia de AI Governance bajo una política de organización impuesta. Esta captura por lo tanto no produjo ninguno, y el listado de directorio planeado como captura K32 no se registró ([el conflicto C37](#s-ref-sources-and-the-conflicts-register)). El registro de muestra en las docs lleva la misma cadena de razón que `sbx policy log` imprimió para `m101-policy`:

```listing
title: la cadena de razón en el log de política
source: capture/out/09-policy-log.json
lang: json
note: La única entrada blocked_hosts, cortada después de su reason.
---
  "blocked_hosts": [
    {
      "host": "example.com:443",
      "vm_name": "m101-policy",
      "proxy_type": "forward",
      "rule": "no applicable policies for op(action=net:connect:tcp, resource=net:domain:example.com:443)",
      …
      "reason": "No matching allow rule (default deny)"
```

```listing
title: una conexión denegada en el registro de auditoría de muestra de las docs
source: research/sources/docs-sandboxes.md
lang: json
note: El registro de muestra de la página Local audit logs, cortado a los campos que nombra el texto. Los campos de usuario, organización y sesión se cortan.
---
{
  "audit_event_id": "95e7257f-93c9-4f29-bde7-88830e2dae80",
  "timestamp": "2026-05-28T19:15:00.728933Z",
  "schema_version": "1.82.0",
  "category": "AUDIT_CATEGORY_EVALUATION",
  "decision": "AUDIT_DECISION_DENY",
  …
  "resource_id": "example.com:443",
  "os": "macos",
  "app_version": "v0.31.0",
  "client_name": "sbx",
  "hostname": "host-machine",
  "deny_reason": [
    "no applicable policies for op(action=net:connect:tcp, resource=net:domain:example.com:443)"
  ],
  "action_type": "network_egress",
  "network_egress": { "protocol": "tcp" },
  "agent": "claude"
}
```

En macOS los archivos son `audit-<utc-timestamp>-<process-uuid>-<seq>.jsonl` bajo `~/Library/Logs/com.docker.sandboxes/sandboxes/auditkit/` {{docs-sbx Local audit logs}}. El daemon finaliza un archivo `.tmp` en `.jsonl` cada 5 minutos, 1000 eventos o 50 MiB, y nunca borra uno. `category` es management, evaluation o execution, y `decision` es uno de cinco valores desde `AUDIT_DECISION_ALLOW` hasta `AUDIT_DECISION_APPROVAL_DENY` {{docs-sbx Audit record reference}}. `action_type` nombra el payload, como `network_egress`, `http_request` con método, host, puerto y path, o `tool_invocation`.

`client_name` es `sbx` y `hostname` nombra la máquina, que es como aparece un run de GitHub Actions con `runtime: docker-sbx` {{blog 2026-08-21}}. La entrega a Docker Cloud está activada por defecto y mantiene los eventos buscables por 90 días, con exportación CSV hasta 1 000 000 filas {{docs-sbx View and export audit events}}. Desde 0.39.0 también reenvía a Splunk Cloud, Dynatrace, Datadog o Sumo Logic {{docs-sbx SIEM forwarding}}.

```figure
id: fig-7-2
kind: flow
title: de Docker Home a un SIEM
claim: Una decisión de política se convierte en un registro JSONL en la máquina del desarrollador, y solo una política de organización impuesta hace que el daemon la escriba.
caption: Lee de arriba hacia abajo. El daemon trae la política de organización, la fusiona con las reglas deny locales y decide cada petición en el proxy. El registro va al directorio auditkit, donde la rotación lo finaliza y la entrega en la nube lo reenvía. De research/sources/docs-sandboxes.md (Local audit logs, Audit record reference) y capture/out/09-policy-log.json.
```

```takeaways
- Ejecuta `sbx policy ls` y busca la línea `Governance:` antes de depurar un host bloqueado.
- Agrega reglas deny locales cuando necesites menos de lo que permite la organización, y nunca esperes que un allow local funcione.
- Recolecta solo archivos `.jsonl` del directorio auditkit, y fija los mapeos de campos del SIEM a `schema_version`.
- Elimina y vuelve a crear una sandbox después de un cambio de política de filesystem.
```

Sources: docs-sbx Governance, Organization policies, Policy concepts, Local policy, Monitoring policies, AI Governance Audit Logs, Local audit logs, Audit record reference, Configure audit delivery, SIEM forwarding, View and export audit events, Sign-in enforcement, FAQ (research/sources/docs-sandboxes.md); help-sbx sbx create, sbx policy ls, sbx policy profile ls (research/sources/help-sbx.md); rel-sbx v0.32.0, v0.39.0 (research/sources/sbx-releases.md); blog 2026-08-21 and research/conflicts-register.md rows C16, C28, C37, C41; capture/out/03-policy-org.txt, 03-policy-profile-ls.txt, 09-check-verbose.json, 09-policy-log.json, 09-blocked.txt