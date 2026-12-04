# Moji Next: instrucoes para agentes

Considere `odd/rules/RULES.md` como a fonte oficial das regras do sistema.
Este repositorio e o fork Moji Next: siga tambem `odd/rules/FORK.md`, que prevalece sobre `odd/rules/RULES.md` no que diz respeito a identidade, creditos, versao e sincronizacao com o upstream.

## Mapa do repositorio

- `odd/rules/`: as regras do sistema (`RULES.md`, `FORK.md` e `DESIGN.md`, cada um com versao em espanhol `_es`).
- `odd/specs/`: especificacoes de comportamento atuais, uma por capacidade (`odd/specs/<capacidade>/spec.md`).
- `odd/changes/`: mudancas em andamento, no mesmo formato de `odd/changes/archive/` (historico arquivado).
- `odd/tasks/`: documentos de feature, com specs e log da mudanca.
- `.agents/skills/`: skills no formato Agent Skills (`<nome>/SKILL.md`), lidas automaticamente por qualquer agente que siga o padrao.

Codigo da aplicacao: `src/` (renderer), `electron/` (main e preload), `scripts/`, `build/`. Os comandos reais do projeto estao em `README.md` e em `odd/rules/RULES.md`.
