# Puntúa vectores en un proceso Rust real

Etapa 3 de 4. Lee los [requisitos previos del proyecto](../../../README.md) antes de empezar; esta etapa se apoya en los contratos anteriores.

## Qué cambia

Compila score.rs con la cadena de herramientas estándar de Rust y envía los vectores de consulta y de documento por stdin. Calcula la similitud del coseno y devuelve cero cuando el vector tiene norma cero. Combina el 60 por ciento de cobertura léxica de la consulta con el 40 por ciento de la puntuación coseno y usa los ids para desempatar. Prueba las dimensiones y los valores finitos antes de cruzar la frontera del proceso. Compila el binario de Rust en un directorio temporal privado y elimínalo al salir normalmente del proceso. Nunca confíes en un ejecutable que ya esté presente en una ruta temporal compartida y predecible.

El límite de esta etapa es `cosineScores, MemoryStore.search`. Mantén intacto el comportamiento de las etapas anteriores: el evaluador final ejecuta todas las etapas contra el mismo espacio de trabajo.

## Resuelve un caso concreto

El vector de consulta [1,1] y el documento [1,0] tienen coseno 1/sqrt(2), unos 0.707. Con una cobertura léxica de 0.5, la puntuación híbrida es 0.6*0.5+0.4*0.707, unos 0.583.

```figure
pj-memory-server-3
```

Cambia las entradas del laboratorio y calcula el resultado antes de leer sus métricas. La figura calcula a partir de esas entradas; las pruebas de la implementación de abajo siguen siendo la fuente de evidencia de finalización.

## Implementa el contrato

Implementa `cosineScores, MemoryStore.search` en tu espacio de trabajo `main.ts`. Lee los tipos exportados en la referencia solo después de intentar el contrato. Conserva los nombres públicos del esqueleto para que las pruebas puedan llamar a tu implementación. Devuelve valores estructurados en lugar de imprimir dentro de la función central; la CLI imprime el resultado final.

Usa el [contrato de API pública](../../../API.md) y las firmas tipadas del esqueleto. Devuelve valores desde las funciones centrales y deja que el controlador provisto se encargue de la entrada de archivos, el análisis de argumentos y la presentación.

Valida que los vectores sean finitos y de la misma longitud antes de enviar filas separadas por comas a Rust. Trata la norma cero como puntuación 0 y comprueba el número real de resultados del subproceso.

## Verifica y examina el resultado

Desde la raíz del repositorio, inicializa una vez con `python3 scripts/project_test.py memory-server --init learning-artifacts/memory-server`. Después evalúa de forma acumulativa:

```bash
python3 scripts/project_test.py memory-server --stage 3 --path learning-artifacts/memory-server --strict
```

Un espacio de trabajo nuevo debería fallar hasta que implementes el contrato. Cuando hayas completado todas las etapas, ejecuta tu artefacto real con la muestra provista:

```bash
cd learning-artifacts/memory-server
node cli.ts --data-dir memory-data --put samples/memory.json
node cli.ts --data-dir memory-data --query "cache policy"
node cli.ts --data-dir memory-data --history cache-policy
```

## Investiga en qué condiciones falla

Cambia la consulta en el laboratorio e inspecciona ambas contribuciones. Un coseno de hash alto sin solapamiento literal puede ser una colisión, no un respaldo semántico.




## Referencias

[MCP tools specification](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)
[Rust standard library](https://doc.rust-lang.org/std/)
[Node HTTP API](https://nodejs.org/api/http.html)
