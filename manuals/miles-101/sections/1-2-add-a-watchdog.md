# Agrega un watchdog antes de dejar una ejecución solo

> Cuando el motor de rollout muere, una ejecución de Miles no falla: un script pequeño tiene que detenerlo por ti.

Dejamos una ejecución solo durante una hora. Al volver, la GPU estaba ociosa y el log había crecido hasta 147 MB. El motor de rollout había muerto durante el arranque, y la ejecución le había estado enviando peticiones desde entonces.

Al terminar esta sección puedes reconocer una ejecución cuyo motor murió. También puedes iniciar un watchdog que detenga esa ejecución en unos minutos.

**Nuestro resultado:** una ejecución cuyo motor murió registró 200,533 errores HTTP 503 en 63 minutos y nunca falló. El watchdog detuvo en 183 s una prueba con el mismo error. Un replay de una ejecución correcta mostró que seis checks seguidos son muy pocos, así que el script espera diez.

## Cómo se ve un motor muerto

La ejecución de abajo usó una configuración que esta GPU no puede ejecutar. El motor de rollout se detuvo durante el arranque. El entrenador no se detuvo y le siguió enviando peticiones al motor durante 63 minutos:

```listing
title: un motor que murió, y un run que no se dio cuenta
source: capture/gpu/out-gb10/engine-died-503.log
lang: text
note: Las primeras tres líneas son la falla del motor. Las últimas dos son el primer y el último error del lado del entrenador, separados 63 minutos.
---
[2026-10-17 21:03:03] Enable deterministic inference because of legacy rl_on_policy_target.
AssertionError: FlashAttention v3 Backend requires SM>=80 and SM<=90. Please use `--attention-backend flashinfer`.
[2026-10-17 21:03:24] Received sigquit from a child process. It usually means the child failed.
[2026-10-17 21:03:30.637 rollout_executor] http_utils.py:241 - Error: Server error '503 Service Unavailable' for url 'http://172.17.0.3:20035/generate'
[2026-10-17 22:06:46.137 rollout_executor] http_utils.py:241 - Error: Server error '503 Service Unavailable' for url 'http://172.17.0.3:20035/generate'
```

```listing
title: cuántos errores escribió el run
source: capture/gpu/out-gb10/engine-died-count.txt
lang: text
note: Un grep sobre el log completo de ese run.
---
$ grep -c "503 Service Unavailable" true-on-policy-fa3.log
200533
```

La ejecución escribió 200,533 líneas de error y nunca reportó un fallo.

