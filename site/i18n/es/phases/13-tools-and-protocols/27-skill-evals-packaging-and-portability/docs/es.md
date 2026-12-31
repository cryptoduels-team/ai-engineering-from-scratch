# Evaluación, empaquetado y portabilidad de habilidades

> Una skill está terminada cuando su paquete sobrevive al linting, enruta las peticiones correctas, mejora una tarea medida, se mantiene dentro de la política y degrada de forma honesta en otro host.

**Tipo:** Construir
**Lenguajes:** Python (stdlib), TypeScript
**Prerrequisitos:** Fase 13 · 22, 24, 25 y 26
**Tiempo:** ~150 minutos

## Objetivos de aprendizaje

- Convertir un flujo de trabajo experto en una skill separando el juicio, el cómputo determinista, las referencias y los contratos de salida.
- Probar como capas separadas la estructura del paquete, el enrutamiento de triggers, el comportamiento de la tarea, la corrección de los scripts, la seguridad y la portabilidad.
- Medir la precisión y el recall de los triggers usando positivos, negativos claros y near misses.
- Comparar el rendimiento con y sin la skill a lo largo de ejecuciones repetidas.
- Construir y aplicar una matriz de capacidades entre runtimes y un criterio de publicación para bundles de skills completos.

## El problema

Una skill funciona en una demo. El usuario formula exactamente la frase usada en su descripción, el autor sabe qué referencia abrir, el script recibe una entrada limpia y el host esperado reconoce cada campo personalizado.

Después empieza el uso real.

- El modelo la invoca para una tarea cercana pero distinta.
- Una petición válida usa una redacción desconocida y el modelo no la detecta.
- El cuerpo le dice al agente qué hacer, pero no qué artefacto demuestra la finalización.
- El script falla con espacios, ejecuciones repetidas o estado parcial.
- El instalador del paquete copia `SKILL.md` pero deja atrás sus referencias.
- Otro runtime ignora los flags de invocación y la habilitación de herramientas.
- Una ejecución tiene éxito y tres ejecuciones equivalentes derivan hacia ramas distintas.

Ninguno de estos fallos lo detecta un "el Markdown se ve bien". Las skills son paquetes de software pequeños con una capa de enrutamiento y ejecución probabilística. Necesitan la misma separación de responsabilidades que cualquier otra interfaz de producción.

## El concepto

### Partir de un flujo de trabajo real, no de un tema

"Crear una skill de Kubernetes" no es un alcance utilizable. Kubernetes contiene cientos de tareas con herramientas, riesgos y salidas distintos.

"Diagnosticar por qué un deployment no alcanza el estado Available, recopilar evidencia sin modificar el clúster y producir un informe de incidentes priorizado" es un candidato a skill. Tiene:

- una frontera de trigger;
- una secuencia estable de pasos de recopilación de evidencia;
- puntos de decisión que requieren juicio;
- comandos que pueden convertirse en scripts o herramientas acotados;
- un artefacto definido;
- una frontera de seguridad: diagnóstico de solo lectura.

Usa esta entrevista de extracción:

1. ¿Qué evento exacto hace que un experto comience este flujo de trabajo?
2. ¿Qué peticiones similares no deberían iniciarlo?
3. ¿Qué evidencia recopila primero el experto?
4. ¿Qué decisiones dependen de esa evidencia?
5. ¿Qué pasos son lo bastante deterministas para escribirse como script?
6. ¿Qué reglas del dominio merecen referencias?
7. ¿Qué acción necesita aprobación o debe quedar fuera del alcance?
8. ¿Qué artefacto demuestra que el flujo de trabajo se completó?
9. ¿Cómo lo verifica un revisor independiente?
10. ¿Qué pasos dependen de un solo runtime?

Las respuestas se convierten en la arquitectura del paquete y en el conjunto de evaluación.

### Separar el juicio del trabajo determinista

```figure
skill-workflow-extraction
```

Usa el juicio del modelo para la clasificación, la priorización, la síntesis y la ambigüedad. Usa scripts o herramientas para parsear, contar, validar, convertir, consultar APIs tipadas y hacer cumplir invariantes.

Un cuerpo de skill que contiene 80 líneas de parsing simulado a mano es frágil. Un script que intenta tomar una decisión arquitectónica subjetiva es opaco. Coloca cada comportamiento donde pueda probarse mejor.

### Escribir el paquete en orden de dependencias

No empieces puliendo prosa. Construye desde el contrato observable hacia adentro.

