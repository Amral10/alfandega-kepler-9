import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { explainSqlError } from '../src/sql/errors';
import { SqlEngine } from '../src/sql/engine';
import { TUTORIAL_STEPS } from '../src/content/tutorial';
import { SCHEMA_SQL, TABLES } from '../src/content/schema';
import { expandGraphBounds, graphLink } from '../src/ui/schema-graph';
import { demo } from '../src/content/demo';
import { TutorialProgress } from '../src/game/tutorial';
import { Session, LEVELS } from '../src/game/session';
import { renderView, type ViewModel } from '../src/ui/view';

const literal = (text: string) => `'${text.replaceAll("'", "''")}'`;
const CREATE_TRAVELERS_SQL = `CREATE TABLE viajantes (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  especie TEXT NOT NULL,
  origem TEXT NOT NULL,
  destino TEXT NOT NULL,
  historia TEXT NOT NULL
);`;
const INSERT_TRAVELERS_SQL = `INSERT INTO viajantes (id, nome, especie, origem, destino, historia)
VALUES
${demo.travelers.map(t => `  (${[t.id, ...[t.nome, t.especie, t.origem, t.destino, t.historia].map(literal)].join(', ')})`).join(',\n')};`;

const solutions = {
  'banco-vazio': TUTORIAL_STEPS[0].exampleSql!,
  'criar-tabela': CREATE_TRAVELERS_SQL,
  'cadastrar': INSERT_TRAVELERS_SQL,
  'consultar': 'SELECT * FROM viajantes;',
  'relacionar': 'SELECT id, nome FROM viajantes;',
};

let SQL: SqlJsStatic;
before(async () => { SQL = await initSqlJs({ locateFile: () => fileURLToPath(import.meta.resolve('sql.js/dist/sql-wasm.wasm')) }); });
const makeEngine = () => new SqlEngine(SQL, undefined, 'facil');
function populated() { const e = makeEngine(); e.execute(CREATE_TRAVELERS_SQL); e.execute(INSERT_TRAVELERS_SQL); return e; }

test('começa sem tabelas, com catálogo vazio real e demonstração preservada', () => {
  const e = makeEngine();
  const result = e.execute(solutions['banco-vazio'], 'banco-vazio');
  assert.equal(result.validation?.satisfied, true);
  assert.equal(result.tables[0].rows.length, 0);
  const aliased = e.execute("SELECT name AS nome FROM sqlite_schema WHERE type = 'table';", 'banco-vazio');
  assert.equal(aliased.validation?.satisfied, true);
  assert.deepEqual(aliased.tables[0].columns, ['nome']);
  const wrong = e.execute('SELECT 1;', 'banco-vazio');
  assert.equal(wrong.validation?.satisfied, false);
  assert.match(wrong.validation!.message, /sqlite_schema.*type = 'table'/);
  assert.equal(e.execute("SELECT count(*) FROM sqlite_schema WHERE type='table'").tables[0].rows[0][0], 0);
  assert.equal(new SqlEngine(SQL).execute('SELECT count(*) FROM viajantes').tables[0].rows[0][0], 3);
});

test('consultas de referência permitem concluir o nível em sequência', () => {
  const e = makeEngine();
  const progress = new TutorialProgress();
  const session = new Session(LEVELS[0].durationSeconds);
  session.start();
  for (const step of TUTORIAL_STEPS) {
    assert.equal(progress.step.id, step.id);
    const result = e.execute(solutions[step.id], step.id);
    assert.equal(result.validation?.satisfied, true, result.validation?.message);
    progress.accept(result.validation, session);
    assert.equal(progress.advance(session), true);
  }
  assert.equal(progress.finished, true);
  assert.equal(progress.completed.size, 5);
  assert.equal(session.reason, 'concluido');
  assert.equal(progress.advance(session), false);
});

test('valida esquema real e aceita caixa, espaços, ordem e afinidade equivalentes', () => {
  const e = makeEngine();
  const equivalent = ' create table VIAJANTES (NOME varchar(100) not null, ID int primary key, HISTORIA text not null, DESTINO text not null, ORIGEM text not null, ESPECIE text not null); ';
  assert.equal(e.execute(equivalent, 'criar-tabela').validation?.satisfied, true);
});

