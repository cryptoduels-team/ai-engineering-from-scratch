# Puerta de redacción de texto sensible

Detecta patrones de correo ASCII, direcciones IPv4 válidas e identificadores literales explícitos. Fusiona los tramos solapados, reemplaza su unión sin exponer los valores originales en los recibos y exporta JSONL redactado más un registro HTML inspeccionable.

Python 3.12 o posterior. No se requieren credenciales de modelo ni dependencias de terceros.

## Construye tu versión

Desde la raíz del repositorio:

```bash
python3 scripts/project_test.py sensitive-text-redaction-gate --init learning-artifacts/sensitive-text-redaction-gate
python3 scripts/project_test.py sensitive-text-redaction-gate --stage 1 --path learning-artifacts/sensitive-text-redaction-gate --strict
```

La primera ejecución falla a propósito hasta que implementes la etapa uno. La CLI y el renderizador HTML provistos son andamiaje; llaman a tus funciones. Implementa cada etapa sin reemplazar tu espacio de trabajo por la referencia.

```bash
python3 scripts/project_test.py sensitive-text-redaction-gate --all --path learning-artifacts/sensitive-text-redaction-gate --strict --report completion.json
cd learning-artifacts/sensitive-text-redaction-gate
python3 cli.py samples/input.jsonl --literals samples/literals.json --output demo-output
```

## Ejecuta la referencia

```bash
python3 scripts/project_test.py sensitive-text-redaction-gate --all --solution --strict
cd projects/sensitive-text-redaction-gate/solution
python3 cli.py samples/input.jsonl --literals samples/literals.json --output demo-output
```

Abre `demo-output/review.html` localmente. Sustituye la ruta de la muestra de entrada por tu propio JSONL para usar la herramienta más allá de la demostración. El [contrato de API](API.md) define las formas de entrada y salida admitidas.

## Resultado esperado e integración

Las tres notas creadas producen cuatro tramos de reemplazo: dos correos, una dirección IPv4 y un identificador de caso explícito. La tercera nota sobrevive sin cambios. El JSONL exportado puede leerse directamente en un paso de preprocesamiento de un conjunto de datos o de un prompt; conserva receipt.json a su lado para mostrar el alcance exacto admitido.

Los artefactos exportados son `redacted.jsonl, receipt.json and review.html`. Los fixtures provistos son ejemplos creados para este proyecto. Los casos reservados de las pruebas usan valores distintos y entradas malformadas; una demostración exitosa por sí sola no equivale a finalizar.

## Alcance

Este es un redactor acotado basado en patrones, no un detector general de PII ni una garantía de anonimización. Reconoce sintaxis de correo ASCII, direcciones IPv4 con puntos válidas y cadenas literales sensibles a mayúsculas. Los nombres, teléfonos, IPv6, direcciones ofuscadas y secretos codificados pueden permanecer. Los ids deben ser no sensibles. Revisa el texto restante antes de compartirlo. El HTML contiene solo texto redactado y recibos de desplazamiento, nunca los valores originales ni el diccionario de literales configurado.

## Etapas

1. [Detecta tramos sensibles acotados](stages/01-detect-spans/docs/en.md)
2. [Fusiona las uniones de solapamiento completas](stages/02-merge-overlaps/docs/en.md)
3. [Reemplaza tramos sin filtrar valores de origen](stages/03-redact-text/docs/en.md)
4. [Exporta registros redactados y evidencia acotada](stages/04-export-safe-records/docs/en.md)

## Referencias principales

- [Expresiones regulares de Python](https://docs.python.org/3/library/re.html)
- [Validación de direcciones IP de Python](https://docs.python.org/3/library/ipaddress.html)
