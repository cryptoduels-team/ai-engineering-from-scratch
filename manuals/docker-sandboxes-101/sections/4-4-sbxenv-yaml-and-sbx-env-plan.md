# sbxenv.yaml y `sbx env plan`

> Un archivo de entorno declara el agente, kits, workspace, secretos, puertos, servidores MCP y comandos del host, y `sbx env plan` imprime cada cambio antes de que `create` o `run` lo aplique.

Un contribuyente nuevo clona tu repositorio y necesita la sandbox que tú usas. Eso significa el workload shell, el `hello-mixin`, un puerto publicado, una variable de saludo y un comando del host que prepara el workspace. Podrías enviar una lista de flags. Un archivo de entorno envía lo mismo como un solo archivo bajo control de versiones, y el contribuyente ve un plan antes de que nada corra.

Al terminar esta sección puedes escribir un `sbxenv.yaml`, leer su plan símbolo por símbolo y decir qué ediciones esperan al siguiente create.

## El archivo

**Archivo de entorno:** un `sbxenv.yaml` que declara una sandbox y los recursos del host a su alrededor, leído por los cinco comandos `sbx env` {{help-sbx sbx env}}. El kit de captura escribió este:

```listing
title: el archivo de entorno que escribió el kit de captura
source: capture/fixtures/env/sbxenv.yaml
lang: yaml
---
schemaVersion: "1"
name: m101-env
agent: shell
workspace: .
args:
  greeting:
    default: hello
    description: Greeting word
kits:
  - source: ../kits/hello-mixin
env:
  GREETING: ${{ env.args.greeting }}
lifecycle:
  initialize:
    - command: echo init
ports:
  - sandbox: 8080
    host: 18083
```

| Clave | Qué declara |
|---|---|
| `schemaVersion`, `name`, `agent` | la versión del archivo `"1"`, el nombre de la sandbox, el agente integrado o el kit |
| `args` | entradas con `default` o `required: true`, leídas como `${{ env.args.NAME }}` |
| `kits` | mixins, como una referencia o como `source` más `args` |
| `workspace`, `additionalWorkspaces` | los directorios del host a montar, con una forma de objeto para el modo clone |
| `env` | variables para la sandbox |
| `secrets`, `bindings`, `registries` | credenciales con `value`, `ref` o `command`, y los dominios que alcanzan |
| `mcp.servers` | servidores MCP registrados con el gateway |
| `ports` | puertos publicados, `sandbox`, `host`, `protocol`, `hostIP` |
| `lifecycle` | comandos del host bajo `initialize`, `postCreate`, `preRemove` |
| `sandboxOptions` | `template`, `memory`, `cpus`, `skills`, `writableEnvFiles` y más |

Las claves vienen de la referencia del archivo {{docs-sbx Top-level fields}} y del help del propio comando. Tres placeholders se expanden, `${{ env.args.NAME }}`, `${{ env.projectDir }}` y `${{ env.fileDir }}`, y un `$` en cualquier otro lugar es texto literal {{help-sbx sbx env create}}. Un path de kit o workspace relativo se resuelve contra el directorio del archivo que lo declara, así que `workspace: .` monta el directorio propio del archivo {{help-sbx sbx env}}. Un archivo sin `workspace` no monta nada {{rel-sbx v0.42.0}}.

## El plan

`sbx env plan` lee el archivo e imprime lo que aplicarlo configuraría. No aplica, no aprueba y no registra nada {{help-sbx sbx env plan}}.

```listing
title: el primer plan de m101-env
source: capture/out/14-env-plan.txt
lang: text
note: El bloque LOAD ENVIRONMENT se corta.
---
── ENVIRONMENT PLAN
   m101-env

   kits:
+    - source: $CAPTURE/fixtures/kits/hello-mixin

   workspace:  (present, not recorded as applied, needs your approval)
     path: $CAPTURE/fixtures/env

   env:
+    GREETING: hello

+  sandbox:
+    name: m101-env
+    agent: shell

   ports:
+    - sandbox: 8080
+      protocol: tcp4
+      host: 18083

   lifecycle:
     initialize:
+      - command: echo init
+        workdir: $CAPTURE/fixtures/env
+        envFiles:
+          - $CAPTURE/fixtures/env/sbxenv.yaml

   Plan: + 5 to add, ~ 0 to change, - 0 to destroy.

   this plan runs commands on this machine, outside the sandbox, with your own privileges
   ✓ not approved yet; applying asks once
```

El plan tiene la forma de tu archivo, y el margen lleva el veredicto. Existen cinco símbolos {{help-sbx sbx env}}. `+` agrega, `~` cambia y `-` destruye. `>` marca un comando que corre otra vez, y `!` marca un recurso que el entorno aplicó y ya no declara.

