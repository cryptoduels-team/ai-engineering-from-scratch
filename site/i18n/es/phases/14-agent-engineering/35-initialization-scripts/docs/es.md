# Scripts de inicialización para agentes

> Toda sesión que arranca en frío paga un peaje. El agente lee los mismos archivos, reintenta los mismos sondeos y redescubre los mismos caminos. Un script de init paga el peaje una vez y escribe las respuestas en el estado.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 14 · 32 (Banco de trabajo mínimo), Fase 14 · 34 (Memoria del repositorio)
**Tiempo:** ~45 minutos

## Objetivos de aprendizaje

- Identificar el trabajo que un agente nunca debería tener que rehacer en cada sesión.
- Construir un script de init determinista que sondee el runtime, las dependencias y la salud del repositorio.
- Persistir el resultado de los sondeos para que el agente lo lea en lugar de volver a ejecutar las comprobaciones.
- Fallar en voz alta, rápido y con un único lugar donde mirar cuando la inicialización falla.

## El problema

Abre una sesión. El agente adivina la versión de Python. Adivina el comando de tests. Lista la raíz del repositorio cinco veces para encontrar el punto de entrada. Intenta importar un paquete que no está instalado. Le pregunta al usuario dónde vive el archivo de configuración. Para cuando hace una edición real, diez mil tokens se han ido a trabajo de preparación que debería haber sido un solo script.

La solución es un solo script de inicialización que se ejecuta antes de que el agente haga cualquier otra cosa y escribe un `init_report.json` que el agente lee al arrancar.

## El concepto

```mermaid
flowchart TD
  Start[Inicio de sesión] --> Init[init_agent.py]
  Init --> Probes[Comprobar entorno, dependencias,<br/>rutas, variables y pruebas]
  Probes --> Report[init_report.json]
  Report --> Decision{¿Funciona correctamente?}
  Decision -- Sí --> Agent[Bucle del agente]
  Decision -- No --> Halt[Detener la ejecución<br/>y avisar del fallo al usuario]
```

### Qué sondea el script de init

| Sondeo | Por qué importa |
|-------|----------------|
| Versiones de runtime | Una versión de Python o Node equivocada significa bugs silenciosos de versión errónea |
| Disponibilidad de dependencias | Un paquete que falta cuesta después diez veces el coste de detectarlo ahora |
| Comando de tests | El agente debe saber cómo verificar; si falta el comando, el banco de trabajo está roto |
| Rutas del repositorio | Las rutas hard-coded se desalinean; resuélvelas una vez y fíjalas |
| Variables de entorno | Un `OPENAI_API_KEY` faltante es una superficie de fallo, no un misterio de runtime |
| Frescura del estado y del tablero | El estado obsoleto de una sesión que terminó en crash es una trampa |
| Commit last-known-good | Ancla para el diff de la entrega al final de la sesión |

### Fallar en voz alta, fallar rápido, fallar en un solo lugar

El fallo de un sondeo significa detenerse y hacer visible el problema al humano. Nada de «el agente ya lo resolverá». Todo el sentido de init es negarse a arrancar cuando el banco de trabajo está roto.

### Idempotente

Ejecútalo dos veces seguidas. La segunda corrida debería ser un no-op salvo por un timestamp nuevo. La idempotencia es lo que te permite cablear el script a CI, hooks o un slash command de pre-tarea.

### Init frente a reglas de arranque

Las reglas (Fase 14 · 33) describen lo que debe ser cierto para actuar. Init es el script que establece que esas reglas se pueden comprobar. Las reglas sin init se convierten en «ten cuidado». Init sin reglas se convierte en un fracaso bien pulido.

```figure
wb-init-probes
```

## Constrúyelo

`code/main.py` implementa `init_agent.py`:

- Cinco sondeos: versión de Python, dependencias listadas vía `importlib.util.find_spec`, si el comando de tests se puede resolver, variables de entorno requeridas, frescura del archivo de estado.
- Cada sondeo devuelve `(name, status, detail)`.
- El script escribe `init_report.json` con el conjunto completo de sondeos y termina con código distinto de cero si falla cualquier sondeo de severidad bloqueante.

Ejecútalo:

```
python3 code/main.py
npx tsx code/main.ts
```

El script imprime la tabla de sondeos, escribe `init_report.json` y sale con cero en el camino feliz, o con un código distinto de cero y una lista de los sondeos que fallaron.

## Patrones de producción en el mundo real

Tres patrones separan un script de init útil de una ceremonia.

