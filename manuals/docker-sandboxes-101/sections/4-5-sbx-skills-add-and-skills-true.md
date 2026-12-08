# `sbx skills add` y `skills: true`

> Un almacén compartido de skills sirve a cada sandbox de un agente compatible de solo lectura por defecto, y `docker-agent` lee sus propios directorios de skills, no el almacén, con `skills: true`.

Guardas una skill `pdf` bajo `~/.claude/skills` en tu laptop. Dentro de una sandbox, el agente tiene su propio directorio home y nunca la ve. El almacén compartido de skills es el único lugar que llenas, y cada sandbox de un agente compatible lo lee.

Al terminar esta sección puedes llenar el almacén, elegir cómo monta cada sandbox y activar las mismas skills para `docker-agent`.

## El almacén

**Skill:** un directorio con un `SKILL.md` cuyos metadatos un agente lee en su system prompt, y cuyo cuerpo carga cuando una tarea coincide {{docs-agent How Skills Work}}.

**Almacén compartido de skills:** el directorio del host que `sbx` linkea dentro de cada sandbox para un agente compatible. En el host de la grabación estaba vacío:

```listing
title: el almacén antes de agregar ninguna skill
source: capture/out/15-skills-ls.json
lang: json
---
{
  "store": "$HOME/Library/Application Support/com.docker.sandboxes/sandboxes/agent-skills",
  "skills": []
}
```

En Linux el almacén es `~/.local/state/sandboxes/sandboxes/agent-skills`, y en Windows `%LOCALAPPDATA%\DockerSandboxes\sandboxes\state\agent-skills` {{docs-sbx Import skills from the host}}. `sbx reset` limpia el almacén compartido {{docs-sbx Shared store behavior}}.

## add, import, ls, rm y update

`sbx skills add <repository>` instala desde una URL de Git o un `owner/repository` de GitHub, y el repositorio debe contener al menos un archivo `SKILL.md` válido {{help-sbx sbx skills add}}. `--skill NAME` elige skills por nombre, repetible o separadas por comas, así que `sbx skills add anthropics/skills --skill pdf` instala una. El kit de captura no registró un `add`, porque el paso necesita GitHub. `sbx skills update` refresca solo las skills que instaló `add`, y `sbx skills rm` pregunta antes de eliminar una {{help-sbx sbx skills update}}.

`sbx skills import` copia skills ya instaladas en el host, comprobando seis directorios en orden, y gana la primera copia de un nombre duplicado {{help-sbx sbx skills import}}:

| Origen del host | Agente | Destino del mount en la sandbox |
|---|---|---|
| `~/.agents/skills` | Codex y Devin | `/home/agent/.agents/skills` |
| `~/.claude/skills` | Claude Code | `/home/agent/.claude/skills` |
| `~/.config/opencode/skills` | OpenCode | no listado en la tabla de las docs |
| `~/.copilot/skills` | Copilot | `/home/agent/.copilot/skills` |
| `~/.cursor/skills` | Cursor | `/home/agent/.cursor/skills` |
| `~/.factory/skills` | Droid | `/home/agent/.factory/skills` |

El orden viene del help text y los destinos del mount de las docs {{docs-sbx Import skills from the host}}. Claude, Codex, Copilot, Cursor, Droid y OpenCode pueden usar las skills importadas {{help-sbx sbx skills import}}. `sbx skills import` llegó en v0.37.0, y `add`, `update` y `rm` en v0.42.0 {{rel-sbx v0.42.0}}.

## Cómo ve una sandbox el almacén

Por defecto, las entradas del almacén se linkean de solo lectura al directorio de skills del agente. El directorio mismo se queda con escritura, así que los kits pueden instalar skills junto a ellas {{help-sbx sbx skills}}. Los links se hacen cuando el contenedor arranca {{help-sbx sbx skills}}. Así que una edición a una skill existente es en vivo, mientras que una entrada nueva del almacén llega a una sandbox en marcha solo en su siguiente arranque {{help-sbx sbx skills}}. Eliminar una skill rompe su link de inmediato.

