import type { InfiniteDay } from './infinite';
import type { Traveler } from '../game/types';

const characters: Record<string, [string, string, string]> = {
  'Lia Azevedo': ['lia', 'amostra', 'A equipe dos observatórios precisa de ajuda com os sensores sob o gelo.'],
  'Oryn Tal': ['oryn', 'carga', 'Trouxe sementes da minha lua para montar uma estufa na colônia.'],
  'Suri Venn': ['suri', 'mapa', 'Quero achar os mapas que uma expedição deixou para trás.'],
  'Ivo Renn': ['ivo', 'mala', 'Chamaram minha equipe para consertar uma antena de comunicações.'],
  'Nami Sol': ['nami', 'bolsa', 'Vou tocar no festival das cúpulas. É a primeira vez que levo esse repertório.'],
  'Tess Aru': ['tess', 'amostra', 'Vou estudar as ligas das forjas. A equipe já preparou minha bancada.'],
  'Borin Kael': ['borin', 'amostra', 'Quero comparar as amostras daquela mina com as do laboratório.'],
  'Cira Lys': ['cira', 'bolsa', 'Tenho correspondência para entregar depois da próxima escala.'],
  'Daren Vox': ['daren', 'carga', 'Vim para uma manutenção. Minhas ferramentas chegaram no cargueiro.'],
  'Fenn Ori': ['fenn', 'capacete', 'A equipe de navegação me espera para testar a rota de chegada.'],
};
const infiniteProfiles: [string, string][] = [
  ['capacete', 'A nave tem uma escala técnica antes de voltar à rota.'],
  ['carga', 'A equipe me chamou para um serviço de manutenção programado.'],
  ['mapa', 'Quero conferir mapas de rotas antigas no arquivo local.'],
  ['mala', 'Vou apresentar meu trabalho num congresso da colônia.'],
  ['capacete', 'Preciso entregar a nave à equipe de pesquisa.'],
  ['bolsa', 'Tenho uma remessa de correspondência para a central orbital.'],
  ['amostra', 'Marquei uma visita ao laboratório de minerais.'],
  ['mala', 'Me apresento no festival assim que a equipe de som estiver pronta.'],
  ['amostra', 'Quero visitar a estufa experimental e ver as novas mudas.'],
  ['carga', 'Minha agenda registra uma escala para manutenção.'],
  ['mala', 'Vou participar de uma feira gastronômica. Tenho uma receita nova para testar.'],
  ['bolsa', 'Reservei uma mesa na exposição comercial.'],
];
const greetings = ['Bom turno, fiscal.', 'Olá! Posso me aproximar?', 'Boa chegada à estação.'];
const expandedGreetings = [...greetings, 'Com licença, fiscal.', 'Saudações da tripulação.', 'Olá, meus dados estão à disposição.'];
const accessories = ['amostra', 'bolsa', 'capacete', 'carga', 'mala', 'mapa'];
const lights = ['mint', 'amber', 'lilac'] as const;

export function presentTraveler(traveler: Traveler & { portrait?: string }, day?: InfiniteDay) {
  const [portrait, accessory, purpose] = characters[traveler.nome] ?? ['oryn', 'mala', traveler.historia];
  const index = traveler.portrait?.startsWith('infinito-') ? Number(traveler.portrait.slice(9)) - 1 : -1;
  const profile = infiniteProfiles[index];
  const variation = day ? (day.seed + traveler.id + day.day) % lights.length : traveler.id % lights.length;
  const expanded = day?.version === 2;
  const presentation = day ? (day.seed ^ Math.imul(day.day + traveler.id, 2654435761)) >>> 0 : 0;
  return {
    portrait: traveler.portrait ?? portrait,
    accessory: expanded ? accessories[presentation % accessories.length] : profile ? variation === 0 ? 'mala' : profile[0] : accessory,
    light: lights[variation],
    greeting: expanded ? expandedGreetings[(presentation >>> 8) % expandedGreetings.length] : greetings[variation],
    purpose: expanded ? traveler.historia : profile?.[1] ?? purpose,
    route: `Embarquei em ${traveler.origem}. Daqui eu sigo para ${traveler.destino}.`,
  };
}