**Anclaje al commit last-known-good.** Compara el commit actual contra un archivo `LKG` escrito en el último merge exitoso. Si el diff excede un presupuesto (50 archivos por defecto), se niega a arrancar y exige que un humano ratifique la nueva línea base. Es lo que utiliza el AI Code Review de Cloudflare para acotar el alcance de sus agentes revisores: cada sesión de revisión se ancla al mismo last-known-good y nunca acumula deriva entre sesiones.

**Archivos de bloqueo con TTL.** Escribe un `prereqs.lock` tras la primera pasada de sondeos exitosa. Las corridas siguientes confían en el bloqueo durante N horas (24 h por defecto) y omiten los sondeos costosos. El script de init lee primero el bloqueo; si está fresco y el hash del manifiesto de dependencias coincide, sale sin repetir los sondeos. Es el mismo patrón que Docker usa para las cachés de capas: sondeo idempotente + hash de contenido = omitir.

**Sin red, sin LLM, sin sorpresas en el hot path.** Los sondeos de init son fontanería determinista. Un sondeo que llama a un LLM para clasificar un fallo, o que consulta un servicio externo para verificar una licencia, no es un sondeo: es un workflow. Si un sondeo tarda más de tres segundos en una corrida en seco, trátalo como un mal olor del banco de trabajo y sácalo de init o cachea su resultado.

## Úsalo

En producción:

- **Hooks de Claude Code.** El hook `pre-task` llama al script de init y se niega a lanzar el agente si falla.
- **GitHub Actions.** Un job `setup-agent` ejecuta el script de init; el job del agente depende de él.
- **Entrypoint de Docker.** El contenedor del agente ejecuta el script de init antes de hacer exec del runtime del agente; los logs afloran si falla.

El script de init es portable porque no hace ninguna llamada a un framework específico. Bash, Make o un archivo de tareas pueden envolverlo.

## Lánzalo

`outputs/skill-init-script.md` entrevista al proyecto, clasifica su trabajo de preparación en sondeos y emite un `init_agent.py` específico del proyecto más un workflow de CI que lo ejecuta antes de cualquier paso del agente.

## Ejercicios

1. Añade un sondeo que haga diff del commit actual contra el commit last-known-good y se niegue a arrancar si cambiaron más de 50 archivos.
2. Cablea el script para que escriba un archivo `prereqs.lock` y se niegue a arrancar si el bloqueo tiene más de siete días.
3. Añade una flag `--fix` que autoinstale las dependencias de desarrollo faltantes, pero que nunca modifique las dependencias de runtime sin aprobación.
4. Mueve los sondeos de funciones hard-coded a un registro en YAML. Defiende el trade-off.
5. Añade un presupuesto de tiempo por sondeo. Un sondeo que corre más de tres segundos es un mal olor del banco de trabajo.

## Términos clave

| Término | Lo que la gente dice | Lo que en realidad significa |
|------|----------------|------------------------|
| Sondeo | «Una comprobación» | Una función determinista que devuelve `(name, status, detail)` |
| Informe de init | «Salida de la preparación» | JSON escrito junto al estado con los resultados de los sondeos |
| Idempotente | «Seguro de volver a ejecutar» | Dos corridas seguidas producen informes idénticos salvo por el timestamp |
| Fallar en voz alta | «No te tragues los errores» | Detenerse y hacer visible el fallo al humano; sin fallback silencioso |
| Peaje de preparación | «Coste de arranque» | Los tokens que el agente gasta por sesión redescubriendo lo obvio |

## Lecturas adicionales

- [Anthropic, Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [GitHub Actions, composite actions for setup](https://docs.github.com/en/actions/sharing-automations/creating-actions/creating-a-composite-action)
- [microservices.io, GenAI dev platform: guardrails](https://microservices.io/post/architecture/2026/03/09/genai-development-platform-part-1-development-guardrails.html) — comprobaciones de pre-commit + CI como init
- [Augment Code, How to Build Your AGENTS.md (2026)](https://www.augmentcode.com/guides/how-to-build-agents-md) — expectativas de init
- [Codex Blog, Codex CLI Context Compaction](https://codex.danielvaughan.com/2026/03/31/codex-cli-context-compaction-architecture/) — el arranque de sesión como init consciente de la compactación
- Fase 14 · 33 — el conjunto de reglas que este script habilita
- Fase 14 · 34 — el archivo de estado que este script inicializa
- Fase 14 · 38 — la compuerta de verificación que el script de init alimenta
- Fase 14 · 40 — la entrega que consume el last-known-good del informe de init