test('orienta a corrigir uma tabela criada com erro mantendo a etapa e recupera de uma tentativa inválida', () => {
  const e = makeEngine();
  const invalid = e.execute('CREATE TABLE viajantes(id TEXT PRIMARY KEY, nome TEXT)', 'criar-tabela');
  assert.equal(invalid.validation?.satisfied, false);
  assert.match(invalid.validation!.message, /INTEGER PRIMARY KEY.*TEXT NOT NULL/);
  assert.throws(() => e.execute(CREATE_TRAVELERS_SQL, 'criar-tabela'),
    error => /viajantes já existe/.test(explainSqlError(error)));
  assert.throws(() => e.execute('DROP TABLE IF EXISTS viajantes; CREAT TABLE viajantes(id INTEGER);', 'criar-tabela'));
  assert.equal(e.execute("SELECT name FROM sqlite_schema WHERE name = 'viajantes'").tables[0].rows.length, 1);
  assert.equal(e.execute(`DROP TABLE IF EXISTS viajantes;
${CREATE_TRAVELERS_SQL}`, 'criar-tabela').validation?.satisfied, true);
});

test('detecta tabela vazia, ficha incorreta e registros extras; correção mantém sessão', () => {
  const e = makeEngine();
  assert.equal(e.execute(CREATE_TRAVELERS_SQL, 'cadastrar').validation?.satisfied, false);
  e.execute(INSERT_TRAVELERS_SQL);
  assert.equal(e.execute("UPDATE viajantes SET destino='Destino incorreto' WHERE id=1", 'cadastrar').validation?.satisfied, false);
  assert.equal(e.execute(`DELETE FROM viajantes;${INSERT_TRAVELERS_SQL}`, 'cadastrar').validation?.satisfied, true);
  assert.equal(e.execute("INSERT INTO viajantes VALUES(4,'Extra','Humana','Terra','Europa','Extra')", 'cadastrar').validation?.satisfied, false);
});

test('objetivo de consulta exige resultado completo além do estado cadastrado', () => {
  const e = populated();
  assert.equal(e.execute('SELECT 1', 'consultar').validation?.satisfied, false);
  assert.equal(e.execute('SELECT * FROM viajantes LIMIT 1', 'consultar').validation?.satisfied, false);
  assert.equal(e.execute('SELECT nome FROM viajantes', 'consultar').validation?.satisfied, false);
  assert.equal(e.execute('SELECT * FROM viajantes', 'consultar').validation?.satisfied, true);
  assert.equal(e.execute('SELECT destino AS lugar, historia, origem, especie, nome, id FROM viajantes ORDER BY id DESC', 'consultar').validation?.satisfied, true);
  // Um resultado correto no início não pode ocultar uma alteração incorreta no final.
  assert.equal(e.execute("SELECT * FROM viajantes; UPDATE viajantes SET nome='Outro' WHERE id=1;", 'consultar').validation?.satisfied, false);
});

test('exige id e nome juntos e não aceita dados trocados entre viajantes', () => {
  const e = populated();
  assert.equal(e.execute('SELECT id, nome FROM viajantes', 'relacionar').validation?.satisfied, true);
  assert.equal(e.execute('SELECT nome AS pessoa, id AS chave FROM viajantes ORDER BY id DESC', 'relacionar').validation?.satisfied, true);
  assert.equal(e.execute('SELECT id FROM viajantes', 'relacionar').validation?.satisfied, false);
  assert.equal(e.execute('SELECT 4-id AS id,nome FROM viajantes', 'relacionar').validation?.satisfied, false);
});

test('erros não alteram dados e checkpoints recuperam banco fácil sem seed da demo', () => {
  const e = makeEngine();
  assert.throws(() => e.execute('CREAT TABLE viajantes(id INT)', 'criar-tabela'));
  const restoredEmpty = new SqlEngine(SQL, e.export(), 'facil');
  assert.equal(restoredEmpty.execute(solutions['banco-vazio'], 'banco-vazio').validation?.satisfied, true);
  const filled = populated();
  const restored = new SqlEngine(SQL, filled.export(), 'facil');
  assert.equal(restored.execute('SELECT * FROM viajantes', 'consultar').validation?.satisfied, true);
  assert.equal(restored.execute("SELECT count(*) FROM sqlite_schema WHERE type='table'").tables[0].rows[0][0], 1);
});

test('bloqueia avanço inválido, repetição, resultado de outra tarefa', () => {
  const p = new TutorialProgress();
  const s = new Session(1200); s.start(0);
  assert.equal(p.advance(s, 1000), false);
  p.accept({ stepId: 'consultar', satisfied: true, message: 'fora de ordem' }, s);
  assert.equal(p.advance(s, 1000), false);
  p.accept({ stepId: 'banco-vazio', satisfied: true, message: 'ok' }, s);
  assert.equal(p.advance(s, 1000), true);
  assert.equal(p.completed.size, 1);
  assert.equal(p.advance(s, 1000), false);
});