**Router:** el pequeño servicio que reenvía cada petición de rollout a un engine. [La sección 8.6](#s-which-router-to-use) lo explica.

**503 Service Unavailable:** el status HTTP que devuelve el router cuando ningún motor de rollout puede tomar la petición.

```figure
id: fig-1-2
kind: timeline
title: Un motor muerto no detiene el trabajo
claim: Sin watchdog, un motor muerto dejó el trabajo corriendo 63 minutos con la GPU ociosa.
caption: La pista de arriba es nuestro run fallido. La pista de abajo es la prueba del watchdog en un contenedor que escribe el mismo error.
```

## Por qué el watchdog espera diez checks

En nuestras 17 ejecuciones que terminaron de forma normal, el log no tenía ninguna línea `503 Service Unavailable`. Nuestra ejecución de 16 respuestas de [la sección 3.1](#s-train-math-on-gsm8k) registró 22,357. Vinieron en ráfagas de hasta unos 60 s, con hasta 2,209 en un minuto. El cliente reintentó cada petición y la ejecución terminó todos sus pasos.

En la ejecución fallida, los errores nunca se detuvieron. Cada minuto completo tuvo al menos 2,669, durante 63 minutos.

Un conteo solo no distingue estas dos ejecuciones. El tiempo sí. Cada 30 s, el watchdog cuenta los errores de los últimos 60 s. Solo detiene la ejecución cuando ese conteo supera 100 en un número fijo de checks seguidos.

```listing
title: la regla del watchdog reproducida sobre un run sano
source: capture/gpu/out-gb10/503-bursts.txt
lang: text
note: Los tiempos reales de error del run de 16 respuestas, para cada uno de los 30 horarios de inicio de los checks. La última columna es un motor muerto que nunca deja de escribir el error.
---
$ python3 watchdog_replay.py out-gb10/e2-n16-503-per-second.txt
healthy run: 22357 errors from 2026-10-22 07:16:29, checks every 30 s over the last 60 s, limit 100
checks  healthy offsets stopped  most checks in a row  dead engine stopped after
     6  17 of 30                    6                     153 to 182 s
     8   0 of 30                    6                     213 to 242 s
    10   0 of 30                    6                     273 to 302 s
```

**Medimos** la regla con los tiempos reales de error de esa ejecución correcta. Con 6 checks detuvo la ejecución en 17 de los 30 casos, porque dos ráfagas cayeron separadas 45 s. Ningún caso llegó a más de 6 checks seguidos. Con 10 checks, ningún caso detuvo la ejecución correcta, y a un motor muerto lo detienen en unos cinco minutos.

## Inicia el watchdog

El script lee los últimos 60 segundos del log del contenedor cada 30 segundos. Detiene el contenedor cuando el conteo pasa el límite en un número fijo de checks seguidos.

Si Docker mismo falla, el script lo dice. Sale con 2 cuando no puede listar los contenedores. Una lectura de log fallida no cuenta como check. El script también sale con 2 ante un límite o un número de checks inválido. Un valor que no sea entero, o 0 checks.

El tercer valor es el número de checks seguidos. Su defecto es 10, que una ejecución correcta no llegó a alcanzar en nuestro replay:

```bash
#!/bin/sh
name=${1:-miles-plain}
limit=${2:-100}
checks=${3:-10}
for value in "$limit" "$checks"; do
  case $value in
    ''|*[!0-9]*|??????????*) echo "limit and checks must be whole numbers below one billion"; exit 2;;
  esac
done
if [ "$checks" -lt 1 ]; then
  echo "checks must be 1 or more"
  exit 2
fi
strikes=0
while :; do
  if ! running=$(docker ps -q --filter "name=^${name}$"); then
    echo "$(date -u +%FT%TZ) $name: docker ps failed, the watchdog cannot see the run and stops"
    exit 2
  fi
  [ -n "$running" ] || break
  if logs=$(docker logs --since 60s "$name" 2>&1); then
    errors=$(printf '%s\n' "$logs" | grep -c "503 Service Unavailable")
    if [ "$errors" -gt "$limit" ]; then
      strikes=$((strikes + 1))
    else
      strikes=0
    fi
  else
    echo "$(date -u +%FT%TZ) $name: docker logs failed, this check does not count"
  fi
  if [ "$strikes" -ge "$checks" ]; then
    echo "$(date -u +%FT%TZ) $name: more than $limit errors from the rollout engine in each of $checks checks, last $errors in 60 s, stopping the run"
    docker stop "$name"
    exit 1
  fi
  sleep 30
done
echo "$(date -u +%FT%TZ) $name: the run ended"
```

Guárdalo como `~/miles-lab/watchdog.sh` o descarga el mismo script:

```bash
curl -fsSL -o ~/miles-lab/watchdog.sh https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/manuals/miles-101/capture/gpu/watchdog.sh
```

Inícalo en una segunda terminal justo después de que arranque la ejecución, con el nombre del contenedor de [la sección 1.1](#s-run-grpo-on-one-gpu):

```bash
sh ~/miles-lab/watchdog.sh miles-plain 100 10
```

## Prueba el watchdog primero

Pruébalo con dos contenedores que imprimen el error a propósito. No necesitan GPU. El primero imprime diez líneas de error por segundo y nunca se detiene, como un motor muerto:

```listing
title: el watchdog detiene un contenedor que nunca deja de imprimir el error
source: capture/gpu/out-gb10/watchdog-test.txt
lang: text
note: El contenedor imprime diez líneas de error por segundo.
---
$ sh capture/gpu/watchdog.sh wd-dead 100
2026-10-22T15:41:09Z wd-dead: more than 100 errors from the rollout engine in each of 6 checks, last 578 in 60 s, stopping the run
wd-dead
$ echo $?
1
```

El watchdog detuvo el contenedor 183 s después de iniciarlo y salió con 1. Ejecutamos esta prueba antes de subir el defecto a 10, así que usó 6 checks. Con 10 checks, la misma regla necesita cuatro checks más y se detiene unos dos minutos después. Un script que lanza runs uno tras otro puede leer ese código de salida y saltar a la siguiente ejecución. Un código de salida 2 significa que el watchdog perdió Docker y la ejecución se queda sin guard.

El segundo contenedor imprime el error durante 60 s y luego se queda callado dos minutos. Lo hace tres veces, como las ráfagas de un motor ocupado. El watchdog lo dejó correr hasta el final, a los 541 s, y salió con 0. Sus silencios de dos minutos son más largos que los gaps reales de 45 s. Prueba también con el replay de arriba.

## Vigila el calor de la GPU {#s-add-a-watchdog-guard-the-gpu-heat}

Nuestro GB10 llegó a 84 C una y otra vez bajo horas de carga. El guard de calor que describe [cómo lo probamos](#s-front-how-we-tested-it) pausó nuestras ejecuciones 1,005 veces en cinco días. Ejecútalo en un GB10, o en cualquier GPU que se caliente cuando dejas una ejecución solo durante horas. Una ejecución corta de unos pocos pasos no lo necesita.

Descarga el script que ejecutamos e inícalo en una tercera terminal, en el host, no en el contenedor. La parte `rm` borra un archivo de parada que una sesión anterior puede haber dejado. El script sale de inmediato si ese archivo existe. Bórralo solo cuando ninguna de tus colas use ese archivo para detener el guard. Los comandos se detienen en el primer fallo, así que una descarga fallida no lanza una copia vieja:

```bash
curl -fsSL -o ~/miles-lab/heat-guard.sh https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/manuals/miles-101/capture/gpu/heat-guard.sh \
  && rm -f ~/miles-lab/queue2.done \
  && sh ~/miles-lab/heat-guard.sh
```

Cada 5 s, el script lee la temperatura de la GPU con `nvidia-smi`. Pausa el primer contenedor en ejecución de la imagen `radixark/miles:latest` a 84 C. Lo reanuda a 74 C o menos, después de al menos 45 s o como máximo 120 s. Cada pausa y reanudación queda registrada en `~/miles-lab/runs/thermostat.log`.

Detén el script con Ctrl+C. Reanuda el contenedor que pausó antes de salir, así ninguna ejecución queda pausado. En nuestra prueba, un Ctrl+C durante una pausa reanudó la ejecución en menos de 5 s. También se detiene cuando existe el archivo `~/miles-lab/queue2.done`, que es como nuestra cola de ejecuciones lo detuvo.

Lee el log de pausas al comparar tiempos. Un paso que se solapó con una pausa tomó más tiempo por una razón ajena al trabajo. [La sección 5.3](#s-repeat-a-run) muestra cómo cronometrar solo pasos limpios.

El watchdog solo detiene la ejecución. Para averiguar por qué murió el motor, lee las líneas del motor por encima del primer error. [La sección 7.1](#s-troubleshoot-by-symptom) lista las causas que encontramos.

```takeaways
- Inicia el watchdog en una segunda terminal para cada run que dejes solo.
- Ejecuta el watchdog con 10 checks, porque las ráfagas sanas pueden caer separadas 45 s.
- Prueba el watchdog con un contenedor falso antes de confiar en él.
- Ejecuta el guard de calor en una GPU que se caliente, y conserva su log de pausas.
- Lee las líneas del motor por encima del primer error 503 para encontrar la causa.
```

Sources: capture/gpu/watchdog.sh; capture/gpu/heat-guard.sh; capture/gpu/out-gb10/thermostat.log; capture/gpu/watchdog_replay.py; capture/gpu/out-gb10/503-bursts.txt; capture/gpu/out-gb10/e2-n16-503-per-second.txt; capture/gpu/out-gb10/engine-died-503.log; capture/gpu/out-gb10/engine-died-count.txt; capture/gpu/out-gb10/watchdog-test.txt; capture/gpu/summary/miles-gb10-lab.json (excluded runs); Miles rollout client at main 08752a12.