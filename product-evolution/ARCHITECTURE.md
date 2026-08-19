# Product Evolution — Arquitetura Técnica

## 1. Arquitetura atual relevante

O projeto `hub` hoje concentra a **Presentation Engine** em `index.html`, com dados em `PRODUCT_EVOLUTION_DATA` e `SEASON_CONFIG`. A camada `deliveryHistory` já existe como placeholder preparado para GitHub, mas **não há pipeline de extração**.

Esta implementação adiciona um módulo **separado** em `product-evolution/`, consumível por:

- CLI local (`npm run product-history:scan`)
- importação de arquivo (`npm run product-history:import`)
- futuros adapters (Presentation Engine, Technology Hub, Season Map)

## 2. Onde a capacidade fica

```text
hub/
├── index.html                    # Consumer (futuro via adapter)
├── config/
│   └── product-history.config.json
├── data/
│   └── product-evolution/
│       └── product-history.json  # Artefato gerado
└── product-evolution/
    ├── ARCHITECTURE.md
    ├── history-overview.html     # Preview interno V1
    └── src/
        ├── cli.js
        ├── index.js              # Orquestrador do pipeline
        ├── config.js
        ├── providers/            # HistoryProvider
        ├── git/                  # Comandos Git locais
        ├── pipeline/             # Normalização, clustering, sugestões
        ├── adapters/             # Season adapter (stub V1)
        └── utils/
```

## 3. HistoryProvider

Interface comum para todas as fontes:

```text
HistoryProvider
├── validate()      → { ok, errors[], warnings[] }
├── extract()       → RawHistoryPayload
└── getMetadata()   → sourceMetadata
```

Implementações V1:

| Provider | Descrição |
|----------|-----------|
| `LocalGitProvider` | Scan de repositório Git local via CLI |
| `FileImportProvider` | Importa `product-history.json` existente |

Futuro: `GitHubProvider`, `GitHubEnterpriseProvider`.

## 4. Comandos Git necessários

| Comando | Uso |
|---------|-----|
| `git rev-parse --git-dir` | Validar repositório |
| `git rev-parse HEAD` | HEAD atual |
| `git remote -v` | URL remota |
| `git branch --show-current` | Branch atual |
| `git symbolic-ref refs/remotes/origin/HEAD` | Default branch |
| `git branch -a` | Branches |
| `git tag -l` | Tags |
| `git log --format=... --numstat` | Commits + arquivos |
| `git shortlog -sn` | Contributors |
| `git rev-list --count HEAD` | Total commits |

Sem GitHub CLI, sem API, sem internet.

## 5. Schema proposto (`product-history.json`)

```text
productHistory
├── schemaVersion
├── sourceMetadata      # proveniência (local-git, path, head, extractedAt)
├── repository          # metadados do repo
├── extraction          # stats do scan, warnings, lastScannedSha
├── summary             # período, activity by month/contributor/module
├── contributors[]
├── tags[]
├── commits[]           # evidência normalizada (sem conteúdo de código)
├── clusters[]          # agrupamentos técnicos heurísticos
├── suggestedEvents[]   # possíveis product events (não oficiais)
├── capabilities
│   ├── confirmed[]     # validados por humano (vazio na V1)
│   └── suggested[]     # espelho de suggestedEvents tipados
└── reviewQueue[]       # fila para validação humana
```

Cada commit inclui: sha, autor, data, subject, body (opcional), isMerge, parents, files[], classification, confidence.

## 6. Estratégia para arquivos modificados

- Extraído via `git log --numstat` (additions, deletions, path, status inferido).
- **Não** armazenamos conteúdo de arquivos, diffs ou blobs.
- Paths ignorados via `ignorePatterns` (lock files, build output, vendor).
- Módulo inferido pelo prefixo de path (`src/projects` → `src/projects`).

## 7. Estratégia para merge commits

- `isMerge = parents.length > 1`
- Métricas de **atividade** usam commits não-merge para evitar double-count.
- Merge commits permanecem no histórico como evidência de integração.
- Summary reporta `mergeCommits` e `nonMergeCommits` separadamente.

## 8. Estratégia de clustering (V1)

Heurísticas auditáveis:

1. Agrupar por **janela temporal** (14 dias configurável).
2. Dentro da janela, agrupar por **módulo dominante** (path prefix mais alterado).
3. Refinar por **scope Conventional Commits** quando presente.
4. Clusters com ≥ `minCommitsForSuggestion` geram `suggestedEvents`.

Não é clustering ML — cada regra é rastreável no JSON (`cluster.signals[]`).

## 9. Evitar métricas enganosas

- Label explícito: **Engineering Activity**, nunca "produtividade".
- Commit count ≠ valor de produto.
- Inferências têm `confidence: high|medium|low`.
- Status `needs-human-review` quando contexto insuficiente.
- Mensagem de commit ≠ título de slide.

## 10. Integração futura com Presentation Engine

```text
product-history.json
        ↓
SeasonAdapter (product-evolution/src/adapters/season-adapter.js)
        ↓
deliveryHistory + grandsPrix (modelo normalizado)
        ↓
index.html / PRODUCT_EVOLUTION_DATA
```

A apresentação **nunca** lê `git log` diretamente.

## 11. Expansão GitHub Enterprise

`sourceMetadata.sourceType` distingue fontes. Campos reservados:

- `pullRequests[]`, `issues[]`, `releases[]` no schema (vazios na V1).
- `GitHubProvider` implementará `HistoryProvider` e enriquecerá commits existentes.

## 12. Riscos técnicos e de segurança

| Risco | Mitigação |
|-------|-----------|
| Exfiltração de código | Apenas metadata Git; sem blobs/diffs |
| Secrets em commits | Ignorar `.env`; não exportar conteúdo |
| Emails em views públicas | `privacy.maskEmails` |
| Repos grandes | `maxCommits`, scan incremental futuro (`lastScannedSha`) |
| Mensagens enganosas | confidence + human validation |
| Restrições corporativas API | V1 100% local/offline |

## Pipeline V1

```text
SOURCE (Local Git)
  ↓
EXTRACTION (git log + numstat)
  ↓
NORMALIZATION (commits, contributors, tags)
  ↓
INTERPRETATION (classify + cluster + suggest)
  ↓
HUMAN VALIDATION (reviewQueue — modelo pronto, UI futura)
  ↓
PRODUCT MEMORY (product-history.json)
  ↓
CONSUMERS (overview, presentation adapter, hub)
```
