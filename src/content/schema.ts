export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;
CREATE TABLE viajantes (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  especie TEXT NOT NULL,
  origem TEXT NOT NULL,
  destino TEXT NOT NULL,
  historia TEXT NOT NULL
);
CREATE TABLE documentos (
  id INTEGER PRIMARY KEY,
  viajante_id INTEGER NOT NULL REFERENCES viajantes(id),
  numero TEXT NOT NULL UNIQUE,
  nome_registrado TEXT NOT NULL,
  validade TEXT NOT NULL
);
CREATE TABLE vistos (
  id INTEGER PRIMARY KEY,
  viajante_id INTEGER NOT NULL REFERENCES viajantes(id),
  destino TEXT NOT NULL,
  validade TEXT NOT NULL
);
CREATE TABLE analises_biologicas (
  id INTEGER PRIMARY KEY,
  viajante_id INTEGER NOT NULL REFERENCES viajantes(id),
  compativel INTEGER NOT NULL CHECK(compativel IN (0, 1)),
  data TEXT NOT NULL
);
CREATE TABLE exames (
  id INTEGER PRIMARY KEY,
  viajante_id INTEGER NOT NULL REFERENCES viajantes(id),
  doenca TEXT NOT NULL,
  resultado TEXT NOT NULL CHECK(resultado IN ('negativo', 'positivo')),
  data TEXT NOT NULL,
  validade TEXT NOT NULL
);
CREATE TABLE viagens (
  id INTEGER PRIMARY KEY,
  viajante_id INTEGER NOT NULL REFERENCES viajantes(id),
  destino TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE TABLE restricoes (
  id INTEGER PRIMARY KEY,
  destino TEXT NOT NULL,
  tipo TEXT NOT NULL,
  descricao TEXT NOT NULL
);
CREATE TABLE vereditos (
  id INTEGER PRIMARY KEY,
  viajante_id INTEGER NOT NULL REFERENCES viajantes(id),
  aprovado INTEGER NOT NULL CHECK(aprovado IN (0, 1)),
  motivo TEXT NOT NULL CHECK(motivo IN ('regular', 'identidade', 'visto', 'biologia', 'exame', 'historico')),
  registrado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  confirmado INTEGER NOT NULL DEFAULT 0 CHECK(confirmado IN (0, 1))
);
`;

interface TableReference {
  name: string;
  columns: readonly [string, 'INTEGER' | 'TEXT'][];
  travelerReference?: true;
}

export const TABLES: readonly TableReference[] = [
  { name: 'viajantes', columns: [['id', 'INTEGER'], ['nome', 'TEXT'], ['especie', 'TEXT'], ['origem', 'TEXT'], ['destino', 'TEXT'], ['historia', 'TEXT']] },
  { name: 'documentos', travelerReference: true, columns: [['id', 'INTEGER'], ['viajante_id', 'INTEGER'], ['numero', 'TEXT'], ['nome_registrado', 'TEXT'], ['validade', 'TEXT']] },
  { name: 'vistos', travelerReference: true, columns: [['id', 'INTEGER'], ['viajante_id', 'INTEGER'], ['destino', 'TEXT'], ['validade', 'TEXT']] },
  { name: 'analises_biologicas', travelerReference: true, columns: [['id', 'INTEGER'], ['viajante_id', 'INTEGER'], ['compativel', 'INTEGER'], ['data', 'TEXT']] },
  { name: 'exames', travelerReference: true, columns: [['id', 'INTEGER'], ['viajante_id', 'INTEGER'], ['doenca', 'TEXT'], ['resultado', 'TEXT'], ['data', 'TEXT'], ['validade', 'TEXT']] },
  { name: 'viagens', travelerReference: true, columns: [['id', 'INTEGER'], ['viajante_id', 'INTEGER'], ['destino', 'TEXT'], ['data', 'TEXT']] },
  { name: 'restricoes', columns: [['id', 'INTEGER'], ['destino', 'TEXT'], ['tipo', 'TEXT'], ['descricao', 'TEXT']] },
  { name: 'vereditos', travelerReference: true, columns: [['id', 'INTEGER'], ['viajante_id', 'INTEGER'], ['aprovado', 'INTEGER'], ['motivo', 'TEXT'], ['registrado_em', 'TEXT'], ['confirmado', 'INTEGER']] },
];