`--skills off|readonly|readwrite` en `sbx run` o `sbx create` elige el modo por sandbox, y `readwrite` monta el almacén sobre el directorio para que las escrituras de la sandbox se compartan. El valor por defecto es `readonly`, o la configuración `skills.defaultMode`, que el host de la grabación tenía en su defecto ([la captura](manuals/docker-sandboxes-101/capture/out/02-settings.txt)). La flag de tres vías reemplazó a `--no-share-skills` en v0.43.0 {{rel-sbx v0.43.0}}. El kit de captura no listó ese directorio desde dentro de una sandbox, así que la forma del link no se muestra.

En un kit v3 el agente declara el path él mismo, con `agent-skills@1`, porque un runtime no puede saber dónde lee sus skills cualquier agente {{kitcap agent-skills@1}}. Cuando `mode` se omite, un runtime debe usar `readonly` {{kitcap agent-skills@1}}. El acceso efectivo es el más estrecho de la configuración del host y el `mode` del kit. Subir un path a `readwrite` es una ampliación que se detiene para aprobación, como explica [la sección de capabilities](#s-com-docker-sandbox-capabilities).

## docker-agent y skills: true

`docker-agent` no lee el almacén. Escanea sus propios directorios, y dos de ellos, `~/.claude/skills/` y `~/.agents/skills/`, también son fuentes de importación. Docker Agent escanea directorios estándar en busca de archivos `SKILL.md` {{docs-agent How Skills Work}}. Agrega el nombre y la descripción de cada skill al system prompt {{docs-agent How Skills Work}}:

| Path | Búsqueda |
|---|---|
| `~/.codex/skills/` | recursiva |
| `~/.claude/skills/` | solo hijos inmediatos |
| `~/.agents/skills/` | recursiva |
| `.claude/skills/` | solo el directorio actual |
| `.github/skills/` | cada directorio desde la raíz de git hasta el actual |
| `.agents/skills/` | cada directorio desde la raíz de git hasta el actual |

En el agent file, `skills: true` carga toda skill descubierta, una lista la restringe, y `false` la apaga {{docs-agent Filtering Skills}}. Un ítem de lista que sea `local` o una URL `http://` o `https://` es una fuente, y cualquier otra cadena es un nombre de skill. Un nombre que no coincide con ninguna skill descubierta produce una advertencia al arrancar y se ignora por lo demás {{docs-agent Filtering Skills}}. El agente necesita el toolset `filesystem` para leer archivos de skill, como lista [la sección de toolsets](#s-toolsets-and-mcps). `context: fork` en el front matter de una skill le dice al agente que corra la skill en un sub-agente aislado {{docs-agent Running a Skill as a Sub-Agent}}.

## En una sandbox de docker-agent

Con `docker-agent run --sandbox`, los paths del host de arriba son invisibles desde la VM. Docker Agent construye un kit antes de que arranque la sandbox y lo monta de solo lectura dentro de la VM en la misma ruta {{docs-agent Auto-Kit}}. Copia cada `SKILL.md` que encuentra en el host bajo `<kit>/skills/<skill-name>/` {{docs-agent What gets staged}}. Cada archivo de texto pasa un paso de redacción de secretos, y `--no-kit` apaga el staging. [La sección end-to-end](#s-docker-agent-run-sandbox-end-to-end) muestra el resumen impreso de lo que se preparó.

```takeaways
- Llena el almacén una sola vez con `sbx skills add` o `sbx skills import`, y vuelve a crear las sandboxes que deban ver entradas nuevas.
- Deja `readonly` como defecto, y elige `readwrite` solo para una sandbox que deba editar skills compartidas.
- Define `skills: true` y el toolset `filesystem` juntos en un agent file.
- Pon las skills para runs de `docker-agent` en el host en sus propios directorios, porque no lee el almacén.
- Usa `--sandbox` sin `--no-kit` para que las skills del agent file lleguen a la VM.
```

Sources: help-sbx sbx skills, sbx skills add, sbx skills import, sbx skills update (research/sources/help-sbx.md); docs-sbx Share agent skills, skills.defaultMode (research/sources/docs-sandboxes.md); docs-agent Skills, Sandbox Mode Auto-Kit (research/sources/docs-docker-agent.md); kitcap agent-skills@1 (research/sources/kit-capabilities.md); rel-sbx v0.37.0, v0.42.0, v0.43.0 (research/sources/sbx-releases.md); capture/out/02-settings.txt, 15-skills-ls.json, 15-skills-ls.txt