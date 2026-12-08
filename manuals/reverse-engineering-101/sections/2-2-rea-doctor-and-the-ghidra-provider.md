# rea doctor y el proveedor de Ghidra

> rea doctor corre nueve comprobaciones del scope de Ghidra, y el proveedor está disponible solo si pasan instalación, versión, analyzeHeadless, el descompilador nativo y el JDK 21.

Instalaste rea con `npm` y Ghidra con Homebrew, y tu primer `rea function` terminó con `provider_unavailable`. El mensaje te dice que corras `rea doctor`. El reporte tiene nueve comprobaciones del scope de Ghidra. Cada una trae un nombre, un flag `ok` y el path o versión que encontró. La primera comprobación que falla nombra el arreglo.

Al terminar esta sección puedes leer un reporte de doctor, nombrar la comprobación fallida y reparar la instalación desde su remediation.

## Lo que necesita el proveedor de Ghidra

**Ghidra provider:** el adaptador de rea que maneja una instalación existente de Ghidra vía `analyzeHeadless`. Necesita dos paths absolutos del entorno, `GHIDRA_INSTALL_DIR` y `JAVA_HOME`, y rechaza los relativos. La política fija las versiones: `SUPPORTED_GHIDRA_VERSION = "12.1.4"` y `SUPPORTED_GHIDRA_JAVA_MAJOR = 21`. En la práctica, el proveedor acepta Ghidra 12.1.x con un JDK completo de 64 bits. Debe estar dentro del rango que la instalación declara en `application.java.min` y `application.java.max` {{install Ghidra}}.

La instalación también debe guardar el descompilador nativo para el host, bajo `Ghidra/Features/Decompiler/os/<platform>/`. REA no compila ni instala herramientas nativas, y no cambia la configuración de cuarentena de Gatekeeper {{install Ghidra}}.

En el Mac de la captura, Homebrew puso ambas herramientas en su lugar:

```listing
title: los paths de Ghidra y JDK en el Mac de la captura
source: capture/out/00-versions.txt
lang: text
note: Cortado a los bloques de Ghidra y Java. Los bloques de rea, node, clang, llvm-objdump, macOS y WABT están cortados.
---
…
GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec
application.build.date=2026-Sep-21 2017 GMT
application.version=12.1.4
application.release.name=PUBLIC

JAVA_HOME=/opt/homebrew/opt/openjdk@21
$ /opt/homebrew/opt/openjdk@21/bin/java -version
openjdk version "21.0.12.1" 2026-08-18
OpenJDK Runtime Environment Homebrew (build 21.0.12.1)
OpenJDK 64-Bit Server VM Homebrew (build 21.0.12.1, mixed mode, sharing)
[exit 0]
…
```

Los docs de instalación dan los mismos pasos para cualquier host: extraer Ghidra, instalar JDK fuera de REA y exportar dos paths absolutos {{install Ghidra}}. En un Mac con Homebrew, esto es:

```bash
export GHIDRA_INSTALL_DIR=/opt/homebrew/Cellar/ghidra/12.1.4/libexec
export JAVA_HOME=/opt/homebrew/opt/openjdk@21
rea doctor --provider ghidra --format json
```

`--provider ghidra` angosta el reporte a un solo scope. Sin él, el reporte también cubre los proveedores Hopper, IDA, JADX y Kuna, el skill instalado y los registros de agent.

## Las nueve comprobaciones

```listing
title: el reporte de doctor para el scope de Ghidra
source: capture/out/01-doctor-ghidra.json
lang: json
note: Cortado a la cabeza, la primera comprobación y las dos comprobaciones que leen la instalación. Las otras seis comprobaciones están cortadas.
---
{
  "healthy": true,
  "environment_healthy": false,
  "scope": {
    "mode": "explicit",
    "clients": [],
    "providers": [
      "ghidra"
    ],
    "skill": false,
    "target": null
  },
  "scope_checks": [
    {
      "name": "node",
      "ok": true,
      "classification": "healthy",
      "detail": "22.22.0",
      "details": {
        "runtime": "node",
        "version": "22.22.0"
      }
    },
    …
    {
      "name": "ghidra-native_decompiler",
      "ok": true,
      "classification": "healthy",
      "detail": "/opt/homebrew/Cellar/ghidra/12.1.4/libexec/Ghidra/Features/Decompiler/os/mac_arm_64/decompile reports mach-o arm64, which matches darwin/arm64"
    },
    {
      "name": "ghidra-java",
      "ok": true,
      "classification": "healthy",
      "detail": "21.0.12.1; 64-bit; JDK; /opt/homebrew/Cellar/openjdk@21/21.0.12.1/libexec/openjdk.jdk/Contents/Home; accepted a 64-bit full JDK 21 or newer"
    }
  ]
}
```

`inspectGhidraInstallation` corre las ocho comprobaciones de Ghidra sin importar nada. Su orden es `configuration`, `platform`, `architecture`, `installation`, `version`, `headless`, `native_decompiler` y `java`, y el doctor antepone `ghidra-` a cada nombre. Una comprobación `node` viene primero. La tabla nombra lo que cada una lee y el código que devuelve cuando falla.

