# Moji Next: instrucciones para agentes

Considera `odd/rules/RULES.md` la fuente oficial de las reglas del sistema.
Este repositorio es el fork Moji Next: sigue también `odd/rules/FORK.md`, que prevalece sobre `odd/rules/RULES.md` en lo que respecta a identidad, créditos, versión y sincronización con el upstream.

## Mapa del repositorio

- `odd/rules/`: las reglas del sistema (`RULES.md`, `FORK.md` y `DESIGN.md`).
- `odd/specs/`: especificaciones de comportamiento actuales, una por capacidad (`odd/specs/<capacidad>/spec.md`).
- `odd/changes/`: cambios en curso, con el mismo formato que `odd/changes/archive/` (historial archivado).
- `odd/tasks/`: documentos de funcionalidad, con specs y registro del cambio.
- `.agents/skills/`: skills en formato Agent Skills (`<nombre>/SKILL.md`), que lee automáticamente cualquier agente que siga el estándar.

Código de la aplicación: `src/` (renderer), `electron/` (main y preload), `scripts/`, `build/`. Los comandos reales del proyecto están en `README.md` y en `odd/rules/RULES.md`.
