import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { infiniteTravelers } from '../src/content/infinite';
import { newCampaign, recordLevel } from '../src/game/campaign';
import { createMediumState, mediumTotals } from '../src/game/medium';
import { checkpointFromSave, encodeBytes, INFINITE_SAVE_KEY, readProgress, SAVE_KEY, writeProgress, type SavedGame, type StoragePort } from '../src/game/persistence';
import { durationFor, Session } from '../src/game/session';
import { TutorialProgress } from '../src/game/tutorial';
import { SqlEngine } from '../src/sql/engine';
import { renderView, type ViewModel } from '../src/ui/view';

let SQL: SqlJsStatic;
before(async () => { SQL = await initSqlJs({ locateFile: () => fileURLToPath(import.meta.resolve('sql.js/dist/sql-wasm.wasm')) }); });

test('gera sete viajantes, quatro regulares e três tipos distintos de irregularidade por dia', () => {
  const seenReasons = new Set();
  const seenPortraits = new Set();
  const seenStories = new Set();
  const seenDestinations = new Set();
  for (let day = 1; day <= 64; day++) {
    const config = { day, seed: day * 2131, version: 2 as const };
    const roster = infiniteTravelers(config);
    assert.deepEqual(roster, infiniteTravelers(config));
    assert.notDeepEqual(roster, infiniteTravelers({ ...config, day: day + 1 }));
    assert.equal(roster.length, 7);
    assert.equal(new Set(roster.map(t => t.nome)).size, 7);
    assert.equal(new Set(roster.map(t => t.portrait)).size, 7);
    const engine = new SqlEngine(SQL, undefined, 'infinito', createMediumState('infinito', config));
    for (const traveler of roster) {
      seenPortraits.add(traveler.portrait);
      seenStories.add(traveler.historia);
      seenDestinations.add(traveler.destino);
      assert.ok(existsSync(new URL(`../public/arte/${traveler.portrait}.webp`, import.meta.url)));
      engine.confirm(traveler.id, 601000, 2000, { approved: true, reason: 'regular' });
    }
    const result = engine.exportMediumState()!;
    const irregular = result.receipts.filter(receipt => receipt.expectedReason !== 'regular');
    assert.equal(irregular.length, 3);
    assert.equal(new Set(irregular.map(receipt => receipt.expectedReason)).size, 3);
    irregular.forEach(receipt => seenReasons.add(receipt.expectedReason));
    assert.deepEqual(mediumTotals(result), { correct: 4, errors: 3, pending: 0, points: 60 });
  }
  assert.equal(seenReasons.size, 5);
  assert.equal(seenPortraits.size, 12);
  assert.equal(seenStories.size, 36);
  assert.equal(seenDestinations.size, 12);
});