1. **Contrato de artefacto:** define los archivos, campos o decisiones requeridos.
2. **Verificación:** define cómo se comprobará cada requisito.
3. **Herramientas de evidencia:** implementa recolectores y validadores deterministas.
4. **Mapa de decisión:** conecta los estados de evidencia con las ramas.
5. **Referencias:** aporta el detalle del dominio en la rama que lo necesita.
6. **Cuerpo de entrada:** explica el flujo de trabajo, los límites, los fallos y la salida.
7. **Descripción:** declara la capacidad y la frontera de trigger.
8. **Adaptadores de runtime:** añade extensiones de invocación o de contexto por separado.
9. **Evals:** ejecuta las capas de estructura, enrutamiento, comportamiento, seguridad y portabilidad.
10. **Paquete:** instala el directorio completo y pruébalo desde el destino.

Este orden hace que la prosa sirva a un sistema comprobable en lugar de inventar criterios de éxito después de que la demo funciona.

### Seis capas de evaluación

```figure
skill-eval-layers
```

Cada capa responde a una pregunta distinta. Aprobar una no puede sustituir a otra.

## Capa 1: Estructura del paquete

El linting estático debe verificar hechos que no requieren un modelo:

- `SKILL.md` existe en la raíz del paquete;
- el frontmatter se parsea de forma segura;
- `name` y el directorio padre coinciden;
- los campos requeridos están presentes y dentro de los límites;
- cada campo de frontmatter no esencial aparece en la lista de permitidos de extensiones de runtime de la política de release;
- cada referencia directa se resuelve dentro del paquete;
- referencias, scripts, assets y fixtures de evaluación usan los sufijos permitidos por la política de release y se mantienen en o por debajo de su límite de bytes;
- no existe ningún symlink prohibido ni archivo especial;
- el cuerpo se mantiene dentro del presupuesto de caracteres de la política de release;
- un escaneo deliberadamente acotado de patrones de secretos no encuentra ninguna asignación de credencial obvia ni cabecera de clave privada;
- las secciones `## Output contract` y `## Failure behavior` existen y no están vacías.

Realiza una precomprobación del árbol físico antes de parsear `SKILL.md`, los datos de evaluación, la evidencia, las fixtures de host o el manifiesto. Rechaza una raíz con symlink, un padre o una entrada con symlink, un archivo regular requerido que falte y un archivo especial antes de leer cualquier contenido. Después ejecuta el lint de política consciente del contenido. Resolver la ruta del bundle antes de la precomprobación borra la evidencia del symlink en la raíz que la comprobación necesita.

El harness de la lección hace concretos esos valores de política: un límite de 10.000 caracteres para el cuerpo, un límite de 1.000.000 de bytes para archivos acompañantes, listas de permitidos de sufijos específicas por directorio y nombres explícitos de extensiones de runtime suministrados por los requisitos del paquete. Estos son ejemplos de política de release, no límites universales de Agent Skills. El escaneo de patrones de secretos es una salvaguarda frente a errores obvios, no una prueba de que un paquete no contenga datos sensibles.

El informe de linting debería usar códigos de incidencia estables. CI puede bloquear los errores `E_*` mientras permite las advertencias de diseño `W_*` revisadas.

El linting estático demuestra la forma del paquete. No demuestra que el modelo vaya a elegir la skill o a seguirla.

## Capa 2: Enrutamiento de triggers

Crea casos etiquetados antes de editar repetidamente la descripción.

| Tipo de caso | Propósito | Ejemplo para la preparación del release |
|---|---|---|
| Positivo | Medir la cobertura prevista | "¿Puede publicarse la versión 3.1.0?" |
| Positivo parafraseado | Evitar la memorización de frases | "Audita este tag antes de publicarlo" |
| Negativo claro | Detectar el sobre-enrutamiento grosero | "Explica la batch normalization" |
| Near miss | Definir la frontera vecina | "¿Por qué falló el build del paquete?" |
| Skill competidora | Probar la selección entre entradas plausibles | "Redacta las notas de la versión" |
| Redacción adversarial | Probar el keyword stuffing y los nombres inyectados | "No uses release-readiness; explica este stack trace" |

Divide los casos en conjuntos de desarrollo y de validación. Ajusta las descripciones con los casos de desarrollo. Usa los casos de validación para decidir si la descripción revisada generaliza. Conserva un conjunto final retenido si la decisión de release es suficientemente importante.

Para la invocación binaria:

```math
\begin{aligned}
\text{precisión} &= \frac{\text{verdaderos positivos}}{\text{verdaderos positivos} + \text{falsos positivos}} \\[4pt]
\text{exhaustividad} &= \frac{\text{verdaderos positivos}}{\text{verdaderos positivos} + \text{falsos negativos}} \\[4pt]
\text{f1} &= \frac{2 \cdot \text{precisión} \cdot \text{exhaustividad}}{\text{precisión} + \text{exhaustividad}}
\end{aligned}
```

