# Z-bursts

Ráfagas de 150, 200 y 300 reanudaciones a la vez en un nodo, con el pool ampliado a 300 workers, el tiempo de restauración dentro de cada worker, la CPU de cada componente durante una ráfaga, y de 1 a 4 réplicas de `ate-api-server` y de `atenet-router`. El README de captura describe cada archivo.

No válidos, y no usados por los resúmenes:

- `00-setup/20-growth-first-pass-invalid.tsv`: la primera pasada contó workers con un filtro que cuenta actores alojados, así que leyó 0. El crecimiento se ejecutó de nuevo, en `20-growth.tsv`.
- Los campos `wall` y `rate` de `c150-p1-h2-r1`, `c200-p1-h2-r2` y `c150-p4-h2-p4` en `10-run/20-concurrency.tsv`: cada ráfaga retuvo una o dos peticiones sin respuesta, así que su tiempo de pared es el límite de 90 s de curl. El resumen usa las peticiones respondidas hasta la respuesta más lenta.
- Las dos filas `404` en `10-run/bursts/c150-p1-h2-router4-r*.tsv`: son peticiones a `t-023`, que borramos antes de esa prueba porque creímos por error que seguía en `ACTOR_STATE_RESUMING`. Las listas de actores lo muestran en `ACTOR_STATE_RUNNING` 4 minutos antes y en `ACTOR_STATE_SUSPENDED` en su registro anterior al borrado.
- Las sumas por nombre de los hilos `kworker*` en `10-run/cpu/`: un hilo del kernel puede cambiar de nombre entre dos muestras. Un proceso de vida corta, como un backend de Postgres, puede dar un valor negativo durante un segundo.
- `NODE_IOWAIT` en `10-run/cpu/` existe solo para las ráfagas posteriores a 06:50:14 UTC.
