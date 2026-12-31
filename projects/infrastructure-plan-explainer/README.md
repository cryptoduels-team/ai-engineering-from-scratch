# Explicador de planes de infraestructura

Lee un JSON de plan de Terraform guardado para un desarrollador que revisa un cambio propuesto. Conserva los marcadores de valores desconocidos y sensibles, separa el reemplazo de las actualizaciones en el lugar y traza las dependencias declaradas. Produce un resumen de revisión cuyas explicaciones enlazan a las direcciones exactas del plan; nunca aplica el plan.

La implementación usa Python 3.10+ y la biblioteca estándar. Las muestras son datos didácticos originales. Lee [API.md](API.md) para los contratos exactos de entrada, salida y error.

## Construye tu versión

```bash
python3 scripts/project_test.py infrastructure-plan-explainer --init learning-artifacts/infrastructure-plan-explainer
python3 scripts/project_test.py infrastructure-plan-explainer --stage 1 --path learning-artifacts/infrastructure-plan-explainer --strict
```

Un espacio de trabajo nuevo falla con claridad hasta que implementes el primer contrato. Las etapas posteriores conservan tu archivo fuente. La CLI y los ayudantes de presentación provistos son andamiaje; todas las decisiones de dominio llaman a tu implementación.

```bash
python3 scripts/project_test.py infrastructure-plan-explainer --all --path learning-artifacts/infrastructure-plan-explainer --strict
cd learning-artifacts/infrastructure-plan-explainer
python3 cli.py samples/input.json --output my-output
```

## Ejecuta la referencia y tu propia entrada

```bash
python3 scripts/project_test.py infrastructure-plan-explainer --all --solution --strict
cd projects/infrastructure-plan-explainer/solution
python3 cli.py samples/input.json --output demo-output
python3 cli.py /absolute/path/to/your-input.json --output your-output
```

Pasa el JSON de Terraform guardado directamente: terraform show -json saved.plan > input.json y después python3 cli.py input.json --output review. Las salidas son change-brief.md, resource-impact.json y review.html. El consumidor posterior carga resource-impact.json y sigue graph.edges from/to hacia resources por id. No hace falta un binario de Terraform ni credenciales de proveedor para explicar un archivo JSON existente.

## Ejemplo resuelto y límites

La contraseña de la base de datos pasa a [sensitive], incluidas las contraseñas anidadas en arreglos. Su endpoint calculado pasa a [unknown] aunque el objeto after omita esa clave.

La herramienta nunca aplica un plan. No predice la duración de una interrupción, el orden completo de ejecución, los costos ni el descubrimiento de dependencias en tiempo de ejecución; las referencias de configuración son evidencia con elementos sin resolver explícitos.

## Etapas

1. [Carga un plan versionado sin exponer valores sensibles](stages/01-load/docs/en.md)
2. [Clasifica las acciones de crear, actualizar, reemplazar y eliminar](stages/02-actions/docs/en.md)
3. [Traza las dependencias declaradas y los resultados desconocidos](stages/03-dependencies/docs/en.md)
4. [Exporta explicaciones de revisión enlazadas a direcciones](stages/04-brief/docs/en.md)

## Referencias principales

- [Referencia técnica](https://developer.hashicorp.com/terraform/internals/json-format)