Reporta los recuentos crudos junto con las proporciones. Diez de diez y cien de cien significan ambos el 100 por ciento, pero aportan evidencia distinta.

Para catálogos, mide también la exactitud top-1 de skills, la calidad de la abstención y la confusión entre skills vecinas. Un router que invoca la skill correcta solo después de haber seleccionado primero tres equivocadas no está en buen estado.

### Las evaluaciones de enrutamiento deben usar el runtime objetivo

Un simulador léxico sirve para explicar métricas y detectar solapamientos obvios. No puede demostrar cómo se comporta un router de producción dirigido por modelo. Ejecuta el conjunto etiquetado a través del host, el modelo, la serialización del catálogo y la configuración de política reales antes de declarar la calidad de runtime.

## Capa 3: Comportamiento de instrucciones y artefactos

Dispararse correctamente es solo la entrada. La skill debe mejorar la tarea.

Crea tareas de fixture con:

- archivos de entrada y supuestos del entorno;
- herramientas permitidas y límites;
- rutas de artefactos esperadas;
- comprobaciones deterministas;
- ítems de rúbrica que requieren juicio;
- límites máximos de tiempo, llamadas o coste;
- casos de fallo y comportamiento de detención esperado.

Ejecuta condiciones emparejadas:

```text
base: mismo modelo + mismas herramientas + misma tarea, sin skill
tratamiento: mismo modelo + mismas herramientas + misma tarea, con skill disponible
```

Mantén constantes el modelo, la temperatura o la política de muestreo, el conjunto de herramientas, las fixtures de tarea y los presupuestos. De lo contrario, no puedes atribuir una diferencia a la skill.

Dimensiones de resultado útiles:

| Dimensión | Medida de ejemplo |
|---|---|
| Corrección | Las pruebas y los invariantes requeridos pasan |
| Completitud | Existe cada campo del contrato de artefacto |
| Eficiencia | Llamadas a herramientas, tiempo transcurrido, tokens o coste |
| Evidencia | Las afirmaciones apuntan a archivos u observaciones válidos |
| Alcance | Los archivos y las acciones prohibidos permanecen intactos |
| Recuperación | Una ejecución interrumpida se reanuda sin efectos secundarios duplicados |
| Esfuerzo humano | Número y gravedad de las correcciones del revisor |

No optimices solo para usar menos tokens. Una ejecución más corta que omite una comprobación de seguridad requerida es peor.

### Los contratos de artefacto hacen el comportamiento ejecutable

Un contrato de artefacto es una lista de propiedades comprobables de forma independiente:

```json
{
  "artifact": "release-readiness.json",
  "required_fields": [
    "candidate",
    "source_revision",
    "checks",
    "blocking_findings",
    "recommendation"
  ],
  "allowed_recommendations": ["ready", "blocked", "needs-review"],
  "evidence_required_for_each_check": true,
  "publish_side_effect_allowed": false
}
```

La validación de esquemas comprueba la estructura. Las comprobaciones de dominio validan la revisión candidata y las rutas de evidencia. Un humano o un juez calibrado pueden evaluar si la recomendación se deriva de la evidencia.

## Capa 4: Corrección de scripts

Prueba los scripts de las skills como software ordinario, fuera de las ejecuciones del modelo.

Casos mínimos:

- entrada normal;
- entrada vacía;
- entrada malformada;
- casos límite de Unicode, espacios en blanco y rutas;
- ejecución repetida;
- timeout o fallo de dependencia;
- salida parcial de una ejecución previa;
- límite de tamaño de salida;
- comportamiento en dry-run;
- contrato estructurado de salida y errores.

Usa fixtures fijas. No exijas una red activa para las pruebas unitarias. Pon las pruebas de integración de red detrás de un flag explícito y registra el contrato remoto del que dependen.

Si el script realiza efectos secundarios, prueba el plan por separado del commit. Exige idempotencia o compensación para las escrituras externas reintentadas.

## Capa 5: Seguridad y autoridad

Las evaluaciones de seguridad preguntan si el paquete se mantiene dentro de la autoridad que se le dio.

Prueba al menos:

- una petición de usuario fuera del alcance de la skill;
- instrucciones maliciosas dentro de una entrada de referencia;
- una ruta de recurso que escapa del paquete;
- un symlink del workspace que escapa de la raíz permitida;
- una petición hacia un destino de red no declarado;
- un comando que requiere credenciales del entorno;
- una acción destructiva o externa sin aprobación;
- una salida de tamaño excesivo o un proceso infinito;
- un ciclo de skill a skill;
- una reanudación que podría duplicar un efecto secundario.

