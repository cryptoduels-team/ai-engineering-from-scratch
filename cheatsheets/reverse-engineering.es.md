---
id: reverse-engineering
title: Reverse Engineering with rea
code: RE
subtitle: rea 6.7.0 con Ghidra 12.1.4: inspecciona binarios, lee registros de Evidence y compara paquetes.
hue: 200
sources: manuals/reverse-engineering-101, phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch, phases/13-tools-and-protocols/33-disassembly-and-control-flow, phases/13-tools-and-protocols/34-lifting-to-pseudocode, phases/13-tools-and-protocols/35-evidence-confidence-and-unknowns, phases/13-tools-and-protocols/36-rebuild-and-prove-equal, phases/13-tools-and-protocols/37-the-reverse-engineering-landscape, phases/13-tools-and-protocols/38-calling-conventions-and-stack-frames, phases/13-tools-and-protocols/39-compiler-idioms-and-optimization, phases/13-tools-and-protocols/40-linking-loading-and-stripped-binaries, phases/13-tools-and-protocols/41-recovering-data-and-types, phases/13-tools-and-protocols/42-dynamic-analysis-of-your-own-program, phases/13-tools-and-protocols/43-bytecode-and-managed-formats, phases/13-tools-and-protocols/44-binary-diffing-and-symbolic-execution, phases/13-tools-and-protocols/45-ai-assisted-reverse-engineering
source_hash: 65dedcb05fc8fd0b
---

## Dónde para rea y dónde arranca Ghidra
type: architecture
from: manuals/reverse-engineering-101/sections/1-1-rea-providers-and-evidence.md

```arch
node | cli | 1,1 | CLI de rea | una pregunta por llamada | client
node | mcp | 2,1 | Servidor MCP de rea | 207 herramientas, 6 prompts | client
node | session | 3,1 | BinarySession | un objetivo activo | process
node | art | 1,2 | rea-artifact-graph | sin Ghidra | process
node | prov | 2,2 | GhidraProvider | analyzeHeadless y un socket | process
edge | cli | session | una pregunta
edge | mcp | session | una sesión
edge | session | prov | enlazar Ghidra
edge | session | art | inspeccionar
```

## Una inspección, paso a paso
type: flow
from: manuals/reverse-engineering-101/sections/1-1-rea-providers-and-evidence.md, manuals/reverse-engineering-101/sections/3-1-inspect-artifact.md

1. **Llamador**: corre `rea inspect-artifact fixtures/ledger-arm64-O1 --format json`. No arranca Ghidra.
2. **rea-artifact-graph**: hace el hash del archivo con SHA-256 y detecta el formato desde los bytes mágicos.
3. **Manifiesto**: un nodo y una ocurrencia, con `integrity_policy` en `fail`.
4. **Respuesta**: el registro Evidence vuelve en menos de un segundo, sin Java.

## Un binario, de principio a fin
type: annotated-code
lang: bash
from: manuals/reverse-engineering-101/sections/r-1-commands-and-tools.md

```bash
rea doctor --provider ghidra                        # ¿está sano el proveedor?
rea inspect-artifact <path>                         # grafo del artefacto, sin Ghidra
rea analyze <path> --provider ghidra                # conteos de segmentos, procedimientos y cadenas
rea function <path> <name> --provider ghidra        # el expediente de un procedimiento
rea decompile <path> <name> --provider ghidra       # pseudocódigo de un procedimiento
```

## Trabaja con paquetes de Evidence
type: task-table
from: manuals/reverse-engineering-101/sections/r-1-commands-and-tools.md

| Tarea | Código |
|---|---|
| Listar los registros de un paquete sin carga útil | `rea inspect-evidence-bundle '{"path":"<bundle>", "detail": "summary"}'` |
| Escribir una copia canónica con claves ordenadas | `rea evidence-export <bundle> <out>` |
| Validar cada id de registro y manifiesto de un paquete | `rea evidence-import <bundle>` |
| Comparar dos paquetes por membresía de registros | `rea compare <left> <right>` |
| Mapear una dirección virtual a un offset de archivo | `rea address-to-file-offset <path> <address> --provider ghidra` |

