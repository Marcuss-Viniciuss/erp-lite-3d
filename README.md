# ERP Lite 3D

ERP web para organizar uma operação de impressão 3D. Reúne pedidos, produtos e fichas técnicas (BOM), estoque de filamento, custos e expedição em um único painel.

O projeto importa relatórios CSV da Shopee, calcula os valores dos pedidos e ajuda a acompanhar o consumo de material. O CSV incluído no repositório usa **dados fictícios**.

## Funcionalidades

- Painel com faturamento, lucro, margem, pedidos pendentes e alertas de estoque.
- Importação de pedidos por arquivo CSV da Shopee.
- Cadastro de produtos e fichas técnicas com materiais e consumo em gramas.
- Cadastro de filamentos, custo por quilo, saldo e movimentações de estoque.
- Configuração de parâmetros de custos e taxas.
- Acompanhamento de pedidos e impressão de etiquetas de expedição em 100 × 150 mm.
- Interface adaptada para celular e computador, com tema claro e escuro.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Interface | React, Vite, Tailwind CSS, Recharts |
| API | Python, FastAPI, SQLAlchemy, Pandas |
| Banco de dados | PostgreSQL no Docker; SQLite disponível para execução local |
| Ambiente | Docker Compose |

## Executar com Docker

### Pré-requisitos

- Git
- Docker Desktop com Docker Compose habilitado

### Iniciar

Abra o PowerShell na pasta do projeto (a que contém `docker-compose.yml`) e execute:

```powershell
docker compose up -d --build
```

Para criar os filamentos e produtos de demonstração:

```powershell
docker compose exec backend python -m scripts.seed
```

O comando de demonstração pode ser repetido. Se já houver filamentos no banco, ele não os substitui.

Abra os endereços:

| Serviço | Endereço |
|---|---|
| ERP | http://localhost:5173 |
| Documentação da API | http://localhost:8000/docs |
| Verificação da API | http://localhost:8000/api/health |

Na página inicial, selecione **Importar CSV de pedidos** e escolha `samples/shopee_sample.csv`. O arquivo contém dados fictícios para experimentar o painel, os pedidos, o estoque e as etiquetas.

### Comandos úteis do Docker

```powershell
# Acompanhar os logs
docker compose logs -f backend frontend

# Parar os serviços sem apagar os dados do banco
docker compose down

# Iniciar os serviços novamente
docker compose up -d
```

O PostgreSQL mantém seus dados no volume `pgdata` do Docker. Evite `docker compose down -v` se quiser preservar esse banco.

## Executar sem Docker no Windows

É necessário ter Python e Node.js instalados. Abra dois terminais do PowerShell na pasta do projeto.

### Terminal 1: API

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python -m scripts.seed
uvicorn app.main:app --reload
```

O backend usa SQLite local por padrão nesse modo e cria `backend/erp.db`.

### Terminal 2: interface

```powershell
cd frontend
npm ci
npm run dev
```

Abra http://localhost:5173.

## Como os cálculos funcionam

- Taxas retidas são somadas uma vez por pedido, mesmo que o CSV tenha várias linhas de itens para esse pedido.
- O valor líquido usa o valor liberado informado no CSV; quando não estiver disponível, calcula uma estimativa com os valores da venda, descontos, taxas e frete do vendedor.
- O custo de produção combina o material definido na ficha técnica (BOM), o custo de insumos e a embalagem.
- Pedidos cancelados não consomem filamento. O reprocessamento de cancelamento pode registrar a devolução correspondente no estoque.
- Se um pedido tiver um SKU sem ficha técnica, ele pode ser importado, mas seu custo fica incompleto até configurar a BOM.

## Estrutura do projeto

```text
backend/
  app/                 API, modelos, validação e regras de negócio
  scripts/             carga de dados de demonstração
  tests/               testes de transformação e importação
frontend/
  src/pages/            telas do ERP
  src/components/       componentes compartilhados e etiqueta
  src/lib/              acesso à API e utilitários
samples/                CSV fictício e gerador de exemplo
.github/workflows/      automação de qualidade no GitHub Actions
docker-compose.yml      serviços de desenvolvimento
```

## Testes e compilação

```powershell
# Testes do backend
cd backend
pytest -q

# Compilar a interface
cd ..\frontend
npm ci
npm run build
```

## Publicar no GitHub

1. No GitHub, crie um repositório novo. Se já existe um README local, escolha não gerar outro README no site.
2. No PowerShell, entre na pasta do projeto e execute os comandos abaixo. Se você criou o repositório com outro nome, ajuste `erp-lite-3d` no endereço remoto.

```powershell
git init
git add .
git status --short
git commit -m "Publica ERP Lite 3D"
git branch -M main
git remote add origin https://github.com/marcuss-viniciuss/erp-lite-3d.git
git push -u origin main
```

Antes do `git commit`, confira a saída de `git status --short`. O `.gitignore` exclui dependências, caches, arquivos de banco `.db`, a pasta de compilação `dist` e o `.env` local. O arquivo `.env.example` é apenas um modelo de configuração. Não adicione CSVs reais com nomes, endereços ou outros dados de clientes.

## Limitações atuais

- O sistema não tem login nem separação de dados por usuário. Quem acessar a mesma instalação utiliza o mesmo banco de dados.
- O Docker Compose está preparado para desenvolvimento local; uma publicação pública exige configuração de produção, credenciais seguras, autenticação, HTTPS e política de backup.
- As tabelas são criadas ao iniciar a API; migrações de banco com Alembic ainda não foram configuradas.

## Privacidade

Relatórios reais de pedidos podem conter dados pessoais de clientes. O arquivo de demonstração `samples/shopee_sample.csv` é gerado com dados fictícios. Antes de enviar arquivos ao GitHub, verifique se não incluem dados de compradores, senhas, tokens ou outras informações privadas.
