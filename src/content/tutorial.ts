export type TutorialStepId = 'banco-vazio' | 'criar-tabela' | 'cadastrar' | 'consultar' | 'relacionar';
export interface TutorialStep {
  id: TutorialStepId;
  title: string;
  concept: string;
  instruction: string;
  expected: string;
  exampleSql?: string;
}
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'banco-vazio', title: 'Confirmar que o banco está vazio', concept: 'Banco, tabelas e consultas',
    instruction: 'O SQLite mantém um catálogo interno chamado sqlite_schema. Ele já existe em todo banco. Use SELECT para ler a coluna name (nome de cada objeto) e WHERE para listar só os objetos do tipo table.',
    expected: 'Uma coluna chamada name ou nome e 0 linhas. Isso confirma que nenhuma tabela foi criada ainda.',
    exampleSql: "SELECT name FROM sqlite_schema\nWHERE type = 'table';",
  },
  {
    id: 'criar-tabela', title: 'Criar o cadastro de viajantes', concept: 'CREATE TABLE, tipos e chave primária',
    instruction: 'Use CREATE TABLE para criar viajantes. Declare id como INTEGER PRIMARY KEY. Declare nome, especie, origem, destino e historia como TEXT NOT NULL.',
    expected: 'Uma tabela chamada viajantes com exatamente seis colunas. Só id é chave primária. Os cinco campos de texto são obrigatórios.',
  },
  {
    id: 'cadastrar', title: 'Cadastrar os primeiros viajantes', concept: 'INSERT INTO e registros',
    instruction: 'Use INSERT INTO viajantes e VALUES para cadastrar Lia Azevedo, Oryn Tal e Suri Venn. Abra a ficha e use as setas para trocar de viajante. No campo historia, copie o parágrafo inteiro com o rótulo História da viagem.',
    expected: 'Três registros com ids 1, 2 e 3 e os dados de cada ficha. No SQL, escreva os ids como números e coloque os textos entre aspas simples.',
  },
  {
    id: 'consultar', title: 'Conferir todos os cadastros', concept: 'SELECT e resultados',
    instruction: 'Consulte os seis campos dos três viajantes cadastrados.',
    expected: 'Um único resultado completo com os seis campos e as três fichas. A ordem das colunas e das linhas pode variar.',
  },
  {
    id: 'relacionar', title: 'Preparar as próximas verificações', concept: 'Identificadores e relações',
    instruction: 'Consulte apenas id e nome dos três viajantes. Nos próximos turnos, o campo viajante_id vinculará cada documento, visto ou exame ao viajante correspondente.',
    expected: 'Um resultado completo com duas colunas: id e nome, para os três viajantes. Não crie as tabelas futuras nesta tarefa.',
  },
];

export const GLOSSARY = [
  { field: 'id', meaning: 'Identificador inteiro e chave primária do viajante.' },
  { field: 'nome', meaning: 'Nome usado no cadastro e na conferência de identidade.' },
  { field: 'especie', meaning: 'Espécie fictícia; orienta verificações biológicas futuras.' },
  { field: 'origem', meaning: 'Planeta ou lua de onde o viajante veio.' },
  { field: 'destino', meaning: 'Local de entrada solicitado pelo viajante.' },
  { field: 'historia', meaning: 'Parágrafo completo identificado como História da viagem na ficha.' },
  { field: 'viajante_id', meaning: 'Chave estrangeira: liga um documento, visto ou exame ao id de um viajante.' },
  { field: 'numero / nome_registrado', meaning: 'Número único e nome escrito no documento de identidade.' },
  { field: 'validade / data', meaning: 'Datas em texto ISO; validade indica até quando algo pode ser usado e data indica quando ocorreu.' },
  { field: 'vistos.destino', meaning: 'Destino autorizado pelo visto; deve corresponder ao destino solicitado.' },
  { field: 'compativel', meaning: 'Resultado da análise biológica para as condições do destino.' },
  { field: 'doenca / resultado', meaning: 'Doença fictícia investigada e resultado de um exame infeccioso.' },
  { field: 'viagens.destino / viagens.data', meaning: 'Local e data de cada viagem anterior; pode haver várias por viajante.' },
  { field: 'restricoes.tipo / descricao', meaning: 'Categoria e explicação de uma regra de entrada por destino.' },
  { field: 'aprovado / motivo', meaning: 'Veredito e código da justificativa, introduzidos no nível médio.' },
  { field: 'registrado_em / confirmado', meaning: 'Momento do registro do veredito e indicação de que ele foi finalizado.' },
];
