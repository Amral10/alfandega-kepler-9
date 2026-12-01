export type TutorialStepId = 'banco-vazio' | 'criar-tabela' | 'cadastrar' | 'consultar' | 'relacionar';
export interface TutorialStep {
  id: TutorialStepId;
  title: string;
  concept: string;
  instruction: string;
  expected: string;
}
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 'banco-vazio', title: 'Conferir o sistema vazio', concept: 'Banco, tabelas e consultas',
    instruction: 'Seu sistema começa sem tabelas. Um banco organiza tabelas; cada tabela reúne registros em linhas e campos em colunas. Consulte o catálogo sqlite_schema, que descreve a estrutura do SQLite. Ele existe mesmo em um banco vazio.',
    expected: 'Uma consulta ao catálogo com a coluna name, sem nenhuma linha: ainda não existe tabela de usuário.',
  },
  {
    id: 'criar-tabela', title: 'Criar o cadastro de viajantes', concept: 'CREATE TABLE, tipos e chave primária',
    instruction: 'Crie viajantes com seis campos: id, nome, especie, origem, destino e historia. INTEGER guarda números inteiros e TEXT guarda texto. PRIMARY KEY identifica cada viajante sem repetição. NOT NULL torna os cinco campos de texto obrigatórios.',
    expected: 'Uma tabela real chamada viajantes, com id inteiro como única chave primária e os cinco campos de texto obrigatórios.',
  },
  {
    id: 'cadastrar', title: 'Cadastrar os primeiros viajantes', concept: 'INSERT INTO e registros',
    instruction: 'Cadastre Lia Azevedo, Oryn Tal e Suri Venn com os dados das fichas da missão. INSERT INTO escolhe a tabela e as colunas; VALUES informa os valores na mesma ordem. Textos ficam entre aspas simples. Cada linha é um registro diferente.',
    expected: 'Exatamente três registros, com os seis campos iguais às fichas e ids 1, 2 e 3.',
  },
  {
    id: 'consultar', title: 'Conferir todos os cadastros', concept: 'SELECT e resultados',
    instruction: 'Consulte os seis campos dos três viajantes. SELECT escolhe colunas, FROM escolhe a tabela e * significa todas as colunas. Agora confira o que o banco devolve: criar dados não substitui consultá-los.',
    expected: 'Um único resultado completo com os seis campos e as três fichas. A ordem das colunas e das linhas pode variar.',
  },
  {
    id: 'relacionar', title: 'Preparar as próximas verificações', concept: 'Identificadores e relações',
    instruction: 'Consulte apenas id e nome dos três viajantes. Em documentos, vistos, analises_biologicas, exames e viagens, viajante_id apontará para viajantes.id: essa é uma chave estrangeira. Um viajante poderá ter vários exames ou vistos. Conheça esses campos no glossário; as tabelas complementares serão adicionadas no próximo nível.',
    expected: 'Um resultado completo com duas colunas: id e nome, para os três viajantes. Não crie as tabelas futuras nesta tarefa.',
  },
];

export const GLOSSARY = [
  { field: 'id', meaning: 'Identificador inteiro e chave primária do viajante.' },
  { field: 'nome', meaning: 'Nome usado no cadastro e na conferência de identidade.' },
  { field: 'especie', meaning: 'Espécie fictícia; orienta verificações biológicas futuras.' },
  { field: 'origem', meaning: 'Planeta ou lua de onde o viajante veio.' },
  { field: 'destino', meaning: 'Local de entrada solicitado pelo viajante.' },
  { field: 'historia', meaning: 'Contexto narrativo e motivo da viagem, em texto.' },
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