test('o dia usa dez minutos, protege registros e salva separado da campanha', () => {
  const config = { day: 2, seed: 891, version: 2 as const };
  const engine = new SqlEngine(SQL, undefined, 'infinito', createMediumState('infinito', config));
  const campaign = newCampaign();
  const session = new Session(durationFor('infinito'));
  const tutorial = new TutorialProgress();
  assert.equal(session.durationSeconds, 600);
  session.start(1000);
  assert.throws(() => engine.execute("UPDATE vistos SET destino='Marte'"), /somente leitura/);
  assert.throws(() => engine.execute("INSERT INTO vereditos(viajante_id,aprovado,motivo) VALUES(2,1,'regular')"), /viajante atual/);
  engine.execute("INSERT INTO vereditos(viajante_id,aprovado,motivo) VALUES(1,1,'regular')");
  assert.throws(() => engine.confirm(1, 601000, 601000), /tempo/);
  engine.confirm(1, 601000, 1500);
  engine.execute("INSERT INTO vereditos(viajante_id,aprovado,motivo) VALUES(2,0,'visto')");
  const game: SavedGame = {
    mode: 'infinito', screen: 'posto', session: session.serialize(), tutorial: tutorial.serialize(),
    checkpoint: { mode: 'infinito', bytes: encodeBytes(engine.export()), medium: engine.exportMediumState() },
    sql: '', selectedTraveler: 0, history: [], attempts: 2, successes: 2,
  };
  const entries = new Map<string, string>();
  const storage: StoragePort = {
    getItem: key => entries.get(key) ?? null, setItem: (key, value) => { entries.set(key, value); },
    removeItem: key => { entries.delete(key); },
  };
  assert.equal(writeProgress(storage, { campaign, game: null, savedAt: 2000 }), null);
  const originalCampaign = entries.get(SAVE_KEY);
  assert.equal(writeProgress(storage, { campaign, game, savedAt: 2000 }, INFINITE_SAVE_KEY), null);
  assert.equal(entries.get(SAVE_KEY), originalCampaign);
  const load = readProgress(storage, 3000, INFINITE_SAVE_KEY);
  assert.equal(load.kind, 'ok');
  if (load.kind !== 'ok' || !load.data.game) throw new Error('Dia salvo ausente');
  const cp = checkpointFromSave(load.data.game);
  const restored = new SqlEngine(SQL, cp.bytes, cp.mode, cp.medium);
  assert.equal(restored.exportMediumState()!.index, 1);
  assert.equal(restored.exportMediumState()!.drafts.length, 1);
  assert.deepEqual(restored.execute('SELECT nome FROM viajantes ORDER BY id').tables,
    engine.execute('SELECT nome FROM viajantes ORDER BY id').tables);
  assert.throws(() => new SqlEngine(SQL, cp.bytes, cp.mode, { ...cp.medium!, day: { ...config, seed: 892 } }), /incompatíveis/);
  assert.equal(Session.restore(load.data.game.session).remaining(31000), 570);
  assert.equal(session.tick(601000), true);
  recordLevel(campaign, 'infinito', session, tutorial, restored.exportMediumState());
  assert.deepEqual(campaign, newCampaign());

  const vm: ViewModel = {
    mode: 'infinito', infiniteDay: config, screen: 'posto', deskTab: 'terminal', deskSecondary: null,
    deskLayout: 'side', schemaView: 'list', session, tutorial, medium: restored.exportMediumState(),
    documents: restored.presentedDocuments(), notes: { 2: 'Conferir <rascunho>' },
    easyCompleted: false, sql: '', selectedTraveler: 0, busy: false, loading: false, connected: true,
    error: '', result: null, history: [], attempts: 0, successes: 0,
  };
  const desk = renderView(vm);
  assert.match(desk, /<h1>Modo Infinito<\/h1>/);
  assert.match(desk, /Dia 2 · Viajante 2 de 7/);
  assert.match(desk, /class="desk desk-with-verdict"/);
  assert.match(desk, /class="inspection-verdict"/);
  assert.match(desk, /<option value="historico"/);
  assert.match(desk, /data-approved="false" disabled>Recusar/);
  assert.doesNotMatch(desk, /data-action="confirm-verdict"|Confirme o rascunho/i);
  const presentation = renderView({ ...vm, screen: 'apresentacao' });
  assert.match(presentation, /Escolha um motivo no rodapé/);
  assert.doesNotMatch(desk, /data-action="infinite"/);
  assert.match(renderView(vm), /arte\/infinito-\d+\.webp/);
  assert.doesNotMatch(renderView(vm), /data-action="restart"/);
  vm.deskSecondary = 'rules';
  const counter = renderView({ ...vm, compactDesk: true, verdictReason: 'regular' });
  assert.match(counter, /aria-label="Documentos apresentados"/);
  assert.doesNotMatch(counter, /Caderno|note-editor|Conferir &lt;rascunho&gt;/);
  assert.match(counter, /id="sql-editor"/);
  assert.match(counter, /data-approved="true">Aprovar/);
  assert.equal(counter.match(/id="verdict-reason"/g)?.length, 1);
  assert.match(counter, /id="counter-identity-2"/);
  assert.match(counter, /Sobre o trajeto/);
  assert.match(counter, /arte\/acessorio-[a-z]+\.webp/);
  const choice = { approved: true, reason: 'regular' } as const;
  assert.throws(() => restored.confirm(2, 601000, 601000, choice), /tempo/);
  assert.equal(restored.exportMediumState()!.drafts.length, 1);
  const next = restored.confirm(2, 601000, 3000, choice);
  assert.equal(next.index, 2);
  assert.deepEqual(next.drafts, []);
  assert.deepEqual(restored.execute('SELECT viajante_id, aprovado, motivo, confirmado FROM vereditos ORDER BY viajante_id').tables[0].rows,
    [[1, 1, 'regular', 1], [2, 1, 'regular', 1]]);
  assert.equal(restored.confirm(2, 601000, 3000, choice).index, 2);
  vm.medium = next;
  vm.screen = 'resultado';
  assert.match(renderView(vm), /data-action="next-day".*Iniciar dia 3/);
});
