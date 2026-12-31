# share push y share pull

> `share push` almacena un agent file como un artifact OCI con anotaciones de docker-agent, y `share pull` o `run` con la misma referencia lo lee de vuelta desde cualquier registry.

Un compañero de equipo pide el agente que usaste ayer. Un archivo YAML en un mensaje de chat no tiene versión ni dirección de donde traerlo. Una referencia de registry tiene ambas, pero no prueba quién publicó el archivo. Docker Agent empuja agent files a registries OCI del modo en que Docker empuja imágenes.

Al terminar esta sección puedes empujar un agent file, leer su manifest, traerlo de vuelta y ejecutarlo por referencia.

## Push a un registry

**share push:** empuja un archivo de configuración de agente a un registry OCI {{help-agent docker-agent share push}}. La captura empujó `files.yaml`, un agente con los toolsets `filesystem` y `shell`, a un contenedor `registry:2` en `localhost:15000`:

```listing
title: un push a un registry local
source: capture/out/24-share-push.txt
lang: text
---
$ docker-agent share push fixtures/agents/files.yaml localhost:15000/m101/agent:v1
Pushing agent $CAPTURE/fixtures/agents/files.yaml to localhost:15000/m101/agent:v1
Successfully pushed artifact to localhost:15000/m101/agent:v1
[exit 0]
```

El registry habla HTTP simple, y el push no necesitó ninguna configuración de insecure-registry ([la captura](manuals/docker-sandboxes-101/capture/README.md)). Su catálogo listó entonces `m101/agent` con el tag `v1`, servido como `application/vnd.oci.image.manifest.v1+json` ([la captura](manuals/docker-sandboxes-101/capture/out/24-registry.txt)).

## El manifest

```listing
title: el manifest de m101/agent:v1
source: capture/out/24-manifest.json
lang: json
---
{
  "annotations": {
    "io.docker.agent.version": "v1.149.0",
    "io.docker.cagent.version": "v1.149.0",
    "org.opencontainers.image.created": "<ts>",
    "org.opencontainers.image.description": "OCI artifact containing files.yaml"
  },
  "artifactType": "application/vnd.docker.agent.config.v1+json",
  "config": {
    "mediaType": "application/vnd.docker.container.image.v1+json",
    "size": "<n>",
    "digest": "sha256:<digest>"
  },
  "layers": [
    {
      "mediaType": "application/vnd.docker.image.rootfs.diff.tar.gzip",
      "size": "<n>",
      "digest": "sha256:<digest>"
    }
  ],
  "mediaType": "application/vnd.oci.image.manifest.v1+json",
  "schemaVersion": 2
}
```

**artifactType:** el campo de un manifest OCI que nombra qué es el artifact. Aquí marca una config de Docker Agent, mientras que la config y la única capa conservan media types de imagen Docker. `io.docker.agent.version` registra el release que empujó el archivo. `io.docker.cagent.version` lo repite, porque v1.23.3 renombró la anotación y conservó la antigua por compatibilidad hacia atrás {{rel-agent v1.23.3}}.

