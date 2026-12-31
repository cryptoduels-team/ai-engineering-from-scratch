## Pista 1

Calcula primero los errores TD. `values[1:]` contiene el valor siguiente de cada paso, y `values[:-1]` contiene el valor del paso mismo.

## Pista 2

Multiplica el valor siguiente por `1 - dones` como floats. Un paso de done no tiene estado siguiente, así que su valor siguiente es 0.

## Pista 3

Las advantages necesitan un pase desde el último paso hasta el primer paso. Mantén un valor acumulado. En un paso de done, pon el valor acumulado en 0 antes de sumar el error TD de ese paso.

## Pista 4

En cada paso, el nuevo valor acumulado es el error TD más `gamma * lam` veces el valor acumulado viejo. Los returns son las advantages más `values[:T]`, no `values[1:]`.