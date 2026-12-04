# forcedotcom/sf-skills (trecho adaptado)

Origem: https://github.com/forcedotcom/sf-skills, commit `c2e980810ad2b03082d81ad0f7499a262816b84f`
(2026-12-04). Copyright Salesforce, Inc., licença Apache 2.0 (`LICENSE.txt` nesta pasta).

## O que foi trazido

| Skill na esteira | Origem | Quem usa |
|---|---|---|
| `.claude/skills/agentforce-test/` | `skills/agentforce-test` | verificador, qa |
| `.claude/skills/agentforce-architecture-analyze/` | `skills/agentforce-architecture-analyze` (sem `scripts/tests/`) | recon, arquiteto |
| `.claude/skills/dx-code-analyzer-run/` | `skills/dx-code-analyzer-run` | builder-declarativo, dev-apex, verificador |
| `.claude/skills/platform-permission-set-generate/` | `skills/platform-permission-set-generate` e `skills/agentforce-generate/references/agent-access-guide.md` | builder-declarativo, dev-apex |

## O que mudou em relação à origem

- Em cada `SKILL.md`, um bloco no topo diz a origem, que o `CLAUDE.md` vale acima da skill, e
  como a esteira a usa.
- `agentforce-test`: onde a origem pede confirmação para seguir em org de produção, a skill
  agora manda parar, sem exceção (`SKILL.md` e `references/action-execution.md`). O cuidado
  com DML aponta para a skill `dados-de-teste`. Os exemplos de relatório trocam
  `Org: production` por `sbx-<client>-qa`, e a tabela de nota de segurança fala em
  homologação em vez de deploy em produção.
- `agentforce-architecture-analyze`: sem os testes do próprio script (`scripts/tests/`).
- `platform-permission-set-generate`: ganhou `references/agent-access-guide.md`, copiado da
  skill `agentforce-generate` do mesmo repositório (acesso a agente por `<agentAccesses>`).

## Para atualizar

Compare a pasta da origem num commit novo com a daqui, reaplique as mudanças acima e troque
o commit neste arquivo e no bloco de cada `SKILL.md`. O repositório avisa que skills mudam de
nome e de estrutura entre versões.
