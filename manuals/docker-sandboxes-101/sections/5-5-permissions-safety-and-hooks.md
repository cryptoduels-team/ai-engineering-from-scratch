# permisos, --safety y hooks

> Patrones de deny, allow y ask, luego un safety mode, y luego hooks que deciden si corre una llamada: las docs dicen que ninguna capa es límite de seguridad.

Tu agente corre en CI con `--exec`, y nadie mira la terminal. Quieres que `echo` corra, que `rm` nunca corra, y que toda otra llamada falle en cerrado salvo que su etiqueta sea `safe`. El agent file y una flag pueden decir eso, pero solo para llamadas que pasen por `docker-agent`.

Al terminar esta sección puedes escribir patrones de `permissions`, elegir un modo `--safety` para una ejecución no atendido y predecir un hook `pre_tool_use`.

```rule
label: lo que no son los permisos
source: docs-agent Permissions
---
The client enforces permissions. They stop accidents, but they are not a security boundary for an agent that you do not trust.
```

La misma página dice que el modo `restricted` es una capa extra contra llamadas no deseadas, no un límite de seguridad {{docs-agent Permissions}}. Para aislamiento, ejecuta el agente en una sandbox, como muestra [docker-agent run --sandbox](#s-docker-agent-run-sandbox-end-to-end).

## El agente protegido

```listing
title: un toolset de shell, un hook y dos patrones
source: capture/fixtures/agents/guarded.yaml
lang: yaml
note: El bloque models se corta.
---
version: "16"

agents:
  root:
    model: local
    description: Runs shell commands under a permission list and a hook.
    instruction: |
      Run exactly the shell commands the user lists, one tool call per
      command, in the given order. Then report each command and its
      result or refusal in one line each.
    max_iterations: 8
    toolsets:
      - type: shell
    hooks:
      pre_tool_use:
        - matcher: shell
          preempt_yolo: true
          hooks:
            - type: command
              command: ./fixtures/hooks/log-hook.sh
              env:
                M101_HOOK_LOG: ./work/hook-stdin.jsonl

permissions:
  allow:
    - "shell:cmd=echo*"
  deny:
    - "shell:cmd=rm*"
…
```

**Patrón de permiso:** un glob de nombre de herramienta con condiciones de argumento opcionales, como `shell:cmd=rm*`, en una lista `allow`, `ask` o `deny`. Los patrones del agent file y los de `settings.permissions` se fusionan, y gana el deny de cualquiera de los lados {{docs-agent Permissions}}.

**Safety mode:** lo que hace el runtime con una llamada que ningún patrón matcheó. Lee la etiqueta de la llamada, `safe`, `destructive`, o `unknown`, y el modo decide {{docs-agent Permissions}}:

| Modo | `safe` | `destructive` | `unknown` |
|---|---|---|---|
| `strict` | ask | ask | ask |
| `balanced` | allow | ask | ask |
| `restricted` | allow | deny | deny |
| `autonomous` | allow | allow | allow |

`--yolo` es lo mismo que `--safety autonomous` {{help-agent docker-agent run}}. Una sesión que nunca elige modo conserva el default viejo: las herramientas de solo lectura corren sin prompt, y toda otra herramienta pide {{docs-agent Permissions}}. Por eso la llamada `wc -l` en [run, new y doctor](#s-docker-agent-run-new-and-doctor) pidió aprobación aunque su etiqueta era `safe`: `shell` trae `readOnlyHint: false`.

## Tres llamadas en dos modos

El kit envió los mismos tres mensajes bajo `--safety strict` y `--safety restricted`, un comando por mensaje, sin terminal que respondiera un prompt.

| Comando | Qué decidió | `strict` | `restricted` |
|---|---|---|---|
| `echo m101-ok` | `allow: shell:cmd=echo*` | corrió, `m101-ok` | corrió, `m101-ok` |
| `pwd` | ningún patrón, etiqueta `safe` | pidió, y luego "The user rejected the tool call." | corrió, `$CAPTURE` |
| `rm -rf work/m101-nothing` | `deny: shell:cmd=rm*` | "Tool 'shell' is denied by permissions configuration." | la misma denegación |

Los patrones se comportaron igual en los dos modos, y solo cambió el `pwd` sin match. Bajo `restricted`, el modo permitió la etiqueta `safe`. Bajo `strict`, el runtime lanzó `tool_call_confirmation`, y la terminal vacía lo convirtió en una rechazo (`20-strict.txt`, `20-restricted.txt`).

## El orden, y lo que un hook puede cambiar

Las docs dan un solo orden para cada llamada {{docs-agent Permissions}}:

1. Los hooks `preempt_yolo` `pre_tool_use` corren primero, y ningún modo ni regla allow puede saltarse su deny o su ask.
2. Un patrón `deny` bloquea la llamada.
3. Un patrón `allow` la aprueba.
4. Un patrón `ask` le pregunta al usuario.
5. Sin match, el safety mode se aplica a la etiqueta de la llamada.
6. Cuando el modo pide ask, los hooks `pre_tool_use` default pueden allow, deny, o ask.
7. Sin decisión, se le pregunta al usuario.

**Hook:** una entrada `command`, `builtin`, `model` o `evaluator` que corre en un evento con nombre {{schema HookDefinition}}. Un hook `command` lee un objeto JSON por stdin y puede responder con JSON por stdout. El código de salida 2 bloquea, y el timeout default es de 60 segundos {{docs-agent Hooks}}.

```listing
title: lo que el hook recibió para la llamada rm
source: capture/out/20-hook-stdin.jsonl
lang: jsonl
note: La tercera de tres líneas, una por cada llamada del run con restricted.
---
{"agent_name": "root", "cwd": "$CAPTURE", "hook_event_name": "pre_tool_use", "safety_policy": "restricted", "session_id": "<uuid>", "tool_input": {"cmd": "rm -rf work/m101-nothing"}, "tool_name": "shell", "tool_use_id": "<call-id>"}
```

`log-hook.sh` agrega esa línea a un archivo e imprime `"permission_decision":"allow"`. El stream lo muestra como `pre_tool_use_pre_yolo` con `"allowed": true` en las tres llamadas. Aun así `rm` fue denegado y strict pidió de todos modos para `pwd`. Desde un hook que preempta, un veredicto de allow solo es un consejo {{schema HookMatcherConfig}}. Su deny o su ask habrían terminado la llamada.

Dos hooks más corren en cada llamada: `tool_input_transform` y `tool_response_transform` aparecen en cada stream, aunque ningún archivo los declare. `redact_secrets`, activo por defecto, instala un builtin en esos eventos {{schema AgentConfig}}. Un hook también puede correr varias veces a la vez. Cuando un mensaje pidió tres comandos, el hook corrió tres veces a la vez. Dos ejecuciones agregaron al archivo de log al mismo tiempo ([notas del kit](manuals/docker-sandboxes-101/capture/README.md)). Escribe cada registro en una sola escritura.

```figure
id: fig-5-5
kind: decision
title: tres llamadas de shell a través del orden de aprobación
claim: El hook que preempta permite cada llamada solo como consejo, y los patrones deciden `rm` y `echo`, y el safety mode decide solo `pwd`.
caption: Lee de arriba a abajo. Cada caja de pregunta es una etapa del orden, y la caja a su derecha es lo que la captura vio en esa etapa. El rosa es una denegación o un rechazo, y el oliva un comando que corrió. De capture/fixtures/agents/guarded.yaml, capture/out/20-strict.ndjson, 20-restricted.ndjson y 20-hook-stdin.jsonl.
```

```takeaways
- Ejecuta agentes no atendidos con `--safety restricted`, para que las llamadas sin match que no son seguras fallen en cerrado.
- Pon los comandos destructivos en `deny`, porque ningún modo y ningún allow de hook puede anular un deny.
- Usa un hook `preempt_yolo` para denegar o pedir, y nunca para conceder.
- Ejecuta el agente en una sandbox cuando no confíes en él, porque los permisos corren del lado del cliente.
```

Sources: docs-agent Permissions, Hooks (research/sources/docs-docker-agent.md, pages configuration/permissions, configuration/hooks); schema AgentConfig, HookMatcherConfig, HookDefinition (research/sources/agent-schema.json); help-agent docker-agent run (research/sources/help-docker-agent.md); capture/README.md; capture/fixtures/agents/guarded.yaml; capture/fixtures/hooks/log-hook.sh; capture/out/18-transcript.txt, 20-strict.txt, 20-strict.ndjson, 20-restricted.txt, 20-restricted.ndjson, 20-hook-stdin.jsonl