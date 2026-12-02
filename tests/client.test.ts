import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import type { VerdictChoice } from '../src/game/types';
import { SqlClient } from '../src/sql/client';
import { SqlEngine } from '../src/sql/engine';
import type { WorkerRequest, WorkerResponse } from '../src/sql/protocol';

let SQL: SqlJsStatic;
before(async () => { SQL = await initSqlJs({ locateFile: () => fileURLToPath(import.meta.resolve('sql.js/dist/sql-wasm.wasm')) }); });

// Simula apenas o transporte; a execução e os checkpoints usam SQLite real.
class TestWorker {
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null;
  onerror: unknown;
  terminated = false;
  engine: SqlEngine | null = null;
  terminate() { this.terminated = true; }
  postMessage(request: WorkerRequest) {
    queueMicrotask(() => {
      if (this.terminated) return;
      let response: WorkerResponse;
      try {
        if (request.type === 'initialize') {
          this.engine = new SqlEngine(SQL, request.snapshot, request.mode, request.medium);
          response = { id: request.id, type: 'ready', snapshot: this.engine.export(), medium: this.engine.exportMediumState(), documents: this.engine.presentedDocuments() };
        } else if (request.type === 'confirm') {
          const medium = this.engine!.confirm(request.travelerId, request.deadline, undefined, request.choice);
          response = { id: request.id, type: 'confirmed', snapshot: this.engine!.export(), medium };
        } else {
          if (request.sql === '--travamento') return;
          response = { id: request.id, type: 'result', result: this.engine!.execute(request.sql, request.objective), snapshot: this.engine!.export() };
        }
      } catch (error) { response = { id: request.id, type: 'error', message: (error as Error).message }; }
      this.onmessage?.({ data: response });
    });
  }
}
function setup() {
  const workers: TestWorker[] = [];
  const client = new SqlClient(() => { const worker = new TestWorker(); workers.push(worker); return worker as unknown as Worker; }, 30);
  return { client, workers };
}

test('cancelar recria o worker e restaura a última alteração concluída', async () => {
  const { client, workers } = setup();
  await client.reset();
  await client.execute("UPDATE viajantes SET nome='Checkpoint' WHERE id=1");
  const pending = client.execute('--travamento');
  client.cancel();
  await assert.rejects(pending, /cancelada/);
  assert.equal(client.busy, false);
  assert.equal(workers.length, 2);
  assert.equal(workers[0].terminated, true);
  const result = await client.execute('SELECT nome FROM viajantes WHERE id=1');
  assert.equal(result.tables[0].rows[0][0], 'Checkpoint');
});

test('timeout restaura banco e permite a próxima consulta', async () => {
  const { client } = setup();
  await client.reset();
  await assert.rejects(client.execute('--travamento'), /interrompida/);
  const result = await client.execute('SELECT count(*) FROM viajantes');
  assert.equal(result.tables[0].rows[0][0], 3);
});

test('erro SQL preserva o worker e reset restaura o cenário original', async () => {
  const { client, workers } = setup();
  await client.reset();
  await assert.rejects(client.execute('SELEC 1'), /syntax/);
  assert.equal(workers.length, 1);
  await client.execute("UPDATE viajantes SET nome='Alterado' WHERE id=1");
  await client.reset();
  assert.equal((await client.execute('SELECT nome FROM viajantes WHERE id=1')).tables[0].rows[0][0], 'Lia Azevedo');
});

test('rejeita concorrência e não permite executar sem banco inicializado', async () => {
  const { client } = setup();
  await assert.rejects(client.execute('SELECT 1'), /Reinicie/);
  await client.reset();
  const pending = client.execute('--travamento');
  await assert.rejects(client.execute('SELECT 1'), /andamento/);
  await assert.rejects(client.reset(), /Aguarde/);
  client.cancel();
  await assert.rejects(pending, /cancelada/);
});

test('banco fácil continua vazio após timeout e não se mistura com a demo', async () => {
  const { client } = setup();
  await client.reset('facil');
  const result = await client.execute("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'", 'banco-vazio');
  assert.equal(result.validation?.satisfied, true);
  await assert.rejects(client.execute('--travamento'), /interrompida/);
  assert.equal((await client.execute("SELECT count(*) FROM sqlite_schema WHERE type='table'")).tables[0].rows[0][0], 0);
  await client.reset('demo');
  assert.equal((await client.execute('SELECT count(*) FROM viajantes')).tables[0].rows[0][0], 3);
  await client.reset('facil');
  assert.equal((await client.execute("SELECT count(*) FROM sqlite_schema WHERE type='table'")).tables[0].rows[0][0], 0);
});

