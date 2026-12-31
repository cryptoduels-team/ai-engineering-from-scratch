# Laboratorio de solicitudes duplicadas con retraso

Ayuda a quien desarrolla clientes a evaluar solicitudes duplicadas retrasadas para lecturas seguras. Envía un segundo intento solo después de un retraso configurable, acepta la primera respuesta válida y registra por separado la cancelación, la finalización tardía y el trabajo duplicado del servicio. Exporta un cliente HTTP acotado y un informe de latencia frente a trabajo desde endpoints locales controlados.

Solo la biblioteca estándar. Cuatro etapas, unas ocho horas. Las implementaciones en Go son ejercitadas por el calificador.

## Constrúyelo

1. [Mide la latencia de lecturas seguras](stages/01-measure-safe-reads/docs/en.md)
2. [Programa intentos duplicados con retraso](stages/02-schedule-duplicate/docs/en.md)
3. [Valida al ganador y contabiliza el trabajo tardío](stages/03-validate-and-account/docs/en.md)
4. [Exporta las compensaciones entre latencia y trabajo duplicado](stages/04-export-tradeoffs/docs/en.md)

```bash
python3 scripts/project_test.py hedged-request-lab --init /tmp/hedged-request-lab-work
python3 scripts/project_test.py hedged-request-lab --stage 1 --path /tmp/hedged-request-lab-work --strict
python3 scripts/project_test.py hedged-request-lab --all --solution --strict
```

El espacio de trabajo nuevo falla hasta que lo implementes. Las ejecuciones de la solución de referencia nunca otorgan certificados de finalización al aprendiz.

## Ejecuta la comparación de endpoints controlados

```bash
cd projects/hedged-request-lab/solution
go run . --samples 3 --delay-ms 10 --out /tmp/hedge-report.json
python3 -c 'import json; r=json.load(open("/tmp/hedge-report.json")); print("call ratio",r["hedgedCalls"]/r["baselineCalls"],"server work",r["fixtureWork"])'
```

La demostración que termina sola ejecuta endpoints HTTP reales de loopback, con un primario de 80 ms y un secundario de 5 ms. Compara la latencia del ganador en la línea base y con solicitudes duplicadas, las llamadas lanzadas y el trabajo del servidor. Los manejadores del servicio siguen trabajando a propósito después de la cancelación del cliente, así que el contador de completadas demuestra por qué una solicitud de cliente cancelada no prueba cómputo ni facturación ahorrados.

Reutiliza `Hedged` para lecturas seguras declaradas, o pasa `--primary URL --secondary URL` a la CLI. Cada endpoint debe devolver HTTP 200 con JSON `{value:"nonempty string"}`. El llamador es responsable de que las versiones de datos y la semántica sean equivalentes entre endpoints. El cliente predeterminado prohíbe las redirecciones; la biblioteca acepta un http.Client suministrado explícitamente.

Como máximo se ejecutan dos intentos GET por operación, los cuerpos de respuesta se limitan a 64 KiB, cada operación tiene un techo de dos segundos y la observación posterior al ganador se limita a 100 ms. El recibo de versión 1 distingue la latencia del ganador, los intentos, las solicitudes de cancelación, la cancelación observada, las observaciones tardías y los intentos de cliente no observados. Los percentiles locales son observaciones ilustrativas, no afirmaciones sobre el rendimiento de un servicio externo.

[Contextos de Go](https://pkg.go.dev/context), [HTTP de Go](https://pkg.go.dev/net/http) y [métodos seguros de HTTP](https://www.rfc-editor.org/rfc/rfc9110.html#name-safe-methods) definen los límites de la biblioteca.

## Evidencia de finalización

```bash
python3 scripts/project_test.py hedged-request-lab --all --path /tmp/hedged-request-lab-work --strict --report /tmp/hedged-request-lab-result.json
```

Los informes locales son evidencia autoinformada sin firma. Las figuras editables calculan valores ilustrativos; la CLI ejecuta la implementación real.
