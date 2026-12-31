---
id: security-compliance
title: Secrets, Audit Logs and Compliance
code: AU
subtitle: Gestión de claves, ocultación de datos personales, registros de auditoría, webhooks firmados y plazos de la ley de IA.
hue: 140
sources: phases/17-infrastructure-and-production/25-security-secrets-audit, phases/17-infrastructure-and-production/26-compliance-frameworks, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea, projects/signed-webhook-inbox
source_hash: 67e98f82b081e529
---

## Ejecuta los laboratorios
type: task-table
span: 2
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/code/main.py, projects/signed-webhook-inbox/README.md

| Tarea | Código |
|---|---|
| Scrubber de PII y registros de auditoría, lección 25 | `code/main.py` |
| Mapa de controles y perfiles, lección 26 | `code/main.py` |
| Cronología de regulación de IA, fase 18 | `python3 code/main.py` |
| Demo del webhook: 202, 200, 401 | `go run . --mode demo` |
| Compilar el inbox del webhook | `go build -o /tmp/webhook-inbox .` |

## La pasarela obtiene las claves de Vault
type: architecture
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md

```arch
node | app | 1,1 | Aplicación | sin clave del proveedor | client
node | gw | 2,1 | Gateway de IA | rol IAM, salvaguardas | process
node | vault | 2,2 | Bóveda | OPENAI_API_KEY | store
node | egress | 3,1 | Lista blanca de salida | DNS solo de la lista blanca | process
node | prov | 4,1 | Proveedor del modelo | api.openai.com | model
node | audit | 3,2 | Registro de auditoría | inmutable, por llamada | store
edge | app | gw | petición
edge | gw | vault | lectura al atender la petición
edge | gw | egress | prompt limpio
edge | egress | prov | solo host permitido
edge | gw | audit | añadir
```

## Números de seguridad
type: defaults
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, projects/signed-webhook-inbox/solution/main.go, projects/signed-webhook-inbox/README.md

| Ajuste | Defecto | Nota |
|---|---|---|
| Rotación de claves | ≤ 90 días | claves, tokens raíz de Vault, credenciales CI/CD |
| Vida del token | horas | tokens de vida corta, no días |
| Retención de auditoría, SOC 2 | 1 año | conserva según la regulación |
| Retención de auditoría, HIPAA | 6 años | conserva según la regulación |
| Desfase de reloj del webhook | `5*time.Minute` | ambos lados del instante actual |
| Tamaño del cuerpo del webhook | 1..65536 bytes | léelo antes de decodificar |
| Secreto del webhook | WEBHOOK_SECRET | al menos 16 bytes |
| `--seconds` | 60 | vida del receptor, 1..600 |

## Entrada del registro de auditoría
type: annotated-code
lang: python
from: phases/17-infrastructure-and-production/25-security-secrets-audit/code/main.py

```python
entry = AuditEntry(
    timestamp=datetime.utcnow().isoformat() + "Z",
    user=f"user_{i:03}",
    tenant="tenant_01",
    model="anthropic/claude-3.7-sonnet",  # modelo y versión
    prompt_hash=hash_short(scrubbed),  # hash, no el prompt original
    response_hash=hash_short(response),
    input_tokens=len(scrubbed.split()),
    output_tokens=len(response.split()),
    cost_usd=0.0012,
    guardrail_trips=[],  # si se activa una salvaguarda
)
print(audit_log_call(entry))  # una línea JSON por llamada
```

## Eliminación de datos personales
type: concepts
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, phases/17-infrastructure-and-production/25-security-secrets-audit/code/main.py, phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md

- **Orden**: reconocer entidades, enmascarar, tokenizar consistente, mapeo inverso opcional.
- **Patrones del lab**: regex `SSN`, `EMAIL` y `PHONE` en `scrubber.scrub`.
- **Tokens consistentes**: el mismo valor mapea al mismo marcador.
- **Regex y NER**: la regex atrapa lo básico; NER atrapa más. Usa las dos.
- **Cuándo**: antes de llamar al LLM. La limpieza posterior no es defendible.
- **Almacenamiento**: solo prompts redactados y datos crudos con consentimiento.
- **Salvaguarda de salida**: limpieza con regex de claves de API filtradas.

## Vía del receptor de webhooks
type: flow
from: projects/signed-webhook-inbox/solution/main.go, projects/signed-webhook-inbox/README.md

1. **ReadDelivery**: requiere POST, un `X-Delivery-ID` válido y un `X-Timestamp` entero. Si no, 400.
2. **Verificar**: rechaza con 401 un timestamp fuera de la ventana de 5 minutos.
3. **Verificar**: compara el HMAC-SHA256 `v1=` de timestamp, ID y cuerpo con `hmac.Equal`. Si no, 401.
4. **Aceptar**: escribe con fsync y un enlace duro atómico. Una entrega nueva devuelve 202.
5. **Reintentar**: el mismo ID con el mismo cuerpo devuelve 200.
6. **Conflicto**: el mismo ID con un cuerpo distinto devuelve 409.
7. **Repetición**: un ID `--run` explícito escribe un recibo de procesamiento. Una segunda repetición lo reutiliza.

## Comandos del inbox de webhooks
type: command-table
span: 3
from: projects/signed-webhook-inbox/README.md

