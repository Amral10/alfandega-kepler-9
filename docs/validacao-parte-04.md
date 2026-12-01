# Validação da Parte 4 — Nível avançado

Validação em 17/11/2026 por testes, TypeScript, build e navegador local. Nenhuma publicação externa foi feita.

![Nível avançado concluído](nivel-avancado-concluido.jpg)

`tests/advanced.test.ts` cobre o percurso atual de quatro casos com até 60 pontos: exames de Borin, agregações biológicas de Cira, identidade de Daren e vistos/agregações de Fenn. Os objetivos INNER JOIN, GROUP BY, COUNT, SUM, AVG, MIN, MAX e HAVING continuam presentes. Consultas equivalentes continuam aceitas, e checkpoints não podem cruzar médio e avançado; o histórico confirmado continua protegido.

Na validação desta redução, os testes automatizados e o build foram executados em 30/11/2026. O percurso de quatro investigações, dados e limite de 60 pontos está coberto por testes; a conferência visual no navegador ainda está pendente. Os fluxos do fácil e médio continuam cobertos pelo conjunto de testes existente. A campanha em sequência e a persistência serão novamente conferidas na Parte 5.

Na atualização de 30/11/2026, as seis tarefas foram reorganizadas em dificuldade crescente. `npm.cmd test` passou com 77 testes e `npm.cmd run build` concluiu TypeScript e build de produção. A interface dessa atualização não foi conferida novamente no navegador.

Não houve avaliação de dificuldade com jogadores nem teste em aparelho físico. As durações continuam preliminares. O progresso ainda é apenas em memória nesta etapa.