test('recupera fila, prática e pontos do médio e permite confirmação idempotente', async () => {
  const { client } = setup();
  await client.reset('medio');
  const documents = client.documents;
  assert.equal(documents.length, 6);
  const ivo = documents.find(document => document.travelerId === 4);
  assert.equal(ivo?.identity?.number, 'K9-M4-ANTIGO');
  const official = await client.execute('SELECT numero FROM documentos WHERE viajante_id=4 ORDER BY validade DESC');
  assert.equal(official.tables[0].rows[0][0], 'K9-M4');
  await client.execute('SELECT nome AS pessoa,destino FROM viajantes WHERE id=1');
  await client.execute("INSERT INTO vereditos(viajante_id,aprovado,motivo) VALUES(1,0,'identidade')");
  await client.execute("UPDATE vereditos SET aprovado=1,motivo='regular' WHERE viajante_id=1");
  await client.execute('DELETE FROM vereditos WHERE viajante_id=1');
  await client.execute("INSERT INTO vereditos(viajante_id,aprovado,motivo) VALUES(1,1,'regular')");
  const deadline = Date.now() + 60000;
  await client.confirm(1, deadline);
  await assert.rejects(client.execute('--travamento'), /interrompida/);
  assert.equal(client.mediumState!.index, 1);
  assert.deepEqual(client.documents, documents);
  assert.equal(client.mediumState!.receipts[0].points, 15);
  assert.equal((await client.confirm(1, deadline)).receipts.length, 1);
  await assert.rejects(client.execute("UPDATE vereditos SET confirmado=0 WHERE viajante_id=1"), /protegido/);
  await client.reset('medio');
  assert.equal(client.mediumState!.index, 0);
  assert.equal(client.mediumState!.receipts.length, 0);
  await client.reset('facil');
  assert.equal(client.mediumState, undefined);
  assert.deepEqual(client.documents, []);
});

test('confirma toda a fila do médio pelo painel e substitui rascunhos antigos', async () => {
  const { client } = setup();
  await client.reset('medio');
  await client.execute("INSERT INTO vereditos(viajante_id, aprovado, motivo) VALUES (1,0,'visto'), (1,0,'identidade')");
  const deadline = Date.now() + 60_000;
  const choices: VerdictChoice[] = [
    { approved: true, reason: 'regular' },
    { approved: false, reason: 'visto' },
    { approved: false, reason: 'biologia' },
    { approved: false, reason: 'identidade' },
    { approved: false, reason: 'exame' },
    { approved: true, reason: 'regular' },
  ];
  await assert.rejects(client.confirm(2, deadline, choices[0]), /atendimento/);
  await assert.rejects(client.confirm(1, 0, choices[0]), /tempo/);
  await assert.rejects(client.confirm(1, deadline, { approved: false, reason: 'historico' }), /motivo/);
  assert.equal(client.mediumState?.drafts.length, 2);
  for (const [index, choice] of choices.entries()) {
    const state = await client.confirm(index + 1, deadline, choice);
    assert.equal(state.index, index + 1);
    assert.deepEqual(state.drafts, []);
    assert.equal(state.receipts[index].points, 15);
    if (index === 0) {
      assert.equal((await client.confirm(1, deadline, choices[1])).index, 1);
      assert.deepEqual((await client.execute('SELECT viajante_id, aprovado, motivo, confirmado FROM vereditos')).tables[0].rows,
        [[1, 1, 'regular', 1]]);
    }
  }
  const checkpoint = client.exportCheckpoint()!;
  await client.restore(checkpoint);
  assert.equal(client.mediumState?.receipts.length, choices.length);
  assert.equal(client.mediumState?.receipts.reduce((sum, receipt) => sum + receipt.points, 0), 90);
});

test('confirma no avançado e usa o motivo de histórico sem rascunhos SQL', async () => {
  const { client } = setup();
  await client.reset('avancado');
  const deadline = Date.now() + 60_000;
  await client.confirm(1, deadline, { approved: false, reason: 'exame' });
  const state = await client.confirm(2, deadline, { approved: false, reason: 'historico' });
  assert.equal(state.index, 2);
  assert.deepEqual(state.receipts.map(receipt => [receipt.reason, receipt.points]), [['exame', 15], ['historico', 15]]);
});