test('tempo esgotado e encerramento manual impedem avanço; reinício zera tarefas', () => {
  const p = new TutorialProgress();
  const s = new Session(1); s.start(0);
  p.accept({ stepId: 'banco-vazio', satisfied: true, message: 'ok' }, s);
  assert.equal(p.advance(s, 1000), false);
  assert.equal(s.reason, 'tempo');
  assert.equal(p.completed.size, 0);
  const manual = new Session(1200); manual.start(0); manual.finish('manual', 1000);
  p.accept({ stepId: 'banco-vazio', satisfied: true, message: 'tarde' }, manual);
  assert.equal(p.advance(manual, 1000), false);
  assert.equal(new TutorialProgress().position, 0);
  assert.equal(new TutorialProgress().feedback, null);
  assert.equal(new Session(1200).remaining(), 1200);
});

test('interface libera fácil, inclui glossário e libera médio e avançado', () => {
  const vm: ViewModel = { screen: 'niveis', deskTab: 'terminal', deskSecondary: null, deskLayout: 'side', schemaView: 'list', mode: 'facil', tutorial: new TutorialProgress(), easyCompleted: false, session: new Session(1200), sql: '', selectedTraveler: 0, busy: false, loading: false, connected: true, error: '', result: null, history: [], attempts: 0, successes: 0 };
  const levels = renderView(vm);
  assert.match(levels, /data-action="easy"/);
  assert.match(levels, /data-action="medium"/);
  assert.match(levels, /data-action="advanced"/);
  vm.screen = 'posto';
  const terminal = renderView(vm);
  assert.match(terminal, /<h1>Nível Fácil<\/h1>/);
  assert.doesNotMatch(terminal, /data-action="infinite"|Modo Infinito/);
  assert.match(renderView({ ...vm, screen: 'inicio' }), /data-action="infinite"[^>]*>Modo Infinito/);
  assert.match(terminal, /Objetivo da etapa/);
  assert.match(terminal, /O que fazer.*catálogo interno chamado sqlite_schema/);
  assert.match(terminal, /Resultado esperado.*0 linhas/);
  assert.match(terminal, /data-action="focus-editor"/);
  assert.match(terminal, /data-action="advance" disabled/);
  assert.match(terminal, /SELECT name FROM sqlite_schema/);
  assert.doesNotMatch(terminal, /Pedir dica|data-action="restart-step"/);
  assert.match(terminal, /História da viagem/);
  vm.deskTab = 'schema';
  const desk = renderView(vm);
  assert.match(desk, /Glossário do operador/);
  assert.match(desk, /Catálogo interno <code>sqlite_schema/);
  assert.match(desk, /<code>name<\/code> é o nome do objeto/);
  assert.match(desk, /<code>viajantes.nome<\/code> guarda o nome da pessoa/);
  assert.match(desk, /compativel/);
  assert.match(desk, /doenca \/ resultado/);
  assert.doesNotMatch(desk, /08 TABELAS/);
  vm.deskTab = 'terminal';
  vm.deskSecondary = 'schema';
  vm.schemaView = 'graph';
  const split = renderView(vm);
  assert.equal(split.match(/id="sql-editor"/g)?.length, 1);
  assert.match(split, /console-panes side-by-side/);
  assert.match(split, /Segundo painel/);
  assert.match(split, /data-view="graph" aria-pressed="true"/);
  assert.match(split, /No treinamento, você cria apenas a tabela viajantes/);
  assert.equal(split.match(/class="schema-node"/g)?.length, 8);
  assert.equal(split.match(/marker-end="url\(#schema-arrow\)"/g)?.length, 6);
  vm.deskLayout = 'stacked';
  assert.doesNotMatch(renderView(vm), /console-panes side-by-side/);

  vm.tutorial = TutorialProgress.restore({
    completed: ['banco-vazio'],
    feedback: { stepId: 'criar-tabela', satisfied: false, message: 'Revise os seis campos.' },
  });
  const createDesk = renderView(vm);
  assert.match(createDesk, /INTEGER PRIMARY KEY.*TEXT NOT NULL/);
  assert.match(createDesk, /DROP TABLE IF EXISTS viajantes;/);
  assert.match(createDesk, /Revise os seis campos/);

  vm.tutorial = TutorialProgress.restore({ completed: ['banco-vazio', 'criar-tabela'], feedback: null });
  assert.match(renderView(vm), /copie o parágrafo inteiro com o rótulo História da viagem/);
});