| Comprobación | Qué lee | En el Mac de la captura | Código de fallo |
|---|---|---|---|
| `node` | la versión de Node | `22.22.0` | `missing_dependency` |
| `ghidra` | `GHIDRA_INSTALL_DIR`, fijado y absoluto | `/opt/homebrew/Cellar/ghidra/12.1.4/libexec` | `not_configured` |
| `ghidra-platform` | el OS del host | `darwin` | `unsupported_host` |
| `ghidra-architecture` | la CPU del host | `arm64` | `unsupported_host` |
| `ghidra-installation` | `Ghidra/application.properties` bajo la instalación | el archivo de properties | `executable_missing` |
| `ghidra-version` | `application.version` contra 12.1.x | `12.1.4` | `unsupported_version` o `version_unresolved` |
| `ghidra-headless` | `support/analyzeHeadless`, o `.bat` en Windows | `support/analyzeHeadless` | `executable_missing` |
| `ghidra-native_decompiler` | `Ghidra/Features/Decompiler/os/mac_arm_64/decompile` y su cabecera ejecutable | `mach-o arm64`, que coincide con `darwin/arm64` | `executable_missing` |
| `ghidra-java` | el JDK, su versión mayor contra `application.java.min`, 64 bits, `javac` presente | `21.0.12.1`, 64 bits, JDK | un código por cada property que falle |


La comprobación del descompilador nativo lee la cabecera ejecutable del binario `decompile` y la compara con el host. Un build para otra plataforma se reporta por tanto como incompatible, incluso cuando el nombre de su directorio parece correcto {{install Ghidra}}. El doctor comprueba la plataforma, la arquitectura y la versión Ghidra 12.1.x. También comprueba `support/analyzeHeadless` o `support/analyzeHeadless.bat`, el rango mayor de Java de la instalación, un JDK de 64 bits, y `javac` o `javac.exe` {{install Ghidra}}. [La figura](#fig-2-2) dibuja las nueve en orden.

```figure
id: fig-2-2
kind: flow
title: las nueve comprobaciones de rea doctor para el scope de Ghidra
claim: rea doctor corre nueve comprobaciones del scope de Ghidra en orden fijo, y en el Mac de la captura todas pasaron con lo que encontraron.
caption: Lee de izquierda a derecha, luego hacia abajo, y las dos cajas de abajo son los dos veredictos del reporte. De capture/out/01-doctor-ghidra.json y 00-commands.txt, con el orden de src/ghidra/GhidraInstallation.ts en el tag.
```

## healthy y environment_healthy

El reporte tiene dos veredictos. `healthy` es el veredicto para el scope seleccionado, aquí `explicit` con `providers: ["ghidra"]`, y `scope_checks` lista solo las comprobaciones de ese scope. `environment_healthy` es el veredicto para el set completo de la auditoría. Es true solo cuando pasa cada comprobación fuera de los proveedores, pasa cada proveedor configurado, y al menos un proveedor está disponible.

En el Mac de la captura `healthy` es true y `environment_healthy` es false. Hopper, IDA y Kuna no están configurados allí, así que la fórmula los ignora, y Ghidra está configurado y pasa. El veredicto false viene por tanto de una comprobación fuera del scope de Ghidra. Esa comprobación está en el set que el `--filter-output` de la captura dejó fuera. Nombra el skill y los registros de agent de este usuario ([la captura](manuals/reverse-engineering-101/capture/README.md)).

El exit status sigue al scope. `rea doctor` regresó 0 ([la captura](manuals/reverse-engineering-101/capture/out/00-commands.txt)), porque un proveedor opcional que falta solo produce una nota para las tareas que no lo usan {{cli Output and exit status}}.

## Cuando falla una comprobación

El kit de captura no registró un doctor que falle, porque Ghidra estaba instalado. El fuente dice lo que verías. Con `GHIDRA_INSTALL_DIR` sin fijar, la comprobación `configuration` falla con el detail `GHIDRA_INSTALL_DIR is not set` y la remediation `Set GHIDRA_INSTALL_DIR to an extracted Ghidra 12.1.x release directory.`. Con un path relativo, el detail es `GHIDRA_INSTALL_DIR must be absolute`.

Un `rea function --provider ghidra` en una máquina así falla la selección con el código `provider_unavailable`, la categoría `unavailable` y `retryable: true`. El mensaje es `The selected analysis provider is unavailable. Review the reported local diagnostics or run rea doctor, then retry.`. Su `details.rejections[].diagnostics.checks[]` guarda las mismas ocho comprobaciones que el doctor. [La sección 2.3](#s-rea-capabilities) muestra esos diagnósticos dentro de `rea capabilities`, y [la referencia de errores](#s-ref-errors) lista los códigos.

Una comprobación no tiene arreglo en rea. Cada registro de Ghidra en macOS lleva la limitation de que "macOS sessions require a matching executable Ghidra native decompiler; REA checks for it but does not build native components or change Gatekeeper quarantine state." ([la captura](manuals/reverse-engineering-101/capture/out/06-function-percent-change.json)). Si el build de Homebrew de `decompile` falta o está en cuarentena, reparas Ghidra, no rea.

```takeaways
- Exporta `GHIDRA_INSTALL_DIR` y `JAVA_HOME` como paths absolutos antes del primer comando de rea.
- Corre `rea doctor --provider ghidra --format json` y lee `scope_checks` para el primer `ok: false`.
- Arregla la instalación desde la remediation de la comprobación, y luego corre el doctor otra vez.
- Lee `environment_healthy` como un reporte de toda la máquina, y `healthy` como el veredicto de tu scope.
```

Sources: install Ghidra (rea docs/installation.md); cli Output and exit status (rea docs/cli.md); rea at 27dc42d: src/config/environment.ts, src/ghidra/GhidraInstallationPolicy.ts, src/ghidra/GhidraReleasePolicy.ts, src/ghidra/GhidraInstallation.ts, src/ghidra/GhidraDoctor.ts, src/application/Doctor.ts, src/application/DoctorDiagnostics.ts, src/application/DoctorProviderIds.ts, src/domain/providerSelectionError.ts, src/domain/analysisErrorProjection.ts; capture/README.md; capture/out/00-commands.txt, 00-versions.txt, 01-doctor-ghidra.json, 06-function-percent-change.json