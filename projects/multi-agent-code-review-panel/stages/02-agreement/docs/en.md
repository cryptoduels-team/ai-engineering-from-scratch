# Combina las confirmaciones de revisores independientes

Etapa 2 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Agrupa los hallazgos válidos por archivo, línea y regla. Cuenta un voto por revisor y por grupo, rechaza identidades de revisor duplicadas y conserva cada voto de gravedad. El quórum produce consenso; un hallazgo único sigue a la vista como needs-review. La marca de desacuerdo sobrevive al consenso para que el usuario pueda inspeccionar los juicios de gravedad contradictorios.

El límite de esta etapa es `aggregate`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

Un revisor repite un hallazgo cinco veces y un segundo revisor lo informa una vez. El respaldo es de dos ids de revisor distintos, no de seis informes. Las gravedades [3,2] producen consenso con disagreement=true.

```figure
pj-multi-agent-code-review-panel-2
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `aggregate` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Agrupa por la tupla estable (file,line,rule). Conserva los votos de gravedad y los ids de quien apoya en la salida, en lugar de reducir la decisión a un solo booleano.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py multi-agent-code-review-panel --init learning-artifacts/multi-agent-code-review-panel`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py multi-agent-code-review-panel --stage 2 --path learning-artifacts/multi-agent-code-review-panel --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/multi-agent-code-review-panel
node cli.ts --input samples/review.json --output panel.json --html panel.html
```

## Investiga en qué condiciones falla

Sube el quórum de 2 a 3 en la muestra. Identifica qué hallazgo verdadero pasa a needs-review y qué falso positivo ya era un hallazgo único.




## Referencias

[AbortController in Node](https://nodejs.org/api/globals.html#class-abortcontroller)
[Node test runner](https://nodejs.org/api/test.html)
