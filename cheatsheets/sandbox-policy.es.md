---
id: sandbox-policy
title: Sandbox Policy Ladder
code: SB
subtitle: Elige el aislamiento más económico que cumpla tus requisitos. Controla llamadas, red y secretos con sbx.
hue: 352
sources: phases/19-capstone-projects/26-sandbox-runner-denylist, projects/sandbox-ladder, manuals/docker-sandboxes-101
source_hash: b7be4aa7c12832ae
---

## La escalera de perfiles
type: comparison
span: 2
from: projects/sandbox-ladder/solution/stage2.rs, projects/sandbox-ladder/solution/stage4.rs

| Factor | process-fixture | filesystem-fixture | container-fixture | microvm-fixture |
|---|---|---|---|---|
| Coste | 1 | 2 | 3 | 5 |
| Control del sistema de archivos | no | sí | sí | sí |
| Negación de red | no | no | sí | sí |
| Kernel separado | no | no | no | sí |
| Residual | `shared-host-kernel`, `network-not-denied` | `shared-host-kernel`, `network-not-denied` | `shared-host-kernel` | ninguno |

## Ejecutarlo
type: command-table
span: 2
from: projects/sandbox-ladder/README.md, projects/sandbox-ladder/solution/cli.py, phases/19-capstone-projects/26-sandbox-runner-denylist/docs/en.md

| Comando | Qué hace |
|---|---|
| `python3 projects/sandbox-ladder/solution/cli.py untrusted=true,secrets=true,network=true,host_kernel=false --budget 3` | Simulación de política, salida JSON |
| `... --docker-image <image>` | Añade una previsualización de `docker run` |
| `... --docker-image <image> --execute` | Ejecuta dos sondas en una imagen local |
| `python3 scripts/project_test.py sandbox-ladder --stage 1 --path learning-artifacts/sandbox-ladder` | Califica la etapa 1 de tu versión |
| `python3 scripts/project_test.py sandbox-ladder --all --solution --strict` | Califica la referencia |
| `python3 code/main.py` | Demo de la lección, batería de permitir y denegar |
| `python3 -m pytest code/tests/ -v` | Pruebas de la lección |

## Pasos del planificador
type: flow
from: projects/sandbox-ladder/solution/stage1.rs, projects/sandbox-ladder/solution/stage2.rs, projects/sandbox-ladder/solution/stage3.rs, projects/sandbox-ladder/solution/stage4.rs, projects/sandbox-ladder/solution/cli.py, projects/sandbox-ladder/README.md

1. **needs**: analiza pares `key=true` y `key=false`. Una clave repetida o desconocida falla.
2. **satisfies**: `untrusted` o `secrets` requieren sistema de archivos. `network=true` requiere negación de red.
3. **satisfies**: `host_kernel=true` requiere un kernel separado.
4. **select**: conserva perfiles con coste a lo sumo el presupuesto, y luego toma el de menor coste.
5. **plan**: imprime el perfil y cada riesgo residual que deja.
6. **cli.py**: lo envuelve como JSON `schema_version: 1` con `runtime_verified` false.

## Salida del planificador para la muestra
type: annotated-code
lang: text
from: projects/sandbox-ladder/solution/stage4.rs, projects/sandbox-ladder/solution/cli.py

```text
profile=container-fixture mode=policy-simulation os_isolation=false
residual=shared-host-kernel  # sin núcleo propio
verify=runtime-configuration-and-escape-tests  # se imprime siempre
# claves del envoltorio JSON de cli.py
"mode": "policy_simulation", "runtime_verified": false
```

## Comando de diagnóstico de Docker
type: annotated-code
lang: bash
from: projects/sandbox-ladder/solution/cli.py, projects/sandbox-ladder/README.md

```bash
docker run --rm --pull=never \  # solo imágenes locales
  --network none --read-only \  # sin ruta, raíz de solo lectura
  --cap-drop ALL --security-opt no-new-privileges \
  --pids-limit 32 --memory 64m --cpus 0.5 \
  --user 65534:65534 <image> sh -c '<probes>'  # root_write, default_route
```

## Comprobaciones del runner de la lección
type: architecture
from: phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py, phases/19-capstone-projects/26-sandbox-runner-denylist/docs/en.md

```arch
node | call | 1,1 | Sandbox.run() | argv, shell=False | client
node | deny | 2,1 | _check_executable_denylist | nombre base bloqueado | process
node | interp | 3,1 | _check_argv_interpreter | -c, -e, --eval | process
node | meta | 4,1 | _check_shell_metachars | metacaracteres, shell desactivado | process
node | jail | 4,2 | _check_path_jail | ruta real bajo la raíz | process
node | proc | 3,2 | subprocess.run | entorno permitido y plazo | process
node | res | 2,2 | SandboxResult | denegación, demora o recorte | store
edge | call | deny |
edge | deny | interp |
edge | interp | meta |
edge | meta | jail |
edge | jail | proc | todos pasan
edge | proc | res | captura
```

## Valores por defecto de la lección
type: defaults
from: phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py, projects/sandbox-ladder/solution/cli.py

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `max_output_bytes` | `64 * 1024` | Luego el marcador de truncamiento |
| `timeout_seconds` | 30.0 | El demo usa 2.0 |
| `DENIED_EXIT_CODE` | -100 | Cualquier rechazo |
| `TIMED_OUT_EXIT_CODE` | -101 | Tiempo de espera de reloj de pared |
| `env_allowlist` | `("PATH", "HOME", "LANG", "LC_ALL", "TERM")` | Todas las demás variables se descartan |
| `shell` | `False` | Los metacaracteres se rechazan mientras esté apagado |
| `--budget` | 3 | Techo de coste del planificador |

