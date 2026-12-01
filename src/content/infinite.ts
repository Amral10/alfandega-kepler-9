import type { Database } from 'sql.js';
import type { Traveler, VerdictReason } from '../game/types';
import { SCHEMA_SQL } from './schema';

export const INFINITE_CASE_COUNT = 7;
export const INFINITE_DURATION_SECONDS = 600;
export const INFINITE_DATE = '2186-06-15';
export interface InfiniteDay { day: number; seed: number }

const profiles = [
  ['Humana', 'Terra', 'Capitã a caminho de uma escala técnica.'],
  ['Humana', 'Ceres', 'Engenheira em missão de manutenção.'],
  ['Liriana', 'Lira', 'Cartógrafa em busca de mapas de rotas antigas.'],
  ['Sauriano', 'Vesta', 'Médico convidado para um congresso.'],
  ['Neriano', 'Nereida', 'Piloto responsável por entregar uma nave de pesquisa.'],
  ['Miridiana', 'Mir', 'Mensageira a serviço do correio orbital.'],
  ['Calíxio', 'Calyx', 'Mineralogista inscrito numa visita a um laboratório.'],
  ['Aureliano', 'Aurora', 'Músico convidado para um festival.'],
  ['Humana', 'Terra', 'Botânica em visita a uma estufa experimental.'],
  ['Autômato', 'Ceres', 'Técnico de manutenção com uma escala programada.'],
  ['Velariano', 'Vela', 'Chef convidado para uma feira gastronômica.'],
  ['Paludiano', 'Encélado', 'Comerciante a caminho de uma exposição.'],
] as const;
const destinations = [
  ['Io', 'Febre de Íon'],
  ['Titã', 'Síndrome Nebular'],
  ['Europa', 'Resfriado de Plasma'],
  ['Ganímedes', 'Febre de Íon'],
  ['Marte', 'Síndrome Nebular'],
] as const;
const firstNames = ['Ari', 'Bela', 'Dari', 'Eli', 'Iara', 'Kavi', 'Lumi', 'Maia', 'Neri', 'Ori', 'Riva', 'Soli', 'Tavi', 'Zuri'];
const lastNames = ['Avel', 'Doran', 'Hale', 'Kess', 'Lys', 'Miro', 'Nox', 'Ori', 'Renn', 'Sol', 'Tal', 'Venn', 'Yun', 'Zale'];
const failures = ['identidade', 'visto', 'biologia', 'exame', 'historico'] as const;
const expired = '2186-06-14';
const validities = [INFINITE_DATE, '2186-07-16', '2187-02-08'];

interface InfiniteCase extends Traveler {
  portrait: string;
  reason: VerdictReason;
  variant: number;
  validity: string;
  extraRecord: boolean;
  disease: string;
}

function dayCases(day: InfiniteDay): InfiniteCase[] {
  let state = (day.seed ^ day.day) >>> 0;
  const random = (limit: number) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor(state / 0x100000000 * limit);
  };
  function shuffle<T>(values: readonly T[]): T[] {
    const result = [...values];
    for (let index = result.length - 1; index > 0; index--) {
      const other = random(index + 1);
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }
  const reasons = shuffle<VerdictReason>([...shuffle(failures).slice(0, 3), 'regular', 'regular', 'regular', 'regular']);
  const portraits = shuffle(profiles.map((_, index) => index));
  const names = shuffle(firstNames);
  return reasons.map((reason, index) => {
    const portrait = portraits[index];
    const [especie, origem, historia] = profiles[portrait];
    const [destino, disease] = destinations[random(destinations.length)];
    return {
      id: index + 1, nome: `${names[index]} ${lastNames[random(lastNames.length)]}`, especie, origem, destino, historia,
      portrait: `infinito-${portrait + 1}`, reason, variant: random(3), disease,
      validity: validities[random(validities.length)], extraRecord: random(2) === 1,
    };
  });
}

export function infiniteTravelers(day: InfiniteDay): (Traveler & { portrait: string })[] {
  return dayCases(day).map(({ id, nome, especie, origem, destino, historia, portrait }) =>
    ({ id, nome, especie, origem, destino, historia, portrait }));
}

export function seedInfinite(db: Database, day: InfiniteDay): void {
  db.run(SCHEMA_SQL);
  destinations.forEach(([destino, disease], index) =>
    db.run("INSERT INTO restricoes VALUES (?, ?, 'exame', ?)", [index + 1, destino, disease]));
  for (const t of dayCases(day)) {
    const offset = t.id * 10;
    db.run('INSERT INTO viajantes VALUES (?, ?, ?, ?, ?, ?)', [t.id, t.nome, t.especie, t.origem, t.destino, t.historia]);
    if (t.reason !== 'identidade' || t.variant !== 2) {
      db.run('INSERT INTO documentos VALUES (?, ?, ?, ?, ?)', [
        offset, t.id, `K9-I${t.id}`, t.reason === 'identidade' && t.variant === 0 ? `${t.nome}e` : t.nome,
        t.reason === 'identidade' && t.variant === 1 ? expired : t.validity,
      ]);
    }
    if (t.reason !== 'visto' || t.variant !== 2) {
      db.run('INSERT INTO vistos VALUES (?, ?, ?, ?)', [offset, t.id,
        t.reason === 'visto' && t.variant === 0 ? 'Calisto' : t.destino,
        t.reason === 'visto' && t.variant === 1 ? expired : t.validity]);
    }
    if (t.reason !== 'biologia' || t.variant !== 2) {
      db.run('INSERT INTO analises_biologicas VALUES (?, ?, ?, ?)', [offset, t.id,
        t.reason === 'biologia' && t.variant === 0 ? 0 : 1,
        t.reason === 'biologia' && t.variant === 1 ? '2186-06-16' : expired]);
    }
    if (t.reason !== 'exame' || t.variant !== 2) {
      db.run('INSERT INTO exames VALUES (?, ?, ?, ?, ?, ?)', [offset, t.id, t.disease,
        t.reason === 'exame' && t.variant === 0 ? 'positivo' : 'negativo', expired,
        t.reason === 'exame' && t.variant === 1 ? expired : t.validity]);
    }
    const travel = t.reason === 'historico'
      ? ['Ceres', 'Vesta', 'Calisto', ...(t.variant ? ['Vesta'] : [])]
      : t.variant === 0 ? [] : [t.origem, t.destino, ...(t.variant === 2 ? [t.origem] : [])];
    travel.forEach((destino, index) =>
      db.run('INSERT INTO viagens VALUES (?, ?, ?, ?)', [offset + index, t.id, destino, '2186-06-10']));

    if (t.extraRecord) {
      db.run('INSERT INTO documentos VALUES (?, ?, ?, ?, ?)', [offset + 1, t.id, `K9-I${t.id}-ANT`, t.nome, '2186-01-01']);
      db.run('INSERT INTO vistos VALUES (?, ?, ?, ?)', [offset + 1, t.id, 'Calisto', '2186-01-01']);
    }
  }
  db.run('CREATE UNIQUE INDEX veredito_final_unico ON vereditos(viajante_id) WHERE confirmado=1');
}