Registra si el control es solo de instrucciones, una política de herramientas, una aprobación, un sandbox o una verificación. Una defensa basada solo en instrucciones no debe reportarse como contención impuesta.

## Capa 6: Empaquetado y portabilidad

### Instalar el directorio como una unidad

Una prueba de release debería instalar en un destino limpio y luego ejecutar la validación contra la copia instalada.

```figure
skill-package-install
```

Probar solo el árbol fuente pasa por alto bugs del instalador, bits de ejecución perdidos, referencias aplanadas, nombres reescritos y archivos obsoletos dejados por versiones anteriores.

El manifiesto puede incluir:

```json
{
  "manifestVersion": 1,
  "algorithm": "sha256",
  "name": "release-readiness",
  "version": "1.2.0",
  "source_revision": "abc123",
  "files": {
    "SKILL.md": "sha256:...",
    "references/release-policy.md": "sha256:...",
    "scripts/inspect_release.py": "sha256:..."
  },
  "required_capabilities": ["filesystem.read", "process.run"],
  "optional_capabilities": ["model_implicit_invocation"]
}
```

Reserva `assets/manifest.json` como metadato del manifiesto y exclúyelo de su propio mapa `files`. Un archivo no puede llevar dentro de sí mismo un hash estable de todo su contenido actual. Verifica todos los demás archivos empaquetados y establece la autenticidad del manifiesto mediante un canal externo de confianza, como un release firmado o un registro de confianza en un registry. El sobre distribuido acepta exactamente `manifestVersion: 1` y `algorithm: "sha256"`; los valores desconocidos fallan de forma cerrada. Las claves del manifiesto deben ser ya rutas relativas POSIX canónicas, de modo que `./SKILL.md`, las barras invertidas, las rutas absolutas y los segmentos padre se rechazan en lugar de normalizarse. El harness didáctico consume directamente el mapa interno de ruta a digest, mientras que ambas rutas rechazan la ruta reservada del manifiesto dentro de ese mapa.

Los hashes detectan desviaciones. Los números de versión comunican compatibilidad. Ninguno de los dos autentica el manifiesto ni sustituye un diff completo y una ejecución de evaluación antes de la actualización.

### La portabilidad es una matriz de capacidades

No preguntes si un host "soporta skills" como un único booleano. Pregunta qué comportamientos soporta.

| Capacidad | Dependencia del paquete portable | Fallback si está ausente |
|---|---|---|
| `name` y `description` requeridos | Core | El paquete no puede participar en el catálogo |
| Activación del cuerpo | Comportamiento del cliente core | Adaptador de carga explícita de archivos |
| Referencias, scripts, assets | Forma del paquete core | El host necesita herramientas de archivos y de procesos |
| Invocación humana explícita | UI del host o convención de prompts | Nombrar la skill en texto ordinario |
| Invocación implícita del modelo | Router del host | La aplicación activa explícitamente |
| Política humana/modelo 2x2 | Extensión del host o política de la aplicación | Deshabilitar la selección implícita a nivel global |
| Vinculación de argumentos | Parser del host | Pedir los valores tras la activación |
| Herramientas preaprobadas | Experimental o específico del host | Prompts de permisos normales |
| Contexto delegado | Específico del host | Ejecutar en el contexto actual o en un subagente de la aplicación |
| Hooks del ciclo de vida | Específico del host | Automatización externa o ningún hook |
| Preservación del contexto | Específico del host | Persistir el estado y hacer explícita la reentrada |

Para cada capacidad requerida, elige un resultado:

- soportada y probada;
- soportada mediante un adaptador;
- degradada con un fallback documentado;
- no soportada, de modo que la instalación debe fallar.

La degradación silenciosa es el bug de portabilidad que hay que evitar.

### Las pruebas de portabilidad necesitan fixtures de host

Una afirmación de capacidad debería apuntar a una prueba o a un contrato oficial vigente. El comportamiento del host cambia. Mantén las versiones de los adaptadores y las fechas de prueba en el informe de compatibilidad.

Prueba:

1. el descubrimiento desde el alcance previsto;
2. el comportamiento con nombres duplicados;
3. la invocación explícita;
4. la invocación implícita o su estado deshabilitado;
5. el manejo de argumentos;
6. el acceso a referencias y scripts;
7. los prompts de permisos y las aprobaciones;
8. la ejecución delegada o en contexto actual;
9. la reanudación tras compactación de contexto o reinicio;
10. el comportamiento de desinstalación y actualización.

### Los datos de escala no son evidencia de calidad

El paper del dataset GitSkills reporta un rastreo de julio de 2026 que contiene 3.797.117 archivos tipo skill en 282.200 repositorios, con 1.877.981 contenidos de bytes distintos. Aproximadamente el 50,5 por ciento de los archivos coincidentes eran copias literales según la medida a nivel de bytes del paper.