## Tareas de política de red de sbx
type: task-table
span: 2
from: manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/7-2-org-policies-profiles-and-the-audit-log.md

| Tarea | Código |
|---|---|
| Fijar el preset global una vez | `sbx policy init balanced` |
| Listar reglas con sus ids | `sbx policy ls --wide --json` |
| Permitir un host para un sandbox | `sbx policy allow network --sandbox <name> example.com` |
| Negar un host al crear | `--deny-network <host>` en `create` o `run` |
| Predecir una decisión | `sbx policy check network --sandbox <name> <host:port> --json` |
| Leer qué decidió el proxy | `sbx policy log` con `--json` |
| Quitar una regla de permiso | `sbx policy rm network --sandbox <name> --id <uuid> --force` |
| Buscar reglas de organización | `sbx policy ls --source org` |

## Cómo decide sbx
type: concepts
from: manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/7-2-org-policies-profiles-and-the-audit-log.md, manuals/docker-sandboxes-101/sections/3-1-sbx-diagnose-and-the-microvm-boundary.md

- **Denegar gana**: una denegación vence a un permiso para el mismo hostname o CIDR.
- **deny_kind**: `implicit` significa que ninguna regla coincidió. `explicit` nombra la regla.
- **check network**: solo host y puerto; puerto 443 por defecto. Sale con 1 ante una denegación.
- **forward-bypass**: un túnel sin inspección y sin inyección de credencial.
- **Secretos**: el agente ve `proxy-managed` o `sbx-cs-<rand>`, nunca el valor.
- **Agente SSH**: el reenvío está activo por defecto. Las claves quedan en el host.
- **Gobernanza**: solo las reglas de permiso de la organización otorgan. Las reglas de denegación locales siguen aplicando.
- **Frontera**: el hipervisor, no la separación de privilegios dentro de la VM.

## Modos de seguridad para llamadas sin coincidencia
type: comparison
from: manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md

| Factor | `strict` | `balanced` | `restricted` | `autonomous` |
|---|---|---|---|---|
| Etiqueta `safe` | preguntar | permitir | permitir | permitir |
| Etiqueta `destructive` | preguntar | preguntar | denegar | permitir |
| Etiqueta `unknown` | preguntar | preguntar | denegar | permitir |

## Rechazos y arreglos
type: troubleshooting
from: phases/19-capstone-projects/26-sandbox-runner-denylist/code/main.py, projects/sandbox-ladder/solution/cli.py, projects/sandbox-ladder/solution/stage3.rs, projects/sandbox-ladder/solution/main.rs, manuals/docker-sandboxes-101/sections/3-3-sbx-policy-init-allow-deny-and-check-network.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `is on the denylist` | El nombre base de argv[0] está en `DEFAULT_DENYLIST` | Usa otra herramienta o cambia `denylist` |
| `use a script file instead of -c/-e` | Intérprete con una bandera de código en línea | Escribe el código en un archivo de script |
| `set shell=True to opt in` | Metacaracteres en argv con el shell apagado | Divide el comando en argv |
| `resolves outside project root` | `../`, una ruta absoluta o un symlink hacia fuera | Mantén las rutas bajo `project_root` |
| Error `Limit` del planificador | Ningún perfil suficiente dentro del presupuesto | Sube `--budget`. Un kernel necesita 5 |
| `Docker probe cannot establish independent guest kernel` | `--docker-image` con `host_kernel=true` | Usa solo la simulación de política |
| `conflicts with existing allow rule` | Denegación sobre un permiso en el mismo ámbito | Ejecuta primero `sbx policy rm network` |
| `403 Forbidden`, cuerpo de 90 bytes | Ninguna regla coincidió; se requiere aprobación | Añade una regla de permiso. No es un fallo de red |

## Preguntas y respuestas
type: qa
from: projects/sandbox-ladder/solution/main.rs, projects/sandbox-ladder/solution/stage2.rs, projects/sandbox-ladder/README.md, projects/sandbox-ladder/solution/cli.py, phases/19-capstone-projects/26-sandbox-runner-denylist/docs/en.md, manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md

- **¿`network=true` otorga red?** No. Significa que se requiere denegación de red.
- **¿Las cuatro necesidades con presupuesto 4?** `Limit`. Solo `microvm-fixture` tiene kernel, con coste 5.
- **¿La sonda de Docker prueba un microVM?** No. Prueba escritura root y la ruta por defecto únicamente.
- **¿El sandbox de la lección es una frontera del sistema operativo?** No. No usa namespaces, cgroups ni seccomp.
- **¿Los permisos del agente son una frontera?** No. Se aplican en el cliente. Usa un sandbox para aislar.

## Consejos
type: tips
from: phases/19-capstone-projects/26-sandbox-runner-denylist/docs/en.md, manuals/docker-sandboxes-101/sections/5-5-permissions-safety-and-hooks.md, manuals/docker-sandboxes-101/sections/3-5-sbx-secret-set-import-and-set-custom.md, manuals/docker-sandboxes-101/sections/3-4-sbx-policy-log-and-the-proxy.md

- Ejecuta agentes no atendidos con `--safety restricted`.
- Pon comandos destructivos en `deny`. Ningún modo ni hook puede anularlo.
- Almacena claves con `sbx secret set`, nunca con `-e KEY`.
- Apaga `ssh.agentForwardingEnabled` para un agente al que no dejarías firmar.
- Un permiso de host deja pasar cualquier cuerpo. Restringe una API con una regla HTTP del kit.
- En producción, añade un contenedor o microVM, suelta capacidades, monta el root en solo lectura.