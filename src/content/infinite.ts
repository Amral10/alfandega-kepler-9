import type { Database } from 'sql.js';
import type { Traveler, VerdictReason } from '../game/types';
import { SCHEMA_SQL } from './schema';

export const INFINITE_CASE_COUNT = 7;
export const INFINITE_DURATION_SECONDS = 600;
export const INFINITE_DATE = '2186-06-15';
export interface InfiniteDay { day: number; seed: number; version?: 2 }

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
const alternateStories = [
  ['Capitã convocada para rebocar uma sonda avariada.', 'Capitã em rota de treinamento com uma tripulação nova.'],
  ['Engenheira a caminho de uma vistoria nas docas.', 'Engenheira convidada para testar um elevador orbital.'],
  ['Cartógrafa encarregada de mapear crateras recentes.', 'Cartógrafa a caminho de uma oficina de navegação.'],
  ['Médico em visita a uma clínica de fronteira.', 'Médico convidado para treinar uma equipe de resgate.'],
  ['Piloto a caminho de uma prova de navegação.', 'Piloto contratado para transportar equipamento de mergulho.'],
  ['Mensageira com convites para uma cerimônia local.', 'Mensageira encarregada de entregar um diário de bordo.'],
  ['Mineralogista a caminho de uma escavação.', 'Mineralogista convidado para catalogar uma coleção de meteoritos.'],
  ['Músico a caminho de uma gravação na colônia.', 'Músico convidado para dar aulas numa escola orbital.'],
  ['Botânica convidada para catalogar plantas de uma cúpula.', 'Botânica a caminho de uma feira de mudas.'],
  ['Autômato enviado para calibrar um guindaste.', 'Autômato convidado para uma demonstração de robótica.'],
  ['Chef a caminho de um concurso culinário.', 'Chef convidado para montar o cardápio de uma estação.'],
  ['Comerciante a caminho de um leilão de antiguidades.', 'Comerciante em busca de fornecedores de componentes.'],
] as const;

const destinations = [
  ['Io', 'Febre de Íon'],
  ['Titã', 'Síndrome Nebular'],
  ['Europa', 'Resfriado de Plasma'],
  ['Ganímedes', 'Febre de Íon'],
  ['Marte', 'Síndrome Nebular'],
] as const;
const expandedDestinations = [
  ...destinations,
  ['Fobos', 'Névoa Prismática'],
  ['Tritão', 'Febre de Íon'],
  ['Reia', 'Síndrome Nebular'],
  ['Dione', 'Mal Estelar'],
  ['Oberon', 'Névoa Prismática'],
  ['Ariel', 'Resfriado de Plasma'],
  ['Hígia', 'Mal Estelar'],
] as const;
const additionalExams = new Map([
  ['Io', 'Névoa Prismática'], ['Titã', 'Mal Estelar'],
  ['Tritão', 'Resfriado de Plasma'], ['Oberon', 'Síndrome Nebular'],
]);
const firstNames = ['Ari', 'Bela', 'Dari', 'Eli', 'Iara', 'Kavi', 'Lumi', 'Maia', 'Neri', 'Ori', 'Riva', 'Soli', 'Tavi', 'Zuri'];
const lastNames = ['Avel', 'Doran', 'Hale', 'Kess', 'Lys', 'Miro', 'Nox', 'Ori', 'Renn', 'Sol', 'Tal', 'Venn', 'Yun', 'Zale'];
const expandedFirstNames = [...firstNames, 'Ayla', 'Cael', 'Eron', 'Íris', 'Juno', 'Lina', 'Miro', 'Nara', 'Ravi', 'Téo'];
const expandedLastNames = [...lastNames, 'Aru', 'Bex', 'Cairn', 'Dray', 'Kael', 'Luar', 'Maren', 'Olan', 'Vox', 'Wren'];
const validities = [INFINITE_DATE, '2186-07-16', '2187-02-08'];
const expandedValidities = [...validities, '2186-06-16', '2186-06-30', '2186-09-23', '2187-01-05'];
const irregularRoutes = [
  ['Ceres', 'Vesta', 'Calisto'],
  ['Marte', 'Europa', 'Io', 'Marte'],
  ['Vela', 'Hígia', 'Dione', 'Reia'],
  ['Oberon', 'Ariel', 'Tritão', 'Ariel', 'Oberon'],
] as const;
const failures = ['identidade', 'visto', 'biologia', 'exame', 'historico'] as const;
const expired = '2186-06-14';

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
  const expanded = day.version === 2;
  const names = shuffle(expanded ? expandedFirstNames : firstNames);
  const surnames = expanded ? expandedLastNames : lastNames;
  const routes = expanded ? expandedDestinations : destinations;
  const dates = expanded ? expandedValidities : validities;
  return reasons.map((reason, index) => {
    const portrait = portraits[index];
    const [especie, origem, historia] = profiles[portrait];
    const [destino, disease] = routes[random(routes.length)];
    const stories = [historia, ...alternateStories[portrait]];
    return {
      id: index + 1, nome: `${names[index]} ${surnames[random(surnames.length)]}`, especie, origem, destino,
      historia: expanded ? stories[random(stories.length)] : historia,
      portrait: `infinito-${portrait + 1}`, reason, variant: random(expanded && (reason === 'exame' || reason === 'historico') ? 4 : 3), disease,
      validity: dates[random(dates.length)], extraRecord: random(2) === 1,
    };
  });
}

export function infiniteTravelers(day: InfiniteDay): (Traveler & { portrait: string })[] {
  return dayCases(day).map(({ id, nome, especie, origem, destino, historia, portrait }) =>
    ({ id, nome, especie, origem, destino, historia, portrait }));
}

export function seedInfinite(db: Database, day: InfiniteDay): void {
  db.run(SCHEMA_SQL);
  const expanded = day.version === 2;
  const routes = expanded ? expandedDestinations : destinations;
  routes.forEach(([destino, disease], index) =>
    db.run("INSERT INTO restricoes VALUES (?, ?, 'exame', ?)", [index + 1, destino, disease]));
  if (expanded) {
    let id = routes.length;
    for (const [destino, disease] of additionalExams) {
      db.run("INSERT INTO restricoes VALUES (?, ?, 'exame', ?)", [++id, destino, disease]);
    }
  }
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
    const futureExam = t.reason === 'exame' && t.variant === 3;
    if (t.reason !== 'exame' || t.variant !== 2) {
      db.run('INSERT INTO exames VALUES (?, ?, ?, ?, ?, ?)', [offset, t.id, t.disease,
        t.reason === 'exame' && t.variant === 0 ? 'positivo' : 'negativo',
        futureExam ? '2186-06-16' : expired,
        t.reason === 'exame' && t.variant === 1 ? expired : futureExam ? '2186-06-30' : t.validity]);
    }
    const extraExam = expanded ? additionalExams.get(t.destino) : undefined;
    if (extraExam) {
      db.run('INSERT INTO exames VALUES (?, ?, ?, ?, ?, ?)', [
        offset + 1, t.id, extraExam, 'negativo', expired, t.validity,
      ]);
    }
    const irregularRoute = expanded ? irregularRoutes[t.variant] : ['Ceres', 'Vesta', 'Calisto', ...(t.variant ? ['Vesta'] : [])];
    const travel = t.reason === 'historico'
      ? irregularRoute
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