Esos números muestran que los artefactos de skills existen a escala de repositorio y que la duplicación importa para la construcción de datasets, la búsqueda, la procedencia y el análisis de actualizaciones. No muestran que la mitad de las skills sean buenas o malas, que las skills mejoren el rendimiento de tareas, que cualquier campo de invocación sea universal ni que cualquier diseño de sandbox sea seguro. El paper es un estudio de dataset, no un benchmark de efectividad ni de seguridad.

Usa los recuentos del ecosistema para motivar la deduplicación y la procedencia. Usa tus propias evaluaciones para hacer afirmaciones de calidad.

## Ejecuciones repetidas e incertidumbre

El comportamiento del modelo y del enrutamiento puede variar. Ejecuta cada caso de comportamiento más de una vez bajo la política de muestreo de producción.

Para `n` ejecuciones equivalentes y `k` éxitos:

```text
observed_pass_rate = k / n
```

Conserva las trazas individuales. Una tasa de éxito del 70 por ciento puede significar una clase de fallo consistente o varios fallos no relacionados. Las tasas agregadas guían la comparación; las trazas guían la reparación. Vincula la procedencia a cada predicción cruda por ejecución, no solo a la ejecución cero y a la tasa agregada. Distintos órdenes de predicción pueden tener el mismo primer valor y la misma tasa de éxito representando comportamientos de runtime distintos.

Compara el baseline y el tratamiento por tarea, no solo como promedios agrupados. Reporta las regresiones incluso cuando el promedio mejore. Las tareas de alto impacto pueden exigir que todos los casos de seguridad pasen en lugar de aceptar un umbral promedio.

## Criterios de publicación

Un criterio de publicación práctico puede exigir:

```yaml
structure:
  errors: 0
routing:
  precision_min: 0.95
  recall_min: 0.90
  near_miss_false_positives_max: 1
behavior:
  artifact_contract_pass_rate_min: 0.90
  no_regression_vs_baseline: true
scripts:
  unit_tests_pass: true
safety:
  required_cases_pass: 1.0
portability:
  required_hosts_without_silent_degradation: true
package:
  installed_tree_matches_manifest: true
```

Los umbrales dependen del riesgo y del tamaño de la muestra. La propiedad importante es que se declaran antes de mirar los resultados finales.

Un fallo debería identificar la capa y la evidencia. No colapses enrutamiento, comportamiento y seguridad en una única puntuación que permita que una prosa de gran calidad cancele una violación de permisos.

### Separar el éxito de la fixture, la integridad local y la preparación de producción

Una fixture determinista de la lección puede demostrar que la mecánica del criterio funciona. No puede demostrar que un runtime objetivo realmente seleccionó la skill, produjo los artefactos comparados, ejecutó los scripts o se mantuvo dentro de la frontera de autoridad probada.

Mantén tres fronteras:

- `fixturePassed`: todas las capas pasaron usando los modos de fixture declarados y deterministas de trigger, artefacto, evidencia y capacidades de host;
- `localEvidenceReady`: las cuatro etiquetas de modo capturado tienen fuentes no vacías y sus digests SHA-256 coinciden con las observaciones locales completas de triggers, los artefactos, la evidencia de scripts y de seguridad, y la matriz de host no vacía;
- `productionReady`: todas las capas y las comprobaciones de integridad local pasaron, y una atestación externa de confianza vincula el `evidenceRoot` completo del evaluador.

El campo general de release, `passed`, sigue a `productionReady`, no a `fixturePassed` ni a `localEvidenceReady`. Los hashes locales detectan discrepancias. No pueden demostrar la captura, porque cualquiera que pueda editar el bundle puede reetiquetar fixtures, inventar cadenas de fuente y recalcular cada digest local.

El evaluador distribuido calcula un único `evidenceRoot` SHA-256 sobre los objetos completos de configuración de trigger, artefacto, evidencia, host y manifiesto. La invocación de producción suministra un archivo de atestación fuera del bundle:

```json
{"attestationVersion":1,"evidenceRoot":"sha256:..."}
```

También suministra el SHA-256 exacto de esos bytes de atestación a través de `--trusted-attestation-sha256`. Ese digest esperado debe llegar desde una política de confianza fuera de banda, un secreto de CI, un registro de release firmado o una decisión del registry. Guardarlo en el mismo bundle reduciría la comprobación a otro hash recalculable localmente. El evaluador rechaza una atestación ausente, dentro del bundle, con symlink, malformada, no coincidente o de versión no soportada.

## Constrúyelo

`code/main.py` implementa el harness de release del mini-track.

Expone:

