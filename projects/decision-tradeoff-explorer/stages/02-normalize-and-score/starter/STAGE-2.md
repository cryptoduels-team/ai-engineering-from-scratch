`normalize(c:Criterion,v:number):number`; `score(data,weights={}):Row[]` ordenadas por puntuación descendente y luego por ID. Cada fila tiene `{id,label,score,missing,violations,normalized}`. Las sustituciones de pesos son magnitudes crudas no negativas; los pesos inválidos o todos iguales a cero lanzan un error.

Normaliza las unidades sin ocultar los valores ausentes ni las restricciones estrictas.
