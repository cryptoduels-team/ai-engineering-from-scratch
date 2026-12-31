window.AIFSProjectFigures.register("pj-csv-sql-question-workbench-1", {
  "title": "Importa una tabla sin disimular errores con suposiciones",
  "steps": [
    {
      "label": "Observa la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcula el estado",
      "detail": "load_csv(text, max_rows=10000)"
    },
    {
      "label": "Comprueba el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'cells',label:'Valores de la columna CSV (separados por comas)',type:'text',value:'12,7,5'}],calculate(v){const values=v.cells.split(',').map(s=>s.trim()).filter(Boolean);const safe=s=>/^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(s)&&!(/^[+-]?0[0-9]+$/.test(s))&&Number.isFinite(Number(s))&&Math.abs(Number(s))<=Number.MAX_SAFE_INTEGER&&!(Number(s)===0&&/[1-9]/.test(s.split(/[eE]/)[0]));const numeric=values.length>0&&values.every(safe);return {summary:numeric?'Todas las celdas no vacías cumplen el contrato numérico conservador: columna REAL.':'Conserva TEXT cuando cualquier celda sea no numérica, tenga cero de relleno, sea demasiado grande o desborde por debajo.',metrics:[{label:'Celdas no vacías',value:values.length},{label:'Tipo inferido',value:numeric?'REAL':'TEXT'}],columns:['Celda','¿Conversión numérica segura?'],rows:values.map(s=>[s,safe(s)?'sí':'conservar texto'])};}}
});

window.AIFSProjectFigures.register("pj-csv-sql-question-workbench-2", {
  "title": "Traduce una pregunta pequeña en un plan inspeccionable",
  "steps": [
    {
      "label": "Observa la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcula el estado",
      "detail": "plan_question(question, data)"
    },
    {
      "label": "Comprueba el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'operation',label:'Agregado',type:'select',value:'sum',options:[{value:'sum',label:'Suma'},{value:'count',label:'Recuento'}]},{key:'field',label:'Columna',type:'select',value:'units',options:[{value:'units',label:'units: REAL'},{value:'region',label:'region: TEXT'}]}],calculate(v){const valid=v.operation==='count'||v.field==='units';return {summary:valid?'Propuesta lista para comprobaciones de ejecución independientes.':'Rechazo: SUM necesita una columna numérica.',metrics:[{label:'Decisión',value:valid?'propose':'reject'}],columns:['Paso','Valor'],rows:[['Resolver',v.field],['Comprobar tipo',valid?'compatible':'incompatible'],['SQL',valid?'SELECT region, '+v.operation.toUpperCase()+'('+v.field+') FROM data GROUP BY region':'no se produjo ninguna consulta']]};}}
});

window.AIFSProjectFigures.register("pj-csv-sql-question-workbench-3", {
  "title": "Ejecuta una propuesta dentro de un límite de solo lectura",
  "steps": [
    {
      "label": "Observa la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcula el estado",
      "detail": "run_query(data, sql, max_rows=100, max_steps=100000)"
    },
    {
      "label": "Comprueba el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'rows',label:'Filas coincidentes',type:'range',value:60,min:0,max:200,step:1},{key:'limit',label:'Presupuesto de filas devueltas',type:'range',value:40,min:1,max:100,step:1},{key:'write',label:'La propuesta solicita una escritura',type:'checkbox',value:false}],calculate(v){const returned=v.write?0:Math.min(v.rows,v.limit);return {summary:v.write?'El autorizador deniega la sentencia antes de cualquier efecto.':v.rows>v.limit?'El resultado se marca explícitamente como truncado.':'El resultado completo cabe en el presupuesto de filas.',metrics:[{label:'Devueltas',value:returned},{label:'Ocultas por el límite',value:v.write?'consulta rechazada':Math.max(0,v.rows-v.limit)}],bars:[{label:'Filas coincidentes',value:v.rows},{label:'Filas devueltas',value:returned}]};}}
});

window.AIFSProjectFigures.register("pj-csv-sql-question-workbench-4", {
  "title": "Publica una respuesta que otro desarrollador pueda reproducir",
  "steps": [
    {
      "label": "Observa la entrada",
      "detail": "Inspecciona los valores suministrados y nombra el contrato."
    },
    {
      "label": "Calcula el estado",
      "detail": "render_report(report)"
    },
    {
      "label": "Comprueba el resultado",
      "detail": "Cambia una entrada abajo, predice el resultado y explica la diferencia calculada."
    }
  ],
  "caption": "Un mecanismo trabajado original. Las entradas actualizan el cálculo de inmediato; las pruebas del proyecto verifican la implementación real."
,
"lab":{controls:[{key:'west',label:'Último registro de West: units',type:'range',value:4,min:0,max:30,step:1}],calculate(v){const west=12+5+v.west;return {summary:'Cambiar un registro de origen cambia el agregado de West y el total general.',metrics:[{label:'Total general',value:10+9+west}],bars:[{label:'East',value:10},{label:'South',value:9},{label:'West',value:west}],columns:['Evidencia','Valor'],rows:[['Registros de West','12 + 5 + '+v.west],['Agregado ejecutado',west]]};}}
});