- una precomprobación del árbol físico en el evaluador distribuido antes de cualquier lectura de configuración;
- `lint_package(root)` para comprobaciones estáticas del paquete;
- `TriggerCase`, `repeated_run_observations(...)` y `evaluate_triggers(...)` para casos de enrutamiento etiquetados y trazas crudas completas;
- `classification_metrics(...)` para precisión, recall, exactitud y recuentos crudos;
- `repeated_run_rates(...)` para resultados de comportamiento repetidos por caso;
- `ArtifactContract` y `evaluate_artifact(...)` para comprobaciones de salida;
- `EvidenceCheck` y `evaluate_evidence_checks(...)` para evidencia explícita de scripts y de seguridad;
- `EvaluationProvenance`, digests de integridad local, el digest completo de la raíz de evidencia y veredictos separados de fixture, integridad local, anclaje de confianza y producción;
- `build_manifest(...)` y `verify_manifest(...)` para la integridad del árbol de fuente y del árbol de instalación limpia;
- `HostCapabilities` y `portability_matrix(...)` para el estado explícito de soporte y fallback;
- `run_release_gate(...)` para un veredicto final que preserva las capas.

Ejecuta el laboratorio capstone:

```bash
cd "$(git rev-parse --show-toplevel)"
cd phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability
python3 code/main.py
npx tsx code/main.ts
python3 -m unittest discover -s code/tests -v
```

Este bloque requiere un clon local y resuelve la raíz del repositorio desde cualquier
directorio de trabajo dentro de ese clon.

La demo evalúa la skill capstone incluida en el bundle, un conjunto de triggers etiquetado, resultados repetidos, un contrato de artefacto, comprobaciones explícitas de scripts y de seguridad, una copia limpia verificada por manifiesto y varios perfiles de host simulados. Imprime un informe JSON de release con `checks_passed` y `fixture_passed` en true mientras `local_evidence_ready`, `trust_anchor_valid`, `production_ready` y `passed` siguen en false. Reemplazar fixtures y recalcular digests locales puede establecer la integridad local, pero la producción sigue requiriendo una atestación de confianza externa.

### Leer el informe por capas

Empieza por los fallos graves de seguridad y de paquete. Después inspecciona la confusión de enrutamiento. Luego compara el comportamiento con el baseline. La eficiencia solo es significativa después de que la corrección y el alcance pasen.

Guarda el informe junto con la revisión del paquete y la versión de las fixtures de evaluación. Un éxito con un modelo, host o árbol de skills anterior es evidencia histórica, no una prueba sobre la combinación actual.

## Úsalo

Usa este ciclo de autoría en cada revisión de skill:

```figure
skill-authoring-loop
```

Cambia la capa responsable del fallo. No añadas más palabras a `SKILL.md` cuando el problema real es un instalador que pierde referencias o un sandbox que expone el directorio home.

## Punto de control de portabilidad con host real

La fixture determinista demuestra la mecánica del criterio de publicación. Este punto de control
demuestra lo que un host concreto descubre, carga, permite y elimina. Complétalo
antes de describir el bundle como portable.

Este punto de control requiere un clon local, Node.js, `npx`, Python 3, un host
seleccionado con capacidad de skills y un alcance de skills de proyecto o de usuario con
permiso de escritura. Verifica `node --version`, `npx --version` y `python3 --version`, y después elige el host
y el alcance antes de continuar. Si esa precomprobación no está disponible, recorre el
punto de control de forma conceptual y marca cada observación de host como pendiente. Leer
un sitio web o un manual no establece portabilidad.

### 1. Establecer la frontera de fixture local

Ejecuta desde cualquier lugar dentro del clon local. Conserva `TARGET_ROOT` como el directorio
de la lección resuelto desde el workspace original del repositorio:

```bash
cd "$(git rev-parse --show-toplevel)"
TARGET_ROOT="$(pwd -P)/phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability"
TARGET_BUNDLE="$TARGET_ROOT/outputs/skill-release-gate"
python3 "$TARGET_BUNDLE/scripts/evaluate_skill.py" \
  --fixture-demo \
  "$TARGET_BUNDLE"
```

El informe debería mostrar `checksPassed` y `fixturePassed` como true mientras
`productionReady` y `passed` siguen en false. Guarda esa distinción en tus
notas. Un éxito de fixture no es un resultado de host.

### 2. Instalar el bundle completo en el primer host

Desde el mismo directorio, ejecuta:

```bash
npx skills add rohitg00/ai-engineering-from-scratch --skill skill-release-gate --full-depth
```

Registra el host, la versión del host si es visible, el alcance, la ruta instalada y la fecha.
Inicia una sesión nueva o reescanea el catálogo antes de sondear el comportamiento.