Una fila que no cambió y ya está aprobada se omite. Un valor literal de secreto aparece como su digest SHA-256 {{docs-sbx Review an environment plan}}. El protocolo `tcp4` no estaba en el archivo: los puertos publicados toman ese valor por defecto desde v0.42.0 {{rel-sbx v0.42.0}}. [La figura](#fig-4-4) sigue el archivo a través del plan hasta el registro de estado.

```figure
id: fig-4-4
kind: flow
title: un archivo de entorno se convierte en un plan, una aprobación y un registro de estado
claim: sbx env plan convierte el archivo en filas marcadas en el margen, la aprobación en el create las registra, y un plan posterior imprime solo las filas que se movieron.
caption: Lee de arriba hacia abajo. Las filas del plan son la captura de env plan, y la rama derecha es la segunda captura de plan, con el argumento greeting cambiado. La rama izquierda después de la aprobación sigue el help text de sbx env, porque el kit nunca aplicó el plan.
```

## Comandos del host y aprobación

El bloque `lifecycle` corre en el host, fuera de la sandbox, con tus propios privilegios. `initialize` corre en cada `create` y cada `run`, `postCreate` una vez que la sandbox existe, y `preRemove` después de que confirmas `sbx env rm` {{help-sbx sbx env}}. Los comandos corren a través de tu shell desde el directorio del proyecto, con `workdir` y `timeout` por comando. Un entorno con alguno de ellos pregunta en cada invocación, incluso uno que no los corre {{help-sbx sbx env}}. La razón es que aprobar un comando también confía en el script que llama. `--skip-host-commands` no corre ninguno, `--auto-approve` responde sí una sola vez, y `sbx settings set env.rememberHostCommands true` pregunta de nuevo solo cuando un comando cambia.

## El registro de estado y el segundo plan

`sbx` registra lo que aprobaste para cada entorno en su directorio de estado, no junto al archivo {{help-sbx sbx env}}. Una invocación posterior pregunta solo por lo que cambió {{help-sbx sbx env}}. La ruta exacta no se capturó, porque el kit corrió `plan` y nunca `create`. La segunda captura cambió en cambio una entrada:

```listing
title: el mismo archivo con un argumento cambiado
source: capture/out/14-env-plan-arg.txt
lang: text
note: Solo se muestra la fila cambiada y los totales.
---
$ sbx env plan --env-arg greeting=servus ./fixtures/env
…
+    GREETING: servus
…
   Plan: + 5 to add, ~ 0 to change, - 0 to destroy.
```

Cada fila sigue siendo `+`, porque nada fue aplicado. Después de un `create`, la misma edición imprime `~ GREETING: hello -> servus` y nada más, en la forma que el help text muestra para un argumento de kit cambiado {{help-sbx sbx env}}. Los cambios a workspaces, kits, puertos, secretos, bindings y `sandboxOptions` esperan al siguiente create. Los valores `env` nuevos llegan a la siguiente sesión {{docs-sbx Update an environment}}.

Varios argumentos `PATH` se fusionan en profundidad en orden, y un archivo posterior gana sobre uno anterior {{help-sbx sbx env create}}, y las listas como `ports` se concatenan en lugar de sobrescribir. Sin `PATH`, un `.sbxenv.yaml` en tu directorio home se fusiona debajo como capa base {{help-sbx sbx env create}}. Un `.sbxenv.yaml` oculto en el proyecto ya no se lee.

## rm, el archivo de solo lectura y --cloud

`sbx env rm` elimina la sandbox y los secretos aprovisionados en su scope. Los bindings se quedan, porque pertenecen al usuario. Para eliminar también los bindings que declara este entorno, pasa `--prune-bindings` {{help-sbx sbx env rm}}. El archivo mismo se liga solo lectura dentro de la sandbox, porque un agente que puede editarlo decide de qué pregunta el siguiente plan. `sandboxOptions.writableEnvFiles: true` levanta eso {{help-sbx sbx env}}.

Con `--cloud`, `workspace`, `additionalWorkspaces` y `clone` se rechazan, porque nombran directorios del host que una sandbox en la nube no puede montar {{help-sbx sbx env}}. Además, los bindings de puertos del host, las definiciones MCP y las fuentes dinámicas de secretos se rechazan antes de que corra algún comando del host. [La sección de nube](#s-sbx-cloud-run-move-and-ttl) muestra lo que queda.

```takeaways
- Espera que `sbxenv.yaml` sea de solo lectura dentro de la sandbox, y define `writableEnvFiles` solo cuando un agente deba editarlo.
- Ejecuta `sbx env plan` antes de `create` o `run`, y lee cada `+`, `~`, `-`, `>` y `!`.
- Espera un prompt en cada invocación mientras el archivo declare comandos del host.
- Vuelve a crear el entorno después de un cambio en kits, puertos, secretos o `sandboxOptions`.
```

Sources: help-sbx sbx env, sbx env create, sbx env plan, sbx env rm (research/sources/help-sbx.md); docs-sbx Sandbox environment files (research/sources/docs-sandboxes.md); rel-sbx v0.42.0 (research/sources/sbx-releases.md); capture/fixtures/env/sbxenv.yaml; capture/out/14-env-plan.txt, 14-env-plan-arg.txt