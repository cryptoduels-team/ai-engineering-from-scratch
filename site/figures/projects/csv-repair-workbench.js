(function () {
  "use strict";
  window.AIFSProjectFigures.register("pj-csv-repair-workbench-1", {"title": "Perfilado de columnas y conservación de celdas originales", "caption": "Conserva las celdas exactas del origen mientras cuentas valores faltantes y distintos.", "steps": [{"label": "Perfilado de columnas y conservación de celdas originales", "detail": "Conserva las celdas exactas del origen mientras cuentas valores faltantes y distintos."}, {"label": "Propón reglas explícitas de normalización", "detail": "Construye una receta explícita y ordenada a partir de la política suministrada."}, {"label": "Previsualiza cambios y revisa valores ambiguos", "detail": "Muestra cada celda cambiada y pone en cuarentena las fechas inciertas."}, {"label": "Exporta una receta de reparación reutilizable y una tabla limpia", "detail": "Reejecuta la receta y valida las decisiones humanas sobre celdas."}], lab: {controls: [{"key": "cell", "label": "Celda de lugar original", "type": "text", "value": " N. Garden "}, {"key": "alias", "label": "Alias explícito", "type": "text", "value": "N. Garden"}, {"key": "canonical", "label": "Ortografía canónica", "type": "text", "value": "North Garden"}, {"key": "date", "label": "Celda de fecha original", "type": "text", "value": "03/04/2026"}, {"key": "approved", "label": "Aprobar fecha revisada", "type": "checkbox", "value": false}, {"key": "reviewed", "label": "Fecha ISO revisada", "type": "text", "value": "2026-04-03"}], calculate(values, stepIndex) { const stage = 1;

const trimmed=values.cell.trim(), normalized=trimmed===values.alias?values.canonical:trimmed;
const rawDate=values.date.trim(); let dateValue=rawDate, reason='';
function validDate(year,month,day){const d=new Date(Date.UTC(year,month-1,day));return d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day;}
function iso(year,month,day){return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');}
if(rawDate){
  const slash=rawDate.match(/^(\d+)\/(\d+)\/(\d{4})$/), exact=rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(slash){const a=Number(slash[1]),b=Number(slash[2]),year=Number(slash[3]);if(a<=12&&b<=12&&a!==b)reason='fecha ambigua';else{const day=a>12?a:b,month=a>12?b:a;if(validDate(year,month,day))dateValue=iso(year,month,day);else reason='fecha inválida';}}
  else if(!exact||!validDate(Number(exact[1]),Number(exact[2]),Number(exact[3])))reason='fecha inválida';
}
const reviewed=values.reviewed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
const accepted=stage===4&&reason&&values.approved&&reviewed&&validDate(Number(reviewed[1]),Number(reviewed[2]),Number(reviewed[3]));
if(accepted){dateValue=values.reviewed;reason='';}
const rows=stage===1?[['place',JSON.stringify(values.cell),'conservado exactamente'],['date',JSON.stringify(values.date),'conservado exactamente']]:stage===2?[['trim',JSON.stringify(values.cell),JSON.stringify(trimmed)],['alias',JSON.stringify(trimmed),JSON.stringify(normalized)],['date policy',rawDate,reason||dateValue]]:[['place',JSON.stringify(values.cell),JSON.stringify(normalized)],['date',values.date,reason?'sin cambio: '+reason:dateValue]];
return {summary:stage===1?'Las cadenas de celda originales siguen disponibles.':reason?'La fecha queda pendiente: '+reason+'.':'Cada cambio mostrado sigue la receta explícita o la fecha revisada.',columns:['Celda / operación','Antes','Después / estado'],rows,metrics:[{label:'Celdas cambiadas',value:stage===1?0:Number(values.cell!==normalized)+Number(values.date!==dateValue)},{label:'Fechas pendientes',value:stage<3?0:Number(Boolean(reason))},{label:'Filas originales conservadas',value:1}]};

}}});
  window.AIFSProjectFigures.register("pj-csv-repair-workbench-2", {"title": "Propón reglas explícitas de normalización", "caption": "Construye una receta explícita y ordenada a partir de la política suministrada.", "steps": [{"label": "Perfilado de columnas y conservación de celdas originales", "detail": "Conserva las celdas exactas del origen mientras cuentas valores faltantes y distintos."}, {"label": "Propón reglas explícitas de normalización", "detail": "Construye una receta explícita y ordenada a partir de la política suministrada."}, {"label": "Previsualiza cambios y revisa valores ambiguos", "detail": "Muestra cada celda cambiada y pone en cuarentena las fechas inciertas."}, {"label": "Exporta una receta de reparación reutilizable y una tabla limpia", "detail": "Reejecuta la receta y valida las decisiones humanas sobre celdas."}], lab: {controls: [{"key": "cell", "label": "Celda de lugar original", "type": "text", "value": " N. Garden "}, {"key": "alias", "label": "Alias explícito", "type": "text", "value": "N. Garden"}, {"key": "canonical", "label": "Ortografía canónica", "type": "text", "value": "North Garden"}, {"key": "date", "label": "Celda de fecha original", "type": "text", "value": "03/04/2026"}, {"key": "approved", "label": "Aprobar fecha revisada", "type": "checkbox", "value": false}, {"key": "reviewed", "label": "Fecha ISO revisada", "type": "text", "value": "2026-04-03"}], calculate(values, stepIndex) { const stage = 2;

const trimmed=values.cell.trim(), normalized=trimmed===values.alias?values.canonical:trimmed;
const rawDate=values.date.trim(); let dateValue=rawDate, reason='';
function validDate(year,month,day){const d=new Date(Date.UTC(year,month-1,day));return d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day;}
function iso(year,month,day){return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');}
if(rawDate){
  const slash=rawDate.match(/^(\d+)\/(\d+)\/(\d{4})$/), exact=rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(slash){const a=Number(slash[1]),b=Number(slash[2]),year=Number(slash[3]);if(a<=12&&b<=12&&a!==b)reason='fecha ambigua';else{const day=a>12?a:b,month=a>12?b:a;if(validDate(year,month,day))dateValue=iso(year,month,day);else reason='fecha inválida';}}
  else if(!exact||!validDate(Number(exact[1]),Number(exact[2]),Number(exact[3])))reason='fecha inválida';
}
const reviewed=values.reviewed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
const accepted=stage===4&&reason&&values.approved&&reviewed&&validDate(Number(reviewed[1]),Number(reviewed[2]),Number(reviewed[3]));
if(accepted){dateValue=values.reviewed;reason='';}
const rows=stage===1?[['place',JSON.stringify(values.cell),'conservado exactamente'],['date',JSON.stringify(values.date),'conservado exactamente']]:stage===2?[['trim',JSON.stringify(values.cell),JSON.stringify(trimmed)],['alias',JSON.stringify(trimmed),JSON.stringify(normalized)],['date policy',rawDate,reason||dateValue]]:[['place',JSON.stringify(values.cell),JSON.stringify(normalized)],['date',values.date,reason?'sin cambio: '+reason:dateValue]];
return {summary:stage===1?'Las cadenas de celda originales siguen disponibles.':reason?'La fecha queda pendiente: '+reason+'.':'Cada cambio mostrado sigue la receta explícita o la fecha revisada.',columns:['Celda / operación','Antes','Después / estado'],rows,metrics:[{label:'Celdas cambiadas',value:stage===1?0:Number(values.cell!==normalized)+Number(values.date!==dateValue)},{label:'Fechas pendientes',value:stage<3?0:Number(Boolean(reason))},{label:'Filas originales conservadas',value:1}]};

}}});
  window.AIFSProjectFigures.register("pj-csv-repair-workbench-3", {"title": "Previsualiza cambios y revisa valores ambiguos", "caption": "Muestra cada celda cambiada y pone en cuarentena las fechas inciertas.", "steps": [{"label": "Perfilado de columnas y conservación de celdas originales", "detail": "Conserva las celdas exactas del origen mientras cuentas valores faltantes y distintos."}, {"label": "Propón reglas explícitas de normalización", "detail": "Construye una receta explícita y ordenada a partir de la política suministrada."}, {"label": "Previsualiza cambios y revisa valores ambiguos", "detail": "Muestra cada celda cambiada y pone en cuarentena las fechas inciertas."}, {"label": "Exporta una receta de reparación reutilizable y una tabla limpia", "detail": "Reejecuta la receta y valida las decisiones humanas sobre celdas."}], lab: {controls: [{"key": "cell", "label": "Celda de lugar original", "type": "text", "value": " N. Garden "}, {"key": "alias", "label": "Alias explícito", "type": "text", "value": "N. Garden"}, {"key": "canonical", "label": "Ortografía canónica", "type": "text", "value": "North Garden"}, {"key": "date", "label": "Celda de fecha original", "type": "text", "value": "03/04/2026"}, {"key": "approved", "label": "Aprobar fecha revisada", "type": "checkbox", "value": false}, {"key": "reviewed", "label": "Fecha ISO revisada", "type": "text", "value": "2026-04-03"}], calculate(values, stepIndex) { const stage = 3;

const trimmed=values.cell.trim(), normalized=trimmed===values.alias?values.canonical:trimmed;
const rawDate=values.date.trim(); let dateValue=rawDate, reason='';
function validDate(year,month,day){const d=new Date(Date.UTC(year,month-1,day));return d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day;}
function iso(year,month,day){return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');}
if(rawDate){
  const slash=rawDate.match(/^(\d+)\/(\d+)\/(\d{4})$/), exact=rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(slash){const a=Number(slash[1]),b=Number(slash[2]),year=Number(slash[3]);if(a<=12&&b<=12&&a!==b)reason='fecha ambigua';else{const day=a>12?a:b,month=a>12?b:a;if(validDate(year,month,day))dateValue=iso(year,month,day);else reason='fecha inválida';}}
  else if(!exact||!validDate(Number(exact[1]),Number(exact[2]),Number(exact[3])))reason='fecha inválida';
}
const reviewed=values.reviewed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
const accepted=stage===4&&reason&&values.approved&&reviewed&&validDate(Number(reviewed[1]),Number(reviewed[2]),Number(reviewed[3]));
if(accepted){dateValue=values.reviewed;reason='';}
const rows=stage===1?[['place',JSON.stringify(values.cell),'conservado exactamente'],['date',JSON.stringify(values.date),'conservado exactamente']]:stage===2?[['trim',JSON.stringify(values.cell),JSON.stringify(trimmed)],['alias',JSON.stringify(trimmed),JSON.stringify(normalized)],['date policy',rawDate,reason||dateValue]]:[['place',JSON.stringify(values.cell),JSON.stringify(normalized)],['date',values.date,reason?'sin cambio: '+reason:dateValue]];
return {summary:stage===1?'Las cadenas de celda originales siguen disponibles.':reason?'La fecha queda pendiente: '+reason+'.':'Cada cambio mostrado sigue la receta explícita o la fecha revisada.',columns:['Celda / operación','Antes','Después / estado'],rows,metrics:[{label:'Celdas cambiadas',value:stage===1?0:Number(values.cell!==normalized)+Number(values.date!==dateValue)},{label:'Fechas pendientes',value:stage<3?0:Number(Boolean(reason))},{label:'Filas originales conservadas',value:1}]};

}}});
  window.AIFSProjectFigures.register("pj-csv-repair-workbench-4", {"title": "Exporta una receta de reparación reutilizable y una tabla limpia", "caption": "Reejecuta la receta y valida las decisiones humanas sobre celdas.", "steps": [{"label": "Perfilado de columnas y conservación de celdas originales", "detail": "Conserva las celdas exactas del origen mientras cuentas valores faltantes y distintos."}, {"label": "Propón reglas explícitas de normalización", "detail": "Construye una receta explícita y ordenada a partir de la política suministrada."}, {"label": "Previsualiza cambios y revisa valores ambiguos", "detail": "Muestra cada celda cambiada y pone en cuarentena las fechas inciertas."}, {"label": "Exporta una receta de reparación reutilizable y una tabla limpia", "detail": "Reejecuta la receta y valida las decisiones humanas sobre celdas."}], lab: {controls: [{"key": "cell", "label": "Celda de lugar original", "type": "text", "value": " N. Garden "}, {"key": "alias", "label": "Alias explícito", "type": "text", "value": "N. Garden"}, {"key": "canonical", "label": "Ortografía canónica", "type": "text", "value": "North Garden"}, {"key": "date", "label": "Celda de fecha original", "type": "text", "value": "03/04/2026"}, {"key": "approved", "label": "Aprobar fecha revisada", "type": "checkbox", "value": false}, {"key": "reviewed", "label": "Fecha ISO revisada", "type": "text", "value": "2026-04-03"}], calculate(values, stepIndex) { const stage = 4;

const trimmed=values.cell.trim(), normalized=trimmed===values.alias?values.canonical:trimmed;
const rawDate=values.date.trim(); let dateValue=rawDate, reason='';
function validDate(year,month,day){const d=new Date(Date.UTC(year,month-1,day));return d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day;}
function iso(year,month,day){return String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');}
if(rawDate){
  const slash=rawDate.match(/^(\d+)\/(\d+)\/(\d{4})$/), exact=rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(slash){const a=Number(slash[1]),b=Number(slash[2]),year=Number(slash[3]);if(a<=12&&b<=12&&a!==b)reason='fecha ambigua';else{const day=a>12?a:b,month=a>12?b:a;if(validDate(year,month,day))dateValue=iso(year,month,day);else reason='fecha inválida';}}
  else if(!exact||!validDate(Number(exact[1]),Number(exact[2]),Number(exact[3])))reason='fecha inválida';
}
const reviewed=values.reviewed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
const accepted=stage===4&&reason&&values.approved&&reviewed&&validDate(Number(reviewed[1]),Number(reviewed[2]),Number(reviewed[3]));
if(accepted){dateValue=values.reviewed;reason='';}
const rows=stage===1?[['place',JSON.stringify(values.cell),'conservado exactamente'],['date',JSON.stringify(values.date),'conservado exactamente']]:stage===2?[['trim',JSON.stringify(values.cell),JSON.stringify(trimmed)],['alias',JSON.stringify(trimmed),JSON.stringify(normalized)],['date policy',rawDate,reason||dateValue]]:[['place',JSON.stringify(values.cell),JSON.stringify(normalized)],['date',values.date,reason?'sin cambio: '+reason:dateValue]];
return {summary:stage===1?'Las cadenas de celda originales siguen disponibles.':reason?'La fecha queda pendiente: '+reason+'.':'Cada cambio mostrado sigue la receta explícita o la fecha revisada.',columns:['Celda / operación','Antes','Después / estado'],rows,metrics:[{label:'Celdas cambiadas',value:stage===1?0:Number(values.cell!==normalized)+Number(values.date!==dateValue)},{label:'Fechas pendientes',value:stage<3?0:Number(Boolean(reason))},{label:'Filas originales conservadas',value:1}]};

}}});
})();