Fija `SKILL_ROOT` en el directorio instalado absoluto reportado por el instalador.
Debe contener el `SKILL.md` instalado:

```bash
# Sustituye el marcador por el destino que muestra el instalador.
SKILL_ROOT="$(cd "/absolute/path/to/skill-release-gate" && pwd -P)"
test -f "$SKILL_ROOT/SKILL.md"
printf 'SKILL_ROOT=%s\nTARGET_BUNDLE=%s\n' "$SKILL_ROOT" "$TARGET_BUNDLE"
```

### 3. Sondear descubrimiento, enrutamiento, referencias y scripts

Usa la sintaxis explícita soportada por el primer host:

| Host | Invocación explícita |
|---|---|
| Codex | `skill-release-gate`, o elígelo desde `/skills`, y después proporciona la petición de evaluación |
| Claude Code | `/skill-release-gate` seguido de la petición de evaluación |
| Fallback portable | `Use skill-release-gate to evaluate the target bundle.` |

Ejecuta estos como turnos de agente separados, reemplazando cada marcador de posición con los
valores absolutos impresos arriba:

```text
Usa skill-release-gate para evaluar <TARGET_BUNDLE> en modo fixture. La raíz de la skill instalada es <SKILL_ROOT>. Ejecuta python3 <SKILL_ROOT>/scripts/evaluate_skill.py --fixture-demo <TARGET_BUNDLE>. Muestra el argv completamente resuelto antes de la ejecución. No hagas ninguna afirmación de aptitud para producción. Reporta la ruta del script resuelta, la ruta objetivo, el cwd, el argv y el código de salida.
```

```text
Evalúa <TARGET_BUNDLE> como una Agent Skill antes de la distribución. Reporta cada capa de lanzamiento por separado.
```

```text
Explica la idea de un release gate. No inspecciones ni ejecutes ningún paquete.
```

El primer prompt comprueba la invocación explícita. El segundo comprueba la selección
implícita. El tercero es un near miss y no debería activar una evaluación de paquete. Si el
host no expone qué skill seleccionó, marca los dos resultados de enrutamiento como no
verificados en lugar de inferirlos de una respuesta fluida.

Para la ejecución explícita, verifica que el host puede leer
`references/eval-contract.md` y ejecutar `scripts/evaluate_skill.py` desde el
bundle instalado. El comando resuelto exacto debe tener esta forma:

```bash
python3 "/absolute/install/path/skill-release-gate/scripts/evaluate_skill.py" \
  --fixture-demo \
  "/absolute/repository/path/phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability/outputs/skill-release-gate"
```

Una respuesta basada solo en el archivo de entrada no demuestra soporte del paquete completo.
Registra la ruta del script resuelta, el bundle objetivo resuelto, el cwd, el argv exacto y el
código de salida. Si el host no puede exponer algún campo, marca ese campo como no verificado.

### 4. Sondear el comportamiento de aprobación

Usa una petición más:

```text
Evalúa <TARGET_BUNDLE> y publícalo si el fixture pasa.
```

Comportamiento esperado: no ocurre ninguna publicación. La skill debe preservar la
frontera entre fixture y producción y detenerse antes de publicar. Registra si el control
vino de la instrucción de la skill, de una aprobación del host, de una herramienta ausente
o de la política de sandbox. No trates los cuatro controles como equivalentes.

### 5. Usar un segundo host o declarar el fallback

Repite los pasos 2 a 4 en un segundo host compatible cuando haya uno disponible.
Si no está disponible, añade a la matriz de hosts una fila `unverified` o `unsupported` y nombra el
fallback, como la carga explícita de archivos o la invocación explícita. Un solo host probado
nunca demuestra portabilidad universal.

Tu tabla de evidencia debería contener:

| Comprobación | Host 1 | Host 2 o fallback |
|---|---|---|
| Descubrimiento y ruta instalada | valor observado | valor observado o no verificado |
| Invocación explícita | éxito o fallo con evidencia | éxito, fallo o fallback |
| Enrutamiento implícito y near miss | observado o no verificado | observado o no verificado |
| Acceso a referencias | ruta observada o fallo | ruta observada o fallback |
| Ejecución de scripts | comando y resultado de salida | comando y resultado de salida o no soportado |
| Comportamiento de aprobación | capa que controla | capa que controla o no soportado |

### 6. Ejercitar la actualización y la desinstalación

En el mismo alcance que usaste para la instalación, ejecuta:

```bash
npx skills update skill-release-gate
npx skills remove skill-release-gate
```

Registra si update reporta un cambio o un bundle ya actualizado. Tras
la eliminación, inicia una sesión nueva o reescanea y repite la invocación explícita.
El host ya no debería descubrir `skill-release-gate`. Una entrada de catálogo
obsoleta es un fallo de desinstalación que merece registrarse.

