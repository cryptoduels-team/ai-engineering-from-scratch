---
name: skill-invocation-router
description: Define y prueba cómo se activan las habilidades de un catálogo Agent Skills. Distingue la petición humana, la selección implícita del modelo o agente, la invocación por programa, la combinación limitada de habilidades y la activación desde el entorno de ejecución.
license: MIT
metadata:
  lesson: "25"
---

# Router de invocación de skills

Usa esta skill cuando un host necesite una política de activación auditable en lugar de un único flag `invocable` indiferenciado.

1. Lee `references/invocation-model.md` y clasifica el canal solicitado.
2. Revisa `assets/host-policy.json` como configuración de adaptador de ejemplo, no como estándar portátil.
3. Ejecuta `python3 scripts/simulate_invocation.py --policy assets/host-policy.json --actor ACTOR --name NAME --description DESCRIPTION --query QUERY [--explicit-name NAME] [--caller-name NAME] [--depth N] [--user-invocable true|false] [--disable-model-invocation true|false]`.
4. Para una solicitud humana, de aplicación, de skill o de harness, exige un nombre descubierto exacto y su lista de permitidos específica del canal.
5. Para un llamador de skill, exige además la identidad del llamador, un destino no cíclico y una profundidad de composición acotada.
6. Para una solicitud de modelo o de agente autónomo, elimina los candidatos que el actor o las extensiones de host reconocidas vuelvan inelegibles.
7. Puntúa solo las descripciones restantes. Elige la coincidencia elegible más fuerte o abstente cuando ningún candidato elegible supere el umbral.
8. Devuelve la decisión JSON con el adaptador, el canal, la puntuación y el motivo de la política.

La activación carga instrucciones. No aprueba herramientas, cambios en el sistema de archivos, acceso a la red, uso de secretos ni scripts incluidos en el paquete.
