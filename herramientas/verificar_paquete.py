#!/usr/bin/env python3
"""Verifica integridad y cobertura de documentación; no prueba el sistema."""
from pathlib import Path
import json,re,hashlib,collections,sys
ROOT=Path(__file__).resolve().parents[1]
def read(rel):return json.loads((ROOT/rel).read_text())
errors=[]
def check(ok,msg):
 if not ok:errors.append(msg)
b=read('docs/backlog/backlog.json');tasks=b['tasks'];req=read('docs/backlog/requisitos.json');crit=read('docs/backlog/criterios.json');findings=read('docs/backlog/hallazgos.json');cu=read('docs/backlog/casos-uso.json');tc=read('docs/backlog/casos-prueba.json')
ids=[t['id'] for t in tasks];idset=set(ids);ridset={r['id'] for r in req}
active_docs={'DOC-'+p.name[:2] for p in (ROOT/'docs').glob('*.md') if re.match(r'\d{2}-',p.name)}
check(len(ids)==len(idset),'IDs de tareas repetidos');check(len(ridset)==len(req),'IDs de requisitos repetidos')
check(collections.Counter(r['id'].split('-')[0] for r in req)=={'RF':76,'RNF':105,'HU':60},'Conteo distinto de 76RF/105RNF/60HU')
covered={r for t in tasks for r in t['sources'] if not r.startswith('DOC-')};check(covered==ridset,'Requisitos ausentes o desconocidos: '+str(sorted(covered^ridset)))
for t in tasks:
 check(t['id'] not in t['depends_on'],t['id']+' depende de sí mismo');check(len(set(t['depends_on']))==len(t['depends_on']),t['id']+' dependencias repetidas')
 check(set(t['depends_on'])<=idset,t['id']+' dependencia inexistente')
 check(t['status']=='PLANIFICADO' and not t['evidence'],t['id']+' estado/evidencia inicial ficticia')
 check(all(v in ridset or v in active_docs for v in t['sources']),t['id']+' fuente desconocida')
 check((ROOT/'docs/backlog/tasks'/f"{t['id']}.md").is_file(),t['id']+' tarjeta ausente')
 check(bool(t['work'] and t['verification'] and t['allowed_edit_surfaces']),t['id']+' tarjeta incompleta')
# Topological sorting independiente del orden de publicación.
pending={t['id']:set(t['depends_on']) for t in tasks};order=[]
while pending:
 ready=sorted(i for i,d in pending.items() if not d)
 if not ready:errors.append('Dependencia circular: '+str(pending));break
 order.extend(ready)
 for i in ready:pending.pop(i)
 for d in pending.values():d.difference_update(ready)
check(len({c['id'] for c in crit})==len(crit),'IDs de criterios repetidos')
check({c['requirement'] for c in crit}==ridset,'Requisito sin criterio inventariado')
for c in crit:
 check(bool(c['criterion']) and set(c['tasks'])<=idset and bool(c['tasks']),c['id']+' sin criterio/tarea válida')
 check(c['status']=='PLANIFICADO' and not c['evidence'],c['id']+' evidencia anticipada')
for collection in [findings,cu,tc]:
 for v in collection:check(set(v['tasks'])<=idset and bool(v['tasks']),v['id']+' tarea no existe')
# Todos los criterios textuales extraídos se conservaron: checkboxes y escenarios Gherkin.
for r in req:
 expected=re.findall(r'^\s*- \[[ xX]\]\s*(.+)$',r['body'],re.M)
 if r['id'].startswith('HU-'):
  blocks=re.findall(r'```gherkin\s*([\s\S]*?)```',r['body']);expected=[v.strip() for block in blocks for v in re.split(r'(?=^Escenario(?: Esquema)?:)',block,flags=re.M) if v.strip()] or expected
 actual=[c['criterion'] for c in crit if c['requirement']==r['id']]
 if expected:check(actual==expected,r['id']+' criterios perdidos/cambiados')
# Comprobar que los casos suplementarios y los localizadores fuente se conservaron.
source=(ROOT/'fuentes/merged-original.md').read_text().splitlines()
for r in req:check(r['id'] in source[r['merged_line']-1],r['id']+' localizador fuente incorrecto')
expected_cases=set()
prov_cases=read('herramientas/procedencia.json')
for d in prov_cases['original_documents']:
 if d['file'][:2] not in ('13','14'):continue
 for line in source[d['start']-1:min(d['end'],len(source))]:
  m=re.match(r'^\|\s*((?:TC|LLM)-(?:[A-Z]+-)+\d+)\s*\|',line)
  if m:expected_cases.add(m[1])
check({c['id'] for c in tc}==expected_cases,'Caso de prueba original perdido o añadido sin referencia')
gates={g for t in tasks for g in t['decision_gates']};registry=read('docs/decisiones/registro.json')
check(gates=={g['id'] for g in registry},'Gate sin registro')
check(all(g['status']=='PENDIENTE' and not g['evidence'] and not g['decision'] for g in registry),'Decisión aprobada ficticia')
# Links Markdown escritos para la nueva navegación; URLs externas no son validadas offline.
newpaths=[ROOT/'README.md']+list((ROOT/'docs').rglob('*.md'))
links=0
for p in newpaths:
 for target in re.findall(r'\[[^\]]*\]\(([^\s)]+)\)',p.read_text()):
  if target.startswith(('https:','http:','mailto:','#')):continue
  links+=1;check((p.parent/target.split('#')[0]).resolve().is_file(),str(p.relative_to(ROOT))+' enlace ausente: '+target)
prov=read('herramientas/procedencia.json');check(hashlib.sha256((ROOT/'fuentes/merged-original.md').read_bytes()).hexdigest()==prov['source_sha256'],'Original modificado')
check(len(prov['original_documents'])==20,'No hay veinte documentos originales')
check(set(prov['names_in_package'])=={f'{i:02}' for i in range(1,21) if i not in (15,20)},'Inventario operativo incorrecto')
for dn in ('15','20'):check(not any((ROOT/'docs').glob(dn+'-*.md')),'Documento retirado reaparece: '+dn)
for name in prov['names_in_package'].values():check((ROOT/'docs'/name).is_file(),'Documento ordenado ausente: '+name)
if (ROOT/'herramientas/manifest.json').is_file():
 for file,digest in read('herramientas/manifest.json')['sha256'].items():
  p=ROOT/file;check(p.is_file() and hashlib.sha256(p.read_bytes()).hexdigest()==digest,'Manifest distinto: '+file)
result={'status':'VALIDO_DOCUMENTALMENTE' if not errors else 'ERROR','scope':'Integridad/cobertura planificada; ninguna implementación o prueba del sistema','counts':{'original_source_documents':20,'active_original_documents':len(prov['names_in_package']),'tasks':len(tasks),'requirements':len(req),'criteria':len(crit),'findings':len(findings),'use_cases':len(cu),'test_cases':len(tc),'local_links_checked':links},'dependency_order':order,'errors':errors}
(ROOT/'herramientas/resultado-validacion.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:v for k,v in result.items() if k!='dependency_order'},ensure_ascii=False,indent=2));sys.exit(bool(errors))
