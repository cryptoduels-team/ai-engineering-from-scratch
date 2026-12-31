---
name: skill-release-gate
description: Evalúa un paquete Agent Skill en busca de integridad estructural, calidad de los disparadores, mejora del artefacto, corrección de scripts, seguridad, integridad del árbol instalado y portabilidad al host objetivo antes del lanzamiento.
license: MIT
metadata:
  lesson: "27"
---

# Compuerta de lanzamiento de skills

Usa esta skill antes de publicar o distribuir un paquete de directorio Agent Skill.

## Flujo de trabajo

1. Resuelve `SKILL_ROOT` como el directorio absoluto que contiene este
   `SKILL.md` instalado. No supongas que el cwd del proceso es el paquete
   instalado.
2. Resuelve `TARGET_ROOT` desde el directorio de trabajo original del espacio
   de trabajo y resuelve el candidato suministrado por el usuario como un
   `TARGET_BUNDLE` absoluto.
3. Lee `references/eval-contract.md` desde `SKILL_ROOT`.
4. Inspecciona los casos de disparador positivos y casi-aciertos en
   `evals/cases.json` bajo `TARGET_BUNDLE`.
5. Inspecciona las aserciones de línea base compartida y con skill en
   `evals/artifacts.json` bajo `TARGET_BUNDLE`.
6. Inspecciona los resultados explícitos de script y seguridad en
   `evals/evidence.json` bajo `TARGET_BUNDLE`.
7. Inspecciona las capacidades de runtime declaradas en `assets/hosts.json`
   bajo `TARGET_BUNDLE` y verifica los hashes de los archivos del destino
   contra su `assets/manifest.json`.
8. Para producción, reemplaza las predicciones, artefactos, evidencias y
   capacidades de host deterministas por resultados capturados; establece los
   cuatro modos capturados; y vincula cada observación cruda de disparador,
   ambos artefactos, el conjunto completo de evidencias y la matriz de hosts no
   vacía a fuentes no vacías y a resúmenes de procedencia SHA-256 coincidentes.
   Estas comprobaciones locales pueden fijar `localEvidenceReady`, pero los
   hashes recomputables localmente no prueban la captura.
9. Obtén una atestiguación JSON externa cuyo `evidenceRoot` coincida con el
   informe, además del SHA-256 de sus bytes exactos desde una política o canal
   de lanzamiento de confianza separado. La atestiguación debe ser un archivo
   regular fuera del paquete de destino.
10. Antes de la ejecución, muestra el argv exacto resuelto. El evaluador
    instalado es `scripts/evaluate_skill.py` bajo `SKILL_ROOT`. Para el
    fixture de la lección incluida, arma argv con `python3`, esa ruta absoluta
    del evaluador, `--fixture-demo` y el `TARGET_BUNDLE` absoluto. Para
    producción, usa el mismo script instalado con `--attestation`,
    `--trusted-attestation-sha256` y el `TARGET_BUNDLE` absoluto, sin
    `--fixture-demo`.
11. Devuelve `checksPassed`, `fixturePassed`, `localEvidenceReady`,
    `trustAnchorValid`, `productionReady` y `passed` junto con la raíz de
    evidencias, los modos de evaluación, las comprobaciones fallidas, la
    precisión, la exhaustividad (recall), cada observación cruda de disparador,
    las tasas por caso de ejecuciones repetidas, la comparación de artefactos,
    la evidencia de script y seguridad, la verificación del árbol instalado y la
    matriz de portabilidad. Incluye la ruta del script resuelta, la ruta del
    destino resuelta, el cwd, el argv exacto y el código de salida. Marca las
    observaciones no disponibles como no verificadas.

## Contrato de salida

Devuelve el informe de evaluación JSON completo. Conserva cada comprobación
propia de una capa y su evidencia para que un agregado aprobado no pueda ocultar
un fallo de enrutamiento, artefacto, script, seguridad, árbol instalado o
portabilidad. `fixturePassed` informa un fixture didáctico exitoso.
`localEvidenceReady` informa solo la integridad local de los resúmenes. `passed`
es verdadero solo cuando `productionReady` también tiene un ancla de confianza
válida fuera del paquete.

## Comportamiento ante fallos

Si la configuración no es válida, la procedencia falta o no coincide, la
atestiguación de confianza falta o no es válida, un hash de archivo difiere,
falta una capacidad requerida o falla cualquier compuerta de producción, detente
con un resultado distinto de cero e informa la capa fallida. La ruta explícita
`--fixture-demo` puede salir con éxito solo cuando `fixturePassed` es verdadero,
y nunca respalda una afirmación de lanzamiento. Nunca publiques, instales en otro
lugar, repares evidencias, crees la decisión de confianza ni debilites un umbral
automáticamente.

No publiques un paquete solo porque SKILL.md se analice o un prompt positivo lo
active. No etiquetes un paquete como portátil cuando un destino omita archivos
acompañantes requeridos o ignore extensiones de runtime requeridas.
