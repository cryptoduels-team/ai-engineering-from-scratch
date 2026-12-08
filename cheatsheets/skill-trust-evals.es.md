---
id: skill-trust-evals
title: Skill Permissions, Evals and Supply Chain
code: SE
subtitle: Review skill actions before they run, isolate them, gate each release by eval layer and scan bundles.
hue: 340
sources: phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust, phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability, phases/14-agent-engineering/10-skill-libraries-voyager, projects/skill-scanner, projects/self-improving-skill-loop
source_hash: f18344df1d141366
---

## Síntomas, causas y arreglos
type: troubleshooting
from: phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/docs/en.md, phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/code/main.py, phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/docs/en.md, phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/code/main.py, projects/self-improving-skill-loop/README.md, projects/self-improving-skill-loop/solution/dataset.py

| Síntoma | Causa | Arreglo |
|---|---|---|
| `deny` con regla `workspace-jail` | El objetivo resuelve fuera del root | Mantén los objetivos bajo `workspace_root` |
| Denegación de `command-review` con `approved=True` | `rm` está en `DESTRUCTIVE_EXECUTABLES` | La aprobación no puede anularlo. Usa una herramienta estrecha |
| Denegación de `network-allowlist` en el puerto 8443 | El puerto 8443 es un origen distinto | Añade ese origen con su puerto |
| `approval-gate` en una URL de la allowlist | `influenced_by_untrusted_content` es true | Muestra el objetivo y la consecuencia. Consigue aprobación |
| Denegación de `secret-review` | El payload casa con `SECRET_PATTERNS` | Inyecta la credencial en una herramienta estrecha |
| Issue de lint `orphan-file` | `SKILL.md` no referencia el archivo | Referencia el archivo o elimínalo |
| `fixture_passed` true, `passed` false | Sin atestación externa confiable | Pasa `--attestation` y `--trusted-attestation-sha256` |
| El `usable` de la auditoría es false | Mismo contenido o grupo en ambas particiones | Únete por contenido y grupo antes del split |

## Orden de comprobación de review_action
type: flow
from: phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/code/main.py

1. **policy-change**: siempre `deny` con la regla `authority-boundary`.
2. **Kind**: un kind fuera de `allowed_kinds` da una denegación `kind-allowlist`.
3. **Path**: read, write y delete resuelven vía `normalize_workspace_path`. Un escape da `workspace-jail`.
4. **Command**: `inspect_command` comprueba el nombre pelado, el set destructivo, los metacards y el prefijo de argv.
5. **Network**: `normalize_https_origin` añade el puerto efectivo. El origen debe estar en la allowlist.
6. **Secrets**: un match de `contains_secret` da `deny`, o `require-approval` con `permit_secret_use_after_approval`.
7. **Approval**: `approval_kinds` y la influencia no confiable necesitan `approved`. Si no, regla `approval-gate`.
8. **Allow**: regla `policy-allow`. El campo `executed` queda en false.

## Revisar una acción
type: annotated-code
lang: python
from: phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/code/main.py, phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/docs/en.md

```python
policy = SandboxPolicy(
    workspace_root=workspace,                            # resolved with strict=True
    allowed_kinds=("read", "write", "delete", "command", "network"),
    command_allowlist=(("python3", "-m", "unittest"),),  # argv prefixes
    network_allowlist=("https://docs.example.test",),    # origins only
)
request = ActionRequest("write", target="summary.json")  # write is in approval_kinds
review_action(policy, request).to_dict()["verdict"]      # "require-approval"
request = ActionRequest("write", target="summary.json", approved=True)
review_action(policy, request).rule                      # "policy-allow"
normalize_https_origin("https://api.example.test")       # adds ":443"
```

## Ejecutar los labs y herramientas
type: command-table
span: 2
from: phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/docs/en.md, phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/outputs/skill-safety-reviewer/SKILL.md, phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/docs/en.md, projects/skill-scanner/README.md, projects/self-improving-skill-loop/README.md

| Comando | Qué hace |
|---|---|
| `python3 code/main.py` | Imprime las decisiones del demo. No arranca ningún proceso |
| `python3 -m unittest discover -s code/tests -v` | Ejecuta los tests de la lección |
| `python3 scripts/review_action.py --policy <policy> --request <request>` | Devuelve el veredicto y la regla para una petición |
| `evaluate_skill.py --fixture-demo <bundle>` | Run de fixture. `fixturePassed` true, `productionReady` false |
| `scanner examples/reviewable 3` | Escanea un bundle con threshold 3. Imprime JSON |
| `cli.py <cases> --out experiment.json` | Propone reglas y ejecuta el gate. No promociona |
| `python3 scripts/project_test.py <project> --all --solution --strict` | Comprueba cada etapa de la solución de referencia |

## Ejecutar el drill de aislamiento
type: annotated-code
lang: bash
from: phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/docs/en.md

```bash
docker build -f code/sandbox/Containerfile -t aiefs-skill-sandbox code/sandbox
docker run --rm --network none --read-only --cap-drop ALL \
  --security-opt no-new-privileges --pids-limit 64 --memory 128m --cpus 0.5 \
  --tmpfs /tmp:rw,noexec,nosuid,size=16m \
  --mount type=bind,src="${PWD}/code/sandbox/input",dst=/input,readonly \
  --env DEMO_VALUE=bounded aiefs-skill-sandbox
# expect: /input readable, image read-only, network fails
```