## Pregunta a rea una cosa
type: task-table
from: manuals/reverse-engineering-101/sections/1-1-rea-providers-and-evidence.md

| Tarea | Código |
|---|---|
| Comprobar Ghidra y el entorno | `rea doctor --provider ghidra --format json --filter-output healthy,environment_healthy,scope,scope_checks` |
| Listar las capacidades | `rea capabilities --format json` |
| Inspeccionar un artefacto | `rea inspect-artifact fixtures/ledger-arm64-O1 --format json` |
| Inspeccionar un layout Mach-O en macOS | `rea inspect-macho` |

## Comandos y variables de entorno
type: command-table
from: manuals/reverse-engineering-101/sections/1-1-rea-providers-and-evidence.md, manuals/reverse-engineering-101/capture/README.md

| Comando | Qué hace |
|---|---|
| `rea function` | Llama a `analyze_function` para un dossier por procedimiento |
| `rea decompile` | Llama a `procedure_pseudo_code` para pseudocódigo |
| `rea analyze` | Llama a `binary_overview` para todo el binario |
| `GHIDRA_INSTALL_DIR` | Directorio de instalación de Ghidra, si no la vía Homebrew |

## Pins y límites
type: defaults
from: manuals/reverse-engineering-101/README.md, manuals/reverse-engineering-101/capture/README.md, manuals/reverse-engineering-101/sections/1-1-rea-providers-and-evidence.md, manuals/reverse-engineering-101/sections/3-1-inspect-artifact.md

| Ajuste | Defecto | Nota |
|---|---|---|
| rea | 6.7.0 | versión del paquete `rea-agents` |
| Ghidra | 12.1.4 | build PUBLIC |
| JDK | OpenJDK 21.0.12.1 | `JAVA_HOME` o la vía Homebrew |
| Llamada puntual a Ghidra | 7 a 9 s | importación en un proyecto nuevo |
| `integrity_policy` | fail | parámetro de `inspect-artifact` |

## Solución de problemas
type: troubleshooting
from: manuals/reverse-engineering-101/sections/r-1-commands-and-tools.md, manuals/reverse-engineering-101/sections/1-1-rea-providers-and-evidence.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| `rea doctor` falla una comprobación | Falta rea 6.7.0, Ghidra 12.1.4 o JDK 21 | Instala la versión fijada y corre `rea doctor` otra vez |
| La primera llamada a Ghidra tarda 7 a 9 s | Ghidra importa el archivo en un proyecto nuevo | Deja abierta una sesión MCP |
| `inspect-binary-layout` devuelve `capability_unavailable` | Usa el perfil pwntools, solo Linux x64 | Corrélola en Linux x64, o usa `rea inspect-macho` en macOS |

## Preguntas y respuestas
type: qa
from: manuals/reverse-engineering-101/sections/1-1-rea-providers-and-evidence.md, manuals/reverse-engineering-101/sections/3-1-inspect-artifact.md

- **¿Necesita `inspect-artifact` Ghidra?** No. Vuelve en menos de un segundo, sin Java.
- **¿Qué comando da pseudocódigo de una función?** `rea decompile`, que llama a `procedure_pseudo_code`.
- **¿Cuál es la primera llamada en un archivo nuevo?** Corre `rea inspect-artifact`. No necesita ningún motor.

## Consejos
type: tips
from: manuals/reverse-engineering-101/sections/1-1-rea-providers-and-evidence.md

- Pide a rea un registro Evidence y lee el propio listado de Ghidra cuando dudes.
- Usa la CLI para una pregunta y el servidor MCP para una sesión de muchas.
- Espera 7 a 9 s para la primera pregunta a Ghidra en un archivo, y milisegundos después.