test('o grafo se expande além de todas as bordas originais', () => {
  const initial = { left: 0, top: 0, right: 704, bottom: 598 };
  const expanded = expandGraphBounds(initial, { left: -320, top: -62, right: 1150, bottom: 905 });
  assert.deepEqual(expanded, { left: -320, top: -62, right: 1150, bottom: 905 });
  assert.deepEqual(expandGraphBounds(expanded, initial), expanded);
});

test('as conexões do grafo acompanham a movimentação das duas tabelas', () => {
  assert.match(graphLink('documentos'), /^M 202 86 .* 257 257$/);
  assert.match(graphLink('documentos', { documentos: [500, 40], viajantes: [200, 120] }),
    /^M 500 114 .* 390 170$/);
});

test('o esquema de referência corresponde às colunas e chaves do SQLite', () => {
  const db = new SQL.Database();
  try {
    db.run(SCHEMA_SQL);
    const tables = db.exec("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name")[0].values.flat();
    assert.deepEqual(TABLES.map(table => table.name).sort(), tables);
    for (const table of TABLES) {
      const columns = db.exec(`PRAGMA table_info(${table.name})`)[0].values;
      assert.deepEqual(columns.map(column => [column[1], column[2]]), table.columns);
      assert.deepEqual(columns.filter(column => column[5]).map(column => column[1]), ['id']);
      const foreignKeys = db.exec(`PRAGMA foreign_key_list(${table.name})`)[0]?.values ?? [];
      assert.deepEqual(foreignKeys.map(key => [key[2], key[3], key[4]]),
        table.travelerReference ? [['viajantes', 'viajante_id', 'id']] : []);
    }
  } finally {
    db.close();
  }
});

test('fiscalização mostra o objetivo e o resultado do jogador sem revelar soluções', () => {
  const engine = new SqlEngine(SQL, undefined, 'avancado');
  const vm: ViewModel = {
    screen: 'posto', deskTab: 'terminal', deskSecondary: null, deskLayout: 'side', schemaView: 'list', mode: 'avancado', tutorial: new TutorialProgress(),
    easyCompleted: false, session: new Session(1200), sql: '', selectedTraveler: 0,
    busy: false, loading: false, connected: true, error: '', result: null,
    history: [], attempts: 0, successes: 0, medium: engine.exportMediumState(),
  };

  const desk = renderView(vm);
  assert.match(desk, /Como avançar/);
  assert.match(desk, /id="traveler-card" data-keep-open open/);
  assert.match(desk, /id="inspection-exercise" data-keep-open>/);
  assert.doesNotMatch(desk, /Caderno|note-editor/);
  const compact = renderView({ ...vm, compactDesk: true });
  assert.match(compact, /class="booth booth-traveler"[\s\S]*?<\/div>\s*<details class="passport" id="traveler-card" data-keep-open>/);
  assert.match(compact, /id="sql-editor" rows="2"/);
  assert.match(desk, /Consultar exames de Borin/);
  assert.match(desk, /<select id="verdict-reason"/);
  assert.match(desk, /<\/aside>[\s\S]*aria-label="Computador do posto"[\s\S]*class="inspection-verdict"/);
  const alternatePanels = renderView({ ...vm, deskTab: 'rules', deskSecondary: 'history' });
  assert.equal(alternatePanels.match(/id="verdict-reason"/g)?.length, 1);
  assert.doesNotMatch(alternatePanels, /id="sql-editor"/);
  assert.match(desk, /<option value="historico"/);
  assert.match(desk, /data-approved="false" disabled>Recusar/);
  assert.doesNotMatch(desk, /data-action="confirm-verdict"|Insira um rascunho/);
  const ready = renderView({ ...vm, verdictReason: 'exame' });
  assert.match(ready, /<option value="exame" selected>/);
  assert.match(ready, /data-approved="true">Aprovar/);
  const medium = renderView({ ...vm, mode: 'medio', medium: new SqlEngine(SQL, undefined, 'medio').exportMediumState() });
  assert.doesNotMatch(medium, /<option value="historico"/);
  assert.match(desk, /aria-describedby="editor-shortcut"\s*>\s*<\/textarea>/);
  assert.doesNotMatch(desk, /Resfriado de Plasma|inspection-hint|guia de sintaxe/);
  vm.deskTab = 'rules';
  assert.match(renderView(vm), /Regulamento/);

  engine.execute("INSERT INTO vereditos(viajante_id,aprovado,motivo) VALUES(1,1,'regular')");
  vm.medium = engine.confirm(1, Date.now() + 60_000);
  vm.screen = 'resultado';
  const report = renderView(vm);
  assert.match(report, /Decisão incorreta · Motivo incorreto/);
  assert.doesNotMatch(report, /Esperado:|Síndrome Nebular/);
});