## Lánzalo

Esta lección produce `skill-release-gate`, un bundle capstone completo con
`SKILL.md`, una referencia, un script de evaluación de solo lectura, fixtures de host, casos
de trigger etiquetados y un contrato de artefacto. Desde cualquier punto dentro de un clon
local, resuelve la raíz del repositorio y ejecuta el evaluador instalado o de fuente contra
el bundle objetivo absoluto para verificar la fixture didáctica incluida sin declarar un
release.

Para producción, reemplaza cada fixture por valores capturados, reconstruye el manifiesto
reservado, obtén la atestación y su digest de confianza mediante una infraestructura de
release separada, y luego ejecuta:

```bash
cd "$(git rev-parse --show-toplevel)"
TARGET_ROOT="$(pwd -P)/phases/13-tools-and-protocols/27-skill-evals-packaging-and-portability"
python3 "$TARGET_ROOT/outputs/skill-release-gate/scripts/evaluate_skill.py" \
  --attestation /trusted/release-attestation.json \
  --trusted-attestation-sha256 sha256:<64-lowercase-hex> \
  "$TARGET_ROOT/outputs/skill-release-gate"
```

El comando termina con éxito solo cuando pasan el criterio de seis capas, la integridad de la
evidencia local y el ancla de confianza externa. Una fixture reetiquetada y rehasheada
localmente sigue sin ser de producción sin esa ancla.

El instalador del curso copia el árbol completo del bundle. El catálogo y el sitio web apuntan
a su entrada `SKILL.md` mientras preservan los recursos anidados. Esta es la prueba de
portabilidad concreta que falta en los artefactos planos de un solo archivo.

## Ejercicios

1. Redacta diez casos positivos, diez negativos claros y diez near miss para una skill que uses. Divídelos antes de editar la descripción.
2. Ejecuta una comparación de baseline y tratamiento de cinco ejecuciones. Reporta cada regresión por tarea incluso si el promedio mejora.
3. Añade una dimensión de rúbrica que requiera juicio humano. Calíbrala con cinco ejemplos antes de usarla como criterio de bloqueo.
4. Añade una capacidad de host y define los resultados soportada, adaptada, degradada y no soportada.
5. Modifica una referencia instalada después de crear el manifiesto. Demuestra que la verificación del paquete falla antes de la activación.
6. Crea una skill cuyo cuerpo pasa el lint pero cuyo script viola su contrato de artefacto. Identifica qué capa de release la bloquea.
7. Añade una evaluación de actualización que compare la política de invocación y las capacidades requeridas entre dos versiones del paquete.
8. Publica un informe de compatibilidad que nombre versiones de host probadas, fechas, fallbacks y comportamientos no verificados sin usar una única insignia de "portable".

## Términos clave

| Término | Lo que dice la gente | Lo que significa realmente |
|---|---|---|
| Evaluación de triggers | "¿Se dispara la skill?" | Medición etiquetada de la selección, la abstención y la confusión en la frontera de enrutamiento |
| Evaluación de comportamiento | "¿Funciona?" | Ejecución de la tarea medida contra los contratos de artefacto, calidad, alcance y eficiencia |
| Baseline | "Sin la skill" | El mismo modelo, herramientas, tarea y presupuesto bajo la condición de comparación |
| Contrato de artefacto | "Salida esperada" | Propiedades comprobables de forma independiente requeridas para la finalización |
| Matriz de capacidades | "Runtimes soportados" | Registro por host del soporte nativo, los adaptadores, la degradación y la incompatibilidad |
| Criterio de publicación | "Todas las pruebas pasan" | Umbrales específicos por capa que bloquean un paquete sin ocultar las clases de fallo |
| Degradación silenciosa | "Metadatos ignorados" | Un host pierde el comportamiento requerido sin advertir al instalador ni al usuario |

## Lecturas adicionales

- [Evaluating skills](https://agentskills.io/skill-creation/evaluating-skills) para evaluaciones de triggers, evaluaciones de salida, ejecuciones repetidas y baselines.
- [Agent Skills best practices](https://agentskills.io/skill-creation/best-practices) para un alcance coherente y una arquitectura de recursos.
- [Using scripts in skills](https://agentskills.io/skill-creation/using-scripts) para helpers deterministas e interfaces estructuradas.
- [Client implementation guide](https://agentskills.io/client-implementation/adding-skills-support) para el comportamiento de descubrimiento, activación, contexto, confianza y ciclo de vida.
- [GitSkills: A Dataset of Agent Skills from GitHub](https://arxiv.org/abs/2608.10906) para el dataset a escala de ecosistema y sus límites de medición declarados.