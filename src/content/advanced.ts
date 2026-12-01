import type { Database } from 'sql.js';
import type { Traveler } from '../game/types';
import type { Investigation } from './medium';
import { SCHEMA_SQL } from './schema';
export const ADVANCED_DATE = '2186-06-15';
export const ADVANCED_TRAVELERS: readonly Traveler[] = [
  { id: 1, nome: 'Borin Kael', especie: 'Calíxio', origem: 'Calyx', destino: 'Io', historia: 'Mineralogista que apresenta vários documentos de saúde, mas não sabe se o laboratório realizou todos os exames exigidos em Io.' },
  { id: 2, nome: 'Cira Lys', especie: 'Liriana', origem: 'Lira', destino: 'Titã', historia: 'Mensageira que percorreu rotas repetidas antes de chegar à estação. Seu histórico precisa ser conferido por destinos distintos.' },
  { id: 3, nome: 'Daren Vox', especie: 'Humana', origem: 'Ceres', destino: 'Marte', historia: 'Mecânico com documentos antigos e recentes. A grafia de seu nome mudou durante uma reemissão.' },
  { id: 4, nome: 'Fenn Ori', especie: 'Velariano', origem: 'Vela', destino: 'Ganímedes', historia: 'Técnico de navegação com vários vistos e passagens repetidas pelos mesmos portos. Solicita entrada em Ganímedes.' },
];
export function advancedRules(): string[] {
  return [
    'Referência fixa: 15/06/2186. Validade igual à referência é aceita.',
    'Identidade: deve existir documento com nome correspondente ao cadastro e validade aceita.',
    'Visto: deve existir pelo menos um visto válido para o destino solicitado. Vistos antigos ou de outros destinos não substituem esse requisito.',
    'Biologia: deve existir análise compatível realizada até a referência.',
    'Saúde: cada doença listada em restricoes (tipo exame) para o destino exige um exame negativo realizado até a referência e ainda válido. Repetições do mesmo exame contam uma única vez.',
    'Histórico: no máximo dois destinos distintos no histórico completo. Viagens repetidas ao mesmo local contam uma vez. Histórico vazio conta zero.',
    'Se tudo estiver regular, aprove com motivo regular. Caso contrário, negue pela primeira falha: identidade, visto, biologia, exame, historico.',
  ];
}
export const ADVANCED_INVESTIGATIONS: readonly Investigation[] = [
  {
    title: 'Consultar exames de Borin',
    explanation: 'Use SELECT e WHERE para consultar os laudos de Borin. Compare as doenças com as restrições de Io: há um laudo de Resfriado de Plasma, mas ele não substitui o exame exigido de Síndrome Nebular.',
    required: ['WHERE'],
    sql: 'SELECT doenca, resultado FROM exames WHERE viajante_id=1;',
    hints: [
      'Regra: Compare os exames de Borin com as doenças exigidas para Io.',
      'Sintaxe: Selecione doenca e resultado da tabela exames e filtre viajante_id = 1.',
      'Estrutura: SELECT doenca, resultado FROM exames WHERE viajante_id = 1;',
    ],
  },
  {
    title: 'Comparar análises biológicas',
    explanation: 'Analise os resultados biológicos de Cira. compativel vale 1 para compatível e 0 para incompatível. SUM soma os resultados e AVG calcula a média.',
    required: ['WHERE', 'SUM', 'AVG'],
    sql: 'SELECT SUM(compativel) AS compativeis, AVG(compativel) AS media FROM analises_biologicas WHERE viajante_id=2;',
    hints: [
      'Regra: Existem dois laudos de Cira, um incompatível e outro compatível, até a referência.',
      'Sintaxe: Passe compativel a SUM e AVG e filtre viajante_id = 2.',
      'Estrutura: SELECT SUM(compativel), AVG(compativel) FROM analises_biologicas WHERE viajante_id = 2;',
    ],
  },
  {
    title: 'Confrontar as identidades',
    explanation: 'Use INNER JOIN entre cadastro e documentos válidos de Daren. Retorne nome do cadastro e nome_registrado. Um documento antigo com nome correto pode estar vencido.',
    required: ['INNER JOIN', 'WHERE'],
    sql: `SELECT v.nome, d.nome_registrado FROM viajantes v\nINNER JOIN documentos d ON d.viajante_id=v.id\nWHERE v.id=3 AND d.validade>='${ADVANCED_DATE}';`,
    hints: [
      'Regra: Junte cadastro e documentos de Daren para inspecionar nome cadastrado e nome_registrado sob validade aceita.',
      'Sintaxe: Ligue documentos ao viajante pelo id (sem filtrar nomes no ON) e restrinja validade aceita no WHERE.',
      'Estrutura: SELECT v.nome, d.nome_registrado FROM viajantes v INNER JOIN documentos d ON d.viajante_id = v.id WHERE v.id = 3 AND d.validade >= \'2186-06-15\';',
    ],
  },
  {
    title: 'Investigar vistos e agregações de Fenn',
    explanation: 'Cruze viajantes e vistos com INNER JOIN. COUNT conta os vistos, MIN e MAX mostram o período de validade, e HAVING mantém o grupo com dois vistos válidos para Ganímedes.',
    required: ['INNER JOIN', 'WHERE', 'GROUP BY', 'COUNT', 'MIN', 'MAX', 'HAVING'],
    sql: `SELECT v.id, COUNT(vi.id) AS quantidade, MIN(vi.validade) AS primeira_validade, MAX(vi.validade) AS ultima_validade\nFROM viajantes v INNER JOIN vistos vi ON vi.viajante_id=v.id\nWHERE v.id=4 AND vi.destino=v.destino AND vi.validade>='${ADVANCED_DATE}'\nGROUP BY v.id HAVING COUNT(vi.id)=2;`,
    hints: [
      'Regra: Conte apenas os vistos válidos de Fenn para Ganímedes.',
      'Sintaxe: Cruze viajantes e vistos, agrupe por viajante e depois aplique HAVING COUNT(...) = 2.',
      'Estrutura: SELECT v.id, COUNT(vi.id), MIN(vi.validade), MAX(vi.validade) FROM viajantes v INNER JOIN vistos vi ON vi.viajante_id=v.id WHERE v.id=4 AND vi.destino=v.destino AND vi.validade>=\'2186-06-15\' GROUP BY v.id HAVING COUNT(vi.id)=2;',
    ],
  },
];
export function seedAdvanced(db: Database): void {
  db.run(SCHEMA_SQL);
  for (const t of ADVANCED_TRAVELERS) {
    db.run('INSERT INTO viajantes VALUES(?,?,?,?,?,?)', [t.id,t.nome,t.especie,t.origem,t.destino,t.historia]);
    db.run('INSERT INTO documentos VALUES(?,?,?,?,?)', [t.id,t.id,`K9-A${t.id}`,t.id===3?'Daren Voss':t.nome,'2187-12-31']);
    db.run('INSERT INTO vistos VALUES(?,?,?,?)', [t.id,t.id,t.destino,'2187-01-01']);
    db.run('INSERT INTO analises_biologicas VALUES(?,?,?,?)', [t.id,t.id,1,'2186-06-14']);
    db.run('INSERT INTO exames VALUES(?,?,?,?,?,?)', [t.id,t.id,'Febre de Íon','negativo','2186-06-14','2186-06-30']);
    db.run('INSERT INTO exames VALUES(?,?,?,?,?,?)', [t.id+10,t.id,t.id===1?'Resfriado de Plasma':'Síndrome Nebular','negativo','2186-06-14','2186-06-30']);
    for (const [offset,disease] of ['Febre de Íon','Síndrome Nebular'].entries()) db.run('INSERT INTO restricoes VALUES(?,?,?,?)', [t.id*2+offset,t.destino,'exame',disease]);
  }
  db.run("INSERT INTO analises_biologicas VALUES(5,2,0,'2186-06-10')");
  db.run("INSERT INTO vistos VALUES(5,4,'Ganímedes','2187-12-31')");
  db.run("INSERT INTO documentos VALUES(5,3,'K9-A3-ANTIGO','Daren Vox','2185-12-31')");
  ['Terra','Terra','Marte','Europa'].forEach((dest,i)=>db.run('INSERT INTO viagens VALUES(?,?,?,?)',[i+1,2,dest,'2186-06-10']));
  ['Vela','Vela','Ceres'].forEach((dest,i)=>db.run('INSERT INTO viagens VALUES(?,?,?,?)',[i+10,4,dest,'2186-06-10']));
  db.run('CREATE UNIQUE INDEX veredito_final_unico ON vereditos(viajante_id) WHERE confirmado=1');
}