| Comando | Qué hace |
|---|---|
| `/tmp/webhook-inbox --mode serve --dir <dir> --listen 127.0.0.1:8141 --seconds 120` | Recibe entregas durante 120 segundos |
| `/tmp/webhook-inbox --mode sign --id delivery-1 --timestamp <unix> --body fixtures/event.json` | Imprime las tres cabeceras firmadas |
| `/tmp/webhook-inbox --mode inspect --dir <dir> --id delivery-1` | Muestra la entrega guardada |
| `/tmp/webhook-inbox --mode replay --dir <dir> --id delivery-1 --run review-1` | Procesa una vez con el ID de ejecución review-1 |

## Frameworks y su deber LLM
type: concepts
from: phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md

- **SOC 2 Type II**: los controles operan efectivamente durante 6-12 meses.
- **HIPAA**: sin PHI a servicios de IA externos sin un BAA firmado.
- **GDPR**: redacción de PII en tiempo real, derechos del titular, registros del Artículo 30.
- **PCI-DSS**: configuración más contratos para la IA que toca el pago.
- **EU AI Act**: clasificación por nivel de riesgo. El alto riesgo necesita evaluación de conformidad y registro.
- **Colorado AI Act**: evaluaciones de impacto y derecho a apelar. Vigente desde el 30 de junio de 2026.
- **ISO 42001**: gobernanza de IA. Va pareja con ISO 27001.

## Mapa de controles entre frameworks
type: command-table
from: phases/17-infrastructure-and-production/26-compliance-frameworks/code/main.py

| Comando | Qué hace |
|---|---|
| `access logging` | ISO 27001 A.5.15-5.18, GDPR Art. 32, HIPAA §164.312(a), SOC 2 CC6 |
| `encryption in transit` | ISO 27001 A.8.24, GDPR Art. 32, HIPAA §164.312(e) |
| `secrets management` | ISO 27001 A.8.19, PCI DSS Req. 8, SOC 2 CC6.1 |
| `audit log retention` | SOC 2 CC7, HIPAA §164.312(b), ISO 27001 A.8.15 |
| `PII redaction (inference-time)` | GDPR Art. 25, EU AI Act Art. 10, HIPAA §164.514 |
| `impact assessment` | Colorado AI Act SB24-205, EU AI Act Art. 27 |
| `BAA signed` | HIPAA §164.504(e) |

## Fechas y multas del EU AI Act
type: concepts
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md

- **1 ago 2024**: en vigor.
- **2 feb 2025**: aplican las prácticas prohibidas y la alfabetización en IA.
- **2 ago 2025**: aplican las obligaciones de GPAI y gobernanza.
- **2 ago 2026**: aplicabilidad completa, transparencia del Artículo 50, sanciones.
- **2 de agosto de 2027**: modelos de IA de uso general (GPAI) preexistentes y sistemas de alto riesgo integrados en productos.
- **Art. 99(4)**: hasta 15 M € o 3 % por obligaciones de alto riesgo.
- **Art. 99(3)**: hasta 35M € o 7% por prácticas prohibidas.

## Cuatro jurisdicciones
type: comparison
from: phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md

| Factor | UE | EE. UU. | Reino Unido | Corea |
|---|---|---|---|---|
| Postura | Estricta, por nivel de riesgo | Pro-innovación | Enfoque limitado a seguridad | Liderada por MSIT |
| Cuerpo | AI Office | CAISI bajo NIST | AI Security Institute | AISI bajo MSIT |
| Fecha clave | En vigor ago 2024 | Renombrada jun 2025 | Renombrada feb 2025 | Vigente ene 2026 |
| Deber central | Niveles de riesgo, registro | Apoyo a estándares | Seguridad fronteriza | Representante local |

## Solución de problemas
type: troubleshooting
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, projects/signed-webhook-inbox/solution/main.go, projects/signed-webhook-inbox/README.md

| Síntoma | Causa | Arreglo |
|---|---|---|
| Claves de un `.env` borrado siguen fugando | Las claves se quedan en el historial de git | Rota las claves. Escanea cada commit |
| Los datos salen por una consulta DNS | El pod del LLM puede llegar a cualquier host | Lista blanca de salida, resolver solo contra la lista |
| Un SSN llegó al proveedor | Sin enmascarar antes de reenviar | Limpia la PII antes de que el prompt salga |
| 401 `signature mismatch` | Cambiaron los bytes del cuerpo | Envía los bytes exactos del archivo |
| 401 `timestamp outside acceptance window` | Timestamp viejo o futuro | Firma con el timestamp Unix actual |
| 409 en un ID de entrega conocido | Mismo ID, cuerpo distinto | Usa un ID de entrega nuevo |
| `--dir, 16-byte key env and seconds 1..600 required` | Clave corta o sin directorio de bandeja | Pon un WEBHOOK_SECRET de 16 bytes y `--dir` |

## Preguntas
type: qa
from: phases/17-infrastructure-and-production/25-security-secrets-audit/docs/en.md, phases/17-infrastructure-and-production/26-compliance-frameworks/docs/en.md, phases/18-ethics-safety-alignment/24-regulatory-frameworks-eu-us-uk-korea/docs/en.md, projects/signed-webhook-inbox/README.md

- **¿Cómo tratas las credenciales CI/CD?** Como equivalentes a prod. Guárdalas en vault. Alcance estrecho. Rotación agresiva.
- **¿Type I o Type II?** Type II. El Type I es un arranque; el Type II es la compuerta.
- **¿Un 202 significa que la acción se ejecutó?** No. Bytes autenticados aceptados de forma duradera.
- **¿Qué reglas mandan entre jurisdicciones?** Las más estrictas, normalmente el EU AI Act en 2026.
- **¿Qué hace a un GPAI de riesgo sistémico?** Cómputo de entrenamiento sobre 1e25 FLOP.
