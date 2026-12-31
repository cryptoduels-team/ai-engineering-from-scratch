# Seguridad: secretos, rotación de claves de API, registros de auditoría y medidas de protección

> Elimina la dispersión de secretos mediante vaults centralizados (HashiCorp Vault, AWS Secrets Manager, Azure Key Vault). Nunca almacenes credenciales en archivos de configuración, archivos de entorno en el VCS ni hojas de cálculo. Usa roles de IAM en lugar de claves estáticas; OIDC para CI/CD. El patrón de AI gateway es la solución de 2026: apps → gateway → proveedor de modelos, con el gateway obteniendo las credenciales del vault en tiempo de ejecución. Rota en el vault y todas las apps adoptan el cambio en minutos — sin redespliegues y sin mensajes de Slack del tipo "¿quién tiene la nueva clave?". Política de rotación ≤90 días; escanea con TruffleHog / GitGuardian / Gitleaks en cada commit. Zero-trust: MFA, SSO, RBAC/ABAC, tokens de corta duración, postura de dispositivos. El scrubbing de PII usa reconocimiento de entidades para enmascarar PHI/PII antes de reenviar; la tokenización consistente (enfoque Mesh) mapea los valores sensibles a placeholders estables para que el LLM preserve la semántica de código/relaciones. Egreso de red: servicios de LLM en una subred VPC/VNet dedicada con lista blanca únicamente para `api.openai.com`, `api.anthropic.com`, etc.; bloquea todo lo demás saliente. El detonante del incidente de 2026: un ataque de cadena de suministro a Vercel mediante credenciales de CI/CD comprometidas exfiltró variables de entorno en miles de despliegues de clientes.

**Tipo:** Aprender
**Lenguajes:** Python, TypeScript (stdlib, scrubber de PII de juguete + escritor de registro de auditoría)
**Prerrequisitos:** Fase 17 · 19 (AI Gateways), Fase 17 · 13 (Observabilidad)
**Tiempo:** ~60 minutos

## Objetivos de aprendizaje

- Enumerar los cuatro antipatrones de gestión de secretos (archivos de configuración en el VCS, variables de entorno codificadas en el código, hojas de cálculo, claves estáticas) y nombrar sus reemplazos.
- Explicar el patrón de «AI gateway que obtiene del vault» como estándar de producción de 2026.
- Implementar un scrubber de PII con tokenización consistente (mismo valor → mismo placeholder) para que la semántica sobreviva.
- Nombrar el incidente de cadena de suministro de Vercel de 2026 y lo que enseñó sobre la higiene de credenciales de CI/CD.

## El problema

Un practicante hace commit de `.env` con claves de API. Lo elimina rápidamente. Las claves ya están en el historial de git — el escaneo de GitGuardian lo detecta, y tu proceso de rotación es "avisar al equipo por Slack, actualizar 40 archivos de configuración, redesplegar todos los servicios". 8 horas después, la mitad de tus servicios están en producción y la otra mitad esperando ventanas de despliegue.

Por otro lado, los prompts de los usuarios incluyen "Mi SSN es 123-45-6789." El prompt va a OpenAI. Tienes un BAA, pero tu política interna exige enmascarar la PII antes de reenviar. No lo hiciste.

Por otro lado, el pod de LLM de tu clúster EKS puede alcanzar cualquier host de internet. Alguien extrae datos mediante consultas DNS hacia un dominio controlado por el atacante. Nada lo bloqueó.

La seguridad de los servicios de LLM tiene que abordar los tres vectores y poder demostrarlo después. Credenciales respaldadas por vault. Scrubbing de PII. Filtrado de egreso de red. Registros de auditoría como evidencia.

## El concepto

### Vault centralizado + obtención mediante rol de IAM

**Vault**: HashiCorp Vault, AWS Secrets Manager, Azure Key Vault, GCP Secret Manager. Una única fuente de verdad.

**Rol de IAM**: la app/gateway se autentica mediante su identidad de IAM, no mediante una clave estática. El vault devuelve el secreto durante la vida del token.

**El patrón de AI gateway**: el gateway obtiene `OPENAI_API_KEY` del vault en el momento de la petición. Rota en el vault; la siguiente petición recibe la clave nueva. Sin redespliegues.

### Política de rotación ≤ 90 días

Todas las claves de API, tokens raíz del vault, credenciales de CI/CD. Rotación automatizada donde sea posible. Rotación manual registrada y trazada.

### Escaneo de secretos

- **TruffleHog** — regex + entropía sobre commits.
- **GitGuardian** — comercial, alta precisión.
- **Gitleaks** — de código abierto, se ejecuta en CI.

Ejecutar en cada commit. Bloquear el PR si se detecta un secreto nuevo.

### Postura zero-trust

- MFA obligatoria en todas las cuentas.
- SSO mediante SAML/OIDC.
- RBAC (basado en roles) o ABAC (basado en atributos) para acceso de grano fino.
- Tokens de corta duración (horas, no días).
- Postura de dispositivos — solo equipos corporativos con cifrado de disco.

### Scrubbing de PII / PHI

Antes de que el prompt salga de tu infraestructura:

1. Reconocimiento de entidades (NER de spaCy, Presidio, soluciones comerciales).
2. Enmascarar las entidades detectadas: `"My SSN is 123-45-6789"` → `"My SSN is [SSN_TOKEN_A3F]"`.
3. Tokenización consistente (enfoque Mesh): el mismo valor se mapea al mismo placeholder para que el LLM preserve las relaciones.
4. Mapeo inverso opcional para la respuesta del LLM.

Los filtros regex estáticos capturan patrones básicos; el NER captura más. Usa ambos.

### Salvaguardas de entrada y salida

Entrada: bloquear jailbreaks conocidos, temas prohibidos; límite de tasa por usuario.

Salida: limpieza regex de secretos filtrados (patrones de claves de API, patrones de correo en contextos de rechazo), clasificador de violaciones de políticas.

### Lista blanca de egreso de red

Servicios de LLM en una subred dedicada:
- Lista blanca: `api.openai.com`, `api.anthropic.com`, endpoints de la base de datos vectorial, endpoints del vault.
- Todo lo demás: descartar.
- DNS mediante un resolver exclusivamente con lista de permitidos (evitar exfiltración por túnel DNS).

### Registro de auditoría

Registro inmutable de cada llamada al LLM con:
- Marca de tiempo.
- Usuario / tenant.
- Hash del prompt (no el prompt en crudo, por privacidad).
- Modelo + versión.
- Recuento de tokens.
- Costo.
- Hash de la respuesta.
- Cualquier activación de salvaguardas.

Conservar según el requisito regulatorio (SOC 2: 1 año, HIPAA: 6 años).

### El incidente de Vercel de 2026

Ataque de cadena de suministro: credenciales de CI/CD comprometidas exfiltraron variables de entorno en miles de despliegues de clientes. Lección: las credenciales de CI/CD equivalen a producción. Almacenarlas en el vault. Acotarlas al mínimo. Rotarlas con agresividad.

### Números que debes recordar

- Política de rotación: ≤ 90 días.
- Escaneo en cada commit: TruffleHog / GitGuardian / Gitleaks.
- Vercel 2026: credenciales de CI/CD comprometidas → miles de variables de entorno de clientes filtradas.
- Retención del registro de auditoría: SOC 2 = 1 año, HIPAA = 6 años.

```figure
i4-vault-rotation
```

## Úsalo

`code/main.py` implementa un scrubber de PII de juguete con tokenización consistente y un registro de auditoría de solo anexado (append-only).

## Llévalo a producción

Esta lección produce `outputs/skill-llm-security-plan.md`. Dado el alcance regulatorio y el estado actual, planifica la migración al vault, el scrubber, el egreso y el registro de auditoría.

## Ejercicios

1. Ejecuta `code/main.py`. Envía dos prompts que referencien el mismo SSN. Confirma que ambos reciben el mismo placeholder.
2. Diseña la política de egreso de red para un despliegue de vLLM sobre EKS que llama a OpenAI + Anthropic + Weaviate.
3. Descubres una clave en el historial de git (con 2 años de antigüedad). ¿Cuál es la respuesta correcta — rotar la clave, purgar el historial o ambas? Justifica.
4. Tu registro de auditoría crece 10 GB/día. Diseña niveles de retención (caliente 30 días, tibio 12 meses, frío 6 años).
5. Argumenta si la tokenización inversa (sustituir los valores reales de vuelta en la respuesta del LLM) compensa su complejidad frente a mantener visibles los placeholders.

## Términos clave

| Término | Lo que dice la gente | Lo que significa en realidad |
|------|------------------------|
| Vault | "almacén de secretos" | Servicio centralizado de gestión de credenciales |
| Rol de IAM | "autenticación basada en identidad" | Rol asumido por la app; devuelve credenciales de corta duración |
| OIDC para CI/CD | "tokens emitidos por la nube" | Sin claves estáticas en CI — identidad vía OIDC |
| TruffleHog / GitGuardian / Gitleaks | "escáneres de secretos" | Detección de secretos en el momento del commit |
| RBAC / ABAC | "control de acceso" | Basado en roles vs. basado en atributos |
| Scrubbing de PII | "enmascaramiento de datos" | Eliminar o tokenizar entidades sensibles |
| Tokenización consistente | "placeholders estables" | Mismo valor → mismo token cada vez |
| Enfoque Mesh | "tokenización Mesh" | Patrón de tokenización que preserva la semántica |
| Lista blanca de egreso | "lista de permitidos de salida" | Solo los dominios permitidos son alcanzables |
| Registro de auditoría | "historial inmutable" | Registro de solo anexado para cumplimiento |

## Lecturas adicionales

- [Doppler — Seguridad avanzada de LLM](https://www.doppler.com/blog/advanced-llm-security)
- [Portkey — Gestionar claves de API de LLM con referencias a secretos](https://portkey.ai/blog/secret-references-ai-api-key-management/)
- [Datadog — Buenas prácticas de salvaguardas para LLM](https://www.datadoghq.com/blog/llm-guardrails-best-practices/)
- [JumpServer — Buenas prácticas de gestión de secretos 2026](https://www.jumpserver.com/blog/secret-management-best-practices-2026)
- [Microsoft Presidio](https://github.com/microsoft/presidio) — Detección y anonimización de PII.
- [Documentación de HashiCorp Vault](https://developer.hashicorp.com/vault/docs)