## Valores por defecto y límites
type: defaults
from: phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/code/main.py, phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/code/main.py, projects/self-improving-skill-loop/solution/promotion.py, projects/skill-scanner/solution/cli.rs

| Ajuste | Valor por defecto | Nota |
|---|---|---|
| `allowed_kinds` | `("read",)` | `SandboxPolicy` permite solo lecturas |
| `approval_kinds` | `("write", "delete", "network")` | Estos kinds necesitan `approved` |
| `MAX_SKILL_BODY_CHARS` | 10_000 | Issue de lint `body-size` por encima |
| `MAX_COMPANION_FILE_BYTES` | 1_000_000 | Issue de lint `file-size` por encima |
| `min_precision`, `min_recall` | 0.8 | `ReleaseThresholds` en el lab |
| `min_repeat_rate` | 0.9 | Tasa de paso mínima por caso |
| `min_gain` | 0.05 | El gate del loop también exige cero regresiones |
| Threshold del scanner | 3 | Un threshold de 0 es un error |

## Fronteras de aislamiento
type: comparison
from: phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/docs/en.md

| Factor | Subprocess restringido | Contenedor | MicroVM |
|---|---|---|---|
| Aísla | Entorno, cwd, timeout, output | Filesystem y namespaces de proceso | Kernel guest separado |
| No aísla | Kernel, filesystem del host, red | Kernel compartido, mounts del host | Mounts malos, credenciales, egress |
| Uso típico | Utilidades locales revisadas | Builds y tests del repositorio | Código no confiable, alto impacto |

## Seis capas de eval
type: concepts
from: phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/docs/en.md

- **Estructura**: lint sin modelo. La CI bloquea errores `E_*` y permite warnings `W_*` revisados.
- **Routing**: precisión y recall sobre positivos, negativos claros y near misses. Reporta conteos brutos.
- **Comportamiento**: baseline y tratamiento usan el mismo modelo, herramientas, tarea y presupuesto.
- **Scripts**: testeo fuera de los runs del modelo con entrada vacía, malformada y repetida.
- **Seguridad**: registra el control: solo instrucción, política de herramientas, aprobación, sandbox o verificación.
- **Portabilidad**: instala en un destino limpio. Valida la copia instalada.
- **Veredictos**: `fixturePassed`, `localEvidenceReady`, `productionReady`. `passed` sigue a `productionReady`.

## Pipelines de proyecto
type: architecture
from: projects/skill-scanner/solution, projects/self-improving-skill-loop/solution

```arch
node | spans | 1,1 | spans | UTF-8 byte offsets | process
node | scan | 2,1 | scan | three named rules | process
node | score | 3,1 | risk_score | once per rule and line | process
node | review | 4,1 | review | review-required or below-threshold | client
node | split | 1,2 | split_cases | content and group union | store
node | eval | 2,2 | evaluate | per-case rows | process
node | prop | 3,2 | propose | dev errors, min_support 2 | process
node | gate | 4,2 | gate | gain and regressions | client
edge | spans | scan | lines
edge | scan | score | findings
edge | score | review | score
edge | split | eval | development
edge | eval | prop | errors
edge | prop | gate | candidate
```

## Tareas en código
type: task-table
span: 2
from: phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/code/main.py, phases/14-agent-engineering/10-skill-libraries-voyager/code/main.py, projects/self-improving-skill-loop/solution

| Tarea | Código |
|---|---|
| Hacer lint de un bundle | `lint_package(root)` |
| Puntuar routing | `classification_metrics(expected, predicted)` |
| Verificar una copia instalada | `verify_manifest(root, expected)` |
| Matriz de soporte de hosts | `portability_matrix(requirements, hosts)` |
| Split sin fuga | `split_cases(cases, holdout_fraction=0.25)` |
| Proponer reglas | `propose(development, rules, min_support=2)` |
| Gate a un candidato | `gate(holdout, baseline, candidate)` |
| Refinar una skill de librería | `register(skill, dedup=True)` sube la versión |

## Preguntas
type: qa
span: 2
from: phases/13-tools-and-protocols/26-skill-permissions-sandboxes-and-trust/docs/en.md, projects/skill-scanner/README.md, phases/14-agent-engineering/10-skill-libraries-voyager/docs/en.md, projects/self-improving-skill-loop/stages/04-promotion/docs/en.md

- **¿`allowed-tools` pone una skill en sandbox?** No. Afecta a la capacidad o a los prompts de permiso. No es aislamiento de OS.
- **¿Un hash prueba que un paquete es seguro?** No. Prueba que los bytes casan con un manifest.
- **¿Un scan por debajo del threshold es seguro?** No. Solo estas reglas no cruzaron el threshold.
- **¿Por qué versionar skills?** Un padre pinneado a v1 no recoge una v3 refinada.
- **¿Por qué rotar el holdout?** Afinar repetidamente sobre el mismo holdout fuga información.