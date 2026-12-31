# Lección 13 - Servidor MCP sin estado (TypeScript)

Mitad TypeScript del capstone. El lado de Python (`code/main.py`) entrega el
registro y la puerta de políticas; este proyecto es el transporte MCP: JSON-RPC
2.0 delimitado por saltos de línea sobre stdio, escrito a mano, con tres
herramientas de incidentes simuladas. Implementa MCP `2026-07-28` directamente,
sin `@modelcontextprotocol/sdk`, para que puedas inspeccionar cada byte en el
cable.

El protocolo no tiene estado aunque el almacén de incidentes simulados persiste
datos. Cada petición repite su versión de protocolo y las capacidades del cliente
en `params._meta`; ninguna conexión, proceso o petición anterior establece una
sesión. El servidor expone el obligatorio `server/discover`, se identifica en
cada resultado exitoso y publica listados de herramientas deterministas y
cacheables. `tools/call` valida los argumentos contra los mismos esquemas
acotados que devuelve `tools/list`; unos argumentos mal formados para una
herramienta conocida devuelven un resultado completo de herramienta con
`isError: true` y nunca llegan a su ejecutor.

La identidad en tiempo de ejecución es `com.example/internal-incidents`. Usa el
espacio de nombres de DNS inverso del publicador verificado `example.com`. Un
`server.json` publicado que coincida debe usar ese mismo nombre, aunque el
paquete npm local tenga su propio nombre de proyecto privado.

## Estructura

```text
src/
  index.ts      entry: fixture demo (default) or stdio loop (--serve)
  transport.ts  stdin readline + fixture replay
  protocol.ts   request validation / server/discover / tools/list / tools/call
  tools.ts      three incident tools + executors
  types.ts      JSON-RPC + tool shapes
tests/
  protocol.test.ts  stateless metadata, discovery, tools, errors, roundtrip
```

## Ejecución

```bash
npm install
npm run typecheck
npm test
npm start            # self-terminating fixture demo
npm run serve        # real stdio loop (waits on stdin)
```

La demo se termina sola. El servidor stdio real sigue vivo hasta que su flujo de
entrada se cierra; no hay petición de cierre MCP ni saludo de inicialización.