Un archivo que el agente lee a través de `instruction_file` viaja dentro del artifact. En el push, el contenido del archivo entra al artifact, así que el agente publicado no necesita nada más {{docs-agent Agent Configuration}}. [La figura](#fig-6-4) muestra el push, el manifest y las dos vías de vuelta.

```figure
id: fig-6-4
kind: structure
title: el agent file como un artifact OCI
claim: Un share push guarda files.yaml como un manifest OCI con cuatro anotaciones, y share pull y run lo leen de vuelta por la misma referencia.
caption: Lee la fila superior de izquierda a derecha, y luego los campos del manifest de arriba hacia abajo. Violet marca el agent file y las anotaciones que escribe docker-agent, y gris marca el registry y los campos del manifest. La caja discontinua es la prueba --key, que esta captura no registró. De capture/out/24-share-push.txt, 24-registry.txt, 24-manifest.json, 24-share-pull.txt y 24-run-ref.txt.
```

## --key y --encrypt

La captura empujó sin `--key`, así que su manifest no lleva prueba alguna. La flag llegó en v1.132.0 {{rel-agent v1.132.0}}, y toma una clave inline o como un path `file://` {{help-agent docker-agent share push}}. Con `--key`, la prueba entra a las anotaciones del manifest, y el YAML mismo siempre se empuja en texto claro {{help-agent docker-agent share push}}. Una clave PEM u OpenSSH (Ed25519, ECDSA o RSA) registra una firma. Cualquier otro valor es un secreto simétrico de al menos 16 bytes y registra un MAC {{help-agent docker-agent share push}}.

`--encrypt` también incrusta una copia cifrada de todo el YAML, y las claves Ed25519 no pueden cifrar {{help-agent docker-agent share push}}. Desde v1.138.1 la firma cubre un statement in-toto en un envelope DSSE en lugar de los bytes crudos del YAML {{rel-agent v1.138.1}}. Ni el help ni esta captura nombran las anotaciones de prueba, así que este manual no las imprime.

Del otro lado, `share pull --key` comprueba la firma o el MAC, o descifra la copia y la compara. El pull falla cuando el artifact no tiene protección o cuando la comprobación no pasa {{help-agent docker-agent share pull}}. Ambos comandos leen `DOCKER_AGENT_ENCRYPT_KEY` en lugar de la flag.

## Pull y run por referencia

```listing
title: pull al directorio actual
source: capture/out/24-share-pull.txt
lang: text
---
$ docker-agent share pull localhost:15000/m101/agent:v1 --force  (in work/)
Pulling agent localhost:15000/m101/agent:v1
Agent saved to localhost:15000_m101_agent:v1.yaml
[exit 0]
```

`share pull` nombra el archivo según la referencia, con `/` reemplazado por `_`, y `--force` sobrescribe una copia anterior. El YAML traído es byte a byte el `files.yaml` empujado ([la captura](manuals/docker-sandboxes-101/capture/out/24-share-pull-agent.yaml)). `run` toma la referencia en lugar de un path, y la ejecución reproducida respondió desde la copia del registry:

```listing
title: run directo desde la referencia
source: capture/out/24-run-ref.txt
lang: text
note: La línea de comando se corta después de la referencia.
---
$ docker-agent run --exec --last --working-dir fixtures/repo --fake work/cassettes/18-files localhost:15000/m101/agent:v1 …
README.md has 1 line.
[exit 0]
```

Una referencia también funciona como entrada de `sub_agents`. Cada `docker agent run` comprueba una referencia de tag contra el registry {{docs-agent Agent Distribution}}, así que fija cada una a un digest, `myorg/agent@sha256:…`, para arrancar desde caché. `serve api --pull-interval N` vuelve a traer una referencia cada N minutos {{help-agent docker-agent serve api}}. Para trabajo local, `run` también toma una URL `http://localhost` simple a un agent file, sin registry alguno {{docs-agent Agent Distribution}}.

Un repositorio privado necesita `docker login` primero. Docker Agent reenvía un token de Docker por sí solo solo para URLs HTTPS bajo `docker.com`, y `docker.io` no lo es {{docs-agent Agent Distribution}}. Así que un repositorio privado de Hub necesita `docker login docker.io`. Material más antiguo apunta al namespace `agentcatalog` en Docker Hub, y v1.116.0 eliminó las referencias a ese namespace, porque ya no se mantiene {{rel-agent v1.116.0}}.

```takeaways
- Empuja con `--key` siempre que otra persona vaya a ejecutar el agente.
- Trae con la `--key` que coincida, para que un artifact sin protección falle.
- Fija los subagentes del registry a un digest para arranques repetibles.
- Lee `io.docker.agent.version` para saber qué release empujó un artifact.
```

Sources: help-agent docker-agent share push, share pull, serve api (research/sources/help-docker-agent.md); docs-agent Agent Configuration, Agent Distribution (research/sources/docs-docker-agent.md); rel-agent v1.23.3, v1.116.0, v1.132.0, v1.138.1 (research/sources/docker-agent-CHANGELOG.md); research/plan.md, Part 6; capture/README.md; capture/fixtures/agents/files.yaml; capture/out/24-share-push.txt, 24-registry.txt, 24-manifest.json, 24-share-pull.txt, 24-share-pull-agent.yaml, 24-run-ref.txt