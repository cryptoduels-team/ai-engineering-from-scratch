# Agente de navegador

Un recibo de ejecución de formularios que comprueba los valores solicitados antes de confiar en el banner de éxito.

Node 22.18+, Python 3, etiquetas del DOM, funciones asíncronas, argumentos de subproceso y arreglos de bytes. Chromium en vivo además requiere un ejecutable gstack browse instalado. El núcleo usa la biblioteca estándar. El calificador revisa el espacio de trabajo que elijas; nunca completa el comportamiento que falta a partir de la solución de referencia.

## Construye y ejecuta tu versión

Desde la raíz del repositorio, inicializa una sola vez. Un espacio de trabajo nuevo falla a propósito.

```bash
python3 scripts/project_test.py browser-agent --init learning-artifacts/browser-agent
python3 scripts/project_test.py browser-agent --stage 1 --path learning-artifacts/browser-agent --strict
```

Implementa cada etapa y después ejecuta el calificador acumulativo y el controlador de entrada incluido:

```bash
python3 scripts/project_test.py browser-agent --all --path learning-artifacts/browser-agent --strict
cd learning-artifacts/browser-agent
node cli.ts --task samples/contact.json --output browser-run.json
```

El controlador y las muestras sin conexión son andamiaje ya provisto. Sus importaciones resuelven contra tu implementación. Los tipos públicos de entrada y las firmas de las funciones viven en el espacio de trabajo inicial y en el [contrato de API](API.md).

## Inspecciona la referencia por separado

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py browser-agent --all --solution --strict
cd projects/browser-agent/solution
node cli.ts --task samples/contact.json --output browser-run.json
```

## Observa el cambio

La tarea de contacto rellena Mira Chen y mira@example.test, envía una vez y después verifica el estado del DOM y los píxeles de la captura. La segunda muestra empieza con un nombre ya relleno y necesita una acción menos.

Edita una copia de la muestra y vuelve a ejecutar el comando. Conserva la entrada junto a la salida para que otra persona pueda reproducir el resultado; las muestras provistas son datos didácticos creados para este proyecto.

## Integración y límites

Sustituye Driver por un adaptador que implemente observe, act y capture. Ejecuta cli.ts --live solo después de servir el fixture creado y configurar BROWSE_BIN.

El modo sin conexión ejercita las transiciones del fixture y los píxeles registrados. El verdor de los píxeles es una señal específica del fixture, no comprensión visual general. La CLI en vivo se limita a páginas de loopback permitidas de forma explícita.

Para una ejecución real de navegador, sirve el espacio de trabajo terminado en una terminal:

```bash
python3 -m http.server 8877 --bind 127.0.0.1
```

En otra terminal dentro de ese espacio de trabajo, configura BROWSE_BIN con tu ejecutable gstack instalado y después ejecuta `node cli.ts --task samples/contact.json --live`. El ejecutor navega por sí mismo a la URL de loopback configurada y guarda una captura real.

## Etapas

1. [Convierte el estado del DOM en acciones acotadas](stages/01-observations/docs/en.md)
2. [Detente al completar, estancarse o agotar el presupuesto](stages/02-bounded-loop/docs/en.md)
3. [Verifica los píxeles de la captura en Python](stages/03-visual-proof/docs/en.md)
4. [Maneja el fixture real y puntúa la ejecución](stages/04-real-browser/docs/en.md)


## Referencias principales

[Protocolo Chrome DevTools](https://chromedevtools.github.io/devtools-protocol/)
[Especificación PNG](https://www.w3.org/TR/png-3/)
[Controles de formulario HTML](https://html.spec.whatwg.org/multipage/forms.html)
