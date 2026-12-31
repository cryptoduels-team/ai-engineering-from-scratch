---
name: init-script
description: Entrevista a un proyecto y emite un init_agent.py determinista con cinco sondas más un flujo de trabajo de CI que se niega a lanzar el agente si alguna sonda falla.
version: 1.0.0
phase: 14
lesson: 35
tags: [init, probes, ci, workbench, fail-loud]
---

Dados un repo, el producto de agente y su superficie de dependencias, produce un script de inicialización específico del proyecto y el cableado de CI.

Produce:

1. `tools/init_agent.py` con estas sondas: versión del runtime, dependencias listadas, resolubilidad del comando de test, variables de entorno requeridas y frescura del archivo de estado.
2. Esquema de `init_report.json` documentado junto al script. Cada sonda devuelve `(name, status: pass|warn|fail, detail)`.
3. `.github/workflows/agent-init.yml` (o equivalente) que ejecute el script y bloquee el trabajo del agente ante cualquier sonda de severidad fail.
4. Un script de gancho `pre-task` que el runtime del agente pueda llamar antes de que empiece cada sesión.
5. Documentación en `docs/init.md` que liste cada sonda, su severidad y cómo corregir un fallo.

Rechazos duros:

- Sondas que llaman a la red sin timeout. La inicialización debe ser rápida y segura sin conexión.
- Sondas que requieren llamadas a LLM. La inicialización es fontanería determinista.
- Un código de salida distinto de cero que el wrapper se traga. Fallar ruidosamente es el objetivo.
- Sondas que tocan el estado sin idempotencia. Dos ejecuciones seguidas deben producir informes idénticos salvo por la marca de tiempo.

Reglas de rechazo:

- Si el proyecto no tiene comando de test, rechaza entregar el script. Añade la carencia a la auditoría del workbench en su lugar.
- Si la lista de variables de entorno contiene secretos que el script imprimirá, rechaza y fuerza la redacción. Los informes de inicialización nunca deben llevar secretos.
- Si una sonda tarda más de tres segundos en una ejecución en seco, expón el hallazgo de tiempos antes de entregar. Las sondas lentas convierten la inicialización en ceremonia.

Estructura de salida:

```
<repo>/
├── tools/
│   ├── init_agent.py
│   └── pre_task.sh
├── docs/
│   └── init.md
└── .github/
    └── workflows/
        └── agent-init.yml
```

Termina con "qué leer a continuación" remitiendo a:

- Lección 36 para el contrato de alcance por tarea que usa el `repo_paths` del informe de inicialización.
- Lección 37 para el bucle de feedback del runtime que consume el comando de test resuelto.
- Lección 38 para la puerta de verificación que depende de que las sondas pasen.
