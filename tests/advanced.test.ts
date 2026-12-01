import { before,test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import initSqlJs,{type SqlJsStatic} from 'sql.js';
import { SqlEngine } from '../src/sql/engine';
import { ADVANCED_INVESTIGATIONS, ADVANCED_TRAVELERS } from '../src/content/advanced';
import { canConfirmMedium,mediumTotals } from '../src/game/medium';
import { hasSqlFeature,sqlWords } from '../src/sql/tokens';
let SQL:SqlJsStatic;
before(async()=>{SQL=await initSqlJs({locateFile:()=>fileURLToPath(import.meta.resolve('sql.js/dist/sql-wasm.wasm'))});});
const make=()=>new SqlEngine(SQL,undefined,'avancado');

test('quatro investigações e vereditos concluem o avançado com 60 pontos',()=>{
 assert.equal(ADVANCED_TRAVELERS.length,4);
 assert.equal(ADVANCED_INVESTIGATIONS.length,4);
 const e=make();const reasons=['exame','historico','identidade','regular'];
 for(let i=0;i<4;i++){
  assert.equal(e.execute(ADVANCED_INVESTIGATIONS[i].sql).medium!.investigated,true,ADVANCED_INVESTIGATIONS[i].title);
  e.execute(`INSERT INTO vereditos(viajante_id,aprovado,motivo) VALUES(${i+1},${reasons[i]==='regular'?1:0},'${reasons[i]}')`);
  assert.equal(canConfirmMedium(e.exportMediumState()),true);
  e.confirm(i+1,Date.now()+60000);
 }
 assert.deepEqual(mediumTotals(e.exportMediumState()!),{correct:4,errors:0,pending:0,points:60});
 for(const feature of ['INNER JOIN','GROUP BY','COUNT','SUM','AVG','MIN','MAX','HAVING'])assert.ok(e.exportMediumState()!.learned.includes(feature));
});
test('consulta básica dos exames de Borin mostra os laudos que devem ser comparados às restrições',()=>{
 const e=make();const rows=e.execute(ADVANCED_INVESTIGATIONS[0].sql).tables[0].rows;
 assert.deepEqual(rows,[['Febre de Íon','negativo'],['Resfriado de Plasma','negativo']]);
});
test('agregações aparecem gradualmente com valores esperados',()=>{
 const e=make();
 assert.deepEqual(e.execute(ADVANCED_INVESTIGATIONS[1].sql).tables[0].rows,[[1,0.5]]);
 assert.deepEqual(e.execute(ADVANCED_INVESTIGATIONS[3].sql).tables[0].rows,[[4,2,'2187-01-01','2187-12-31']]);
});
test('resultados simples e palavras em comentários não cumprem junção obrigatória',()=>{
 const e=make();
 for (const [i,reason] of ['exame','historico'].entries()) {
  e.execute(ADVANCED_INVESTIGATIONS[i].sql);
  e.execute(`INSERT INTO vereditos(viajante_id,aprovado,motivo) VALUES(${i+1},0,'${reason}')`);
  e.confirm(i+1,Date.now()+60000);
 }
 e.execute("SELECT 'Daren Vox','Daren Vox' /* INNER JOIN WHERE */");
 assert.equal(e.exportMediumState()!.investigated,false);
 e.execute(ADVANCED_INVESTIGATIONS[2].sql.replace('INNER JOIN','JOIN'));
 assert.equal(e.exportMediumState()!.investigated,true);
 assert.equal(hasSqlFeature(sqlWords('SELECT 2 AS count FROM viajantes'),'COUNT'),false);
 for(const feature of ['SUM','AVG','MIN','MAX'])assert.equal(hasSqlFeature(sqlWords(`SELECT 2 AS ${feature}`),feature),false);
 assert.equal(hasSqlFeature(sqlWords("SELECT 'GROUP BY', 'HAVING', 'DISTINCT'"),'GROUP BY'),false);
 assert.equal(hasSqlFeature(sqlWords('SELECT COUNT /*ok*/ (DISTINCT destino) FROM viagens'),'COUNT'),true);
});
test('avançado reaproveita proteção e restaura modo sem misturar banco médio',()=>{
 const e=make();e.execute(ADVANCED_INVESTIGATIONS[2].sql);
 e.execute("INSERT INTO vereditos(viajante_id,aprovado,motivo) VALUES(1,1,'regular')");e.confirm(1,Date.now()+60000);
 const restored=new SqlEngine(SQL,e.export(),'avancado',e.exportMediumState());
 assert.equal(restored.exportMediumState()!.index,1);
 assert.throws(()=>restored.execute('DELETE FROM vereditos WHERE viajante_id=1'),/confirmado/);
 assert.throws(()=>restored.execute("UPDATE exames SET resultado='negativo'"));
 assert.throws(()=>new SqlEngine(SQL,e.export(),'medio',e.exportMediumState()),/outro nível/);
});
