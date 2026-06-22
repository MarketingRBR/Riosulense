# 🔥 Desafio Rio Sulense — Quiz Gamificado

Plataforma de treinamento gamificada para vendedores, representantes, promotores e
balconistas testarem seus conhecimentos sobre a marca **Rio Sulense** e seus produtos.

100% client-side: HTML5 + CSS3 + JavaScript puro. **Sem backend, sem banco de dados,
sem frameworks.** Funciona apenas abrindo o `index.html` ou publicando no GitHub Pages.

---

## 📁 Estrutura de arquivos

```
├── index.html          → Estrutura das telas (início, quiz, resultado, modais)
├── style.css           → Identidade visual Rio Sulense (laranja/branco), responsivo
├── script.js           → Toda a lógica: CSV, timer, pontuação, ranking, PDF, admin
├── perguntas.csv       → Banco de 20 perguntas (editável)
├── README.md           → Este arquivo
├── sons/                → (reservado — os efeitos sonoros atuais são gerados via
│                          Web Audio API direto no script.js, não exigem arquivos)
├── imagens/
│   ├── logo_orange.png  → Logo Rio Sulense laranja (fundo transparente)
│   └── logo_white.png   → Logo Rio Sulense branco (fundo transparente)
└── assets/               → (reservado para uso futuro)
```

---

## ▶️ Como usar

1. **Publicar no GitHub Pages**: suba a pasta inteira para um repositório e ative o
   GitHub Pages na branch principal. Acesse a URL gerada — pronto.
2. **Uso local**: dê duplo clique em `index.html` (alguns navegadores podem bloquear
   o `fetch()` do CSV em `file://` — nesse caso, abra com um servidor local simples,
   ex.: `python3 -m http.server` na pasta do projeto, ou utilize a extensão
   "Live Server" do VS Code).
3. **Acesso pelo celular**: na tela inicial, clique em **"📱 Acessar pelo celular"**
   para gerar um QR Code com o link da página atual.

---

## ✏️ Editando as perguntas

Edite o arquivo `perguntas.csv` com qualquer editor de planilhas (Excel, Google
Sheets, LibreOffice) ou editor de texto. Formato das colunas (separador `;`):

```
Pergunta;A;B;C;D;Correta;Explicação;Categoria;Nível
```

- **Correta**: deve conter exatamente `A`, `B`, `C` ou `D`.
- **Categoria**: livre (ex.: Treinamento, Produto, Situação de Venda).
- **Nível**: livre (ex.: Fácil, Médio, Difícil).
- Se algum texto contiver `;`, envolva o campo em aspas duplas `"..."`.

O sistema embaralha automaticamente a ordem das perguntas e das alternativas, e
seleciona até 20 perguntas aleatórias do arquivo a cada nova tentativa.

> 💡 Você também pode importar um novo CSV em tempo real, sem editar arquivos,
> pelo **Modo Administrador** (veja abaixo).

---

## ⚙️ Modo Administrador

Acesso oculto, sem necessidade de senha (uso interno da equipe):

- **Clique 5 vezes rapidamente** no canto inferior direito da tela (área invisível); ou
- **Atalho de teclado**: `Ctrl + Shift + A`

Dentro do painel é possível:

| Aba | Função |
|---|---|
| **Perguntas** | Visualizar todas as perguntas carregadas, categoria, nível e resposta correta |
| **Importar CSV** | Carregar um novo arquivo de perguntas sem precisar editar o projeto |
| **Resultados** | Baixar todos os resultados de participantes (CSV/Excel) registrados neste navegador |
| **Ranking** | Apagar o ranking salvo neste navegador |

> ⚠️ Os dados (resultados e ranking) são salvos no `localStorage` do navegador do
> próprio participante/dispositivo — não há sincronização entre dispositivos
> diferentes, pois o projeto não usa backend nem banco de dados.

---

## 🎮 Mecânica do quiz

- 20 perguntas selecionadas aleatoriamente do CSV, com alternativas embaralhadas.
- 60 segundos por pergunta, com cronômetro circular animado.
- Aos últimos 10 segundos, o cronômetro fica vermelho e emite um aviso sonoro.
- Tempo esgotado = resposta incorreta, avança automaticamente.
- Pontuação: 100 pontos por acerto + bônus de velocidade de até 50 pontos.
- Ao final, classificação conforme o percentual de acertos:

| Percentual | Classificação |
|---|---|
| 95–100% | 🏆 Lenda Rio Sulense |
| 90–94% | 🥇 Especialista Rio Sulense |
| 80–89% | 🥈 Consultor Premium |
| 70–79% | 🥉 Consultor |
| < 70% | 📘 Continue treinando |

- A partir de 80% de aproveitamento, libera-se o botão **Gerar Certificado PDF**.
- O Top 20 de pontuações é salvo localmente e exibido no ranking.

---

## 🔊 Sons

Os efeitos sonoros (acerto, erro, contagem regressiva, fim do desafio) são
**sintetizados via Web Audio API** diretamente no `script.js` — não exigem arquivos
de áudio externos, o que mantém o projeto leve e 100% autocontido. O botão no canto
superior direito ativa/desativa todos os sons.

Caso prefira usar arquivos de áudio reais no futuro, basta colocar os arquivos na
pasta `sons/` e trocar as chamadas do objeto `Sound` em `script.js` por
`new Audio('sons/arquivo.mp3').play()`.

---

## 📄 Certificado e QR Code

Para gerar o certificado em PDF e o QR Code, o projeto carrega dinamicamente (apenas
quando necessário) as bibliotecas **jsPDF** e **qrcodejs** via CDN
(`cdnjs.cloudflare.com`). É necessário ter conexão com a internet para usar essas
duas funções específicas — todo o restante do quiz funciona 100% offline.

---

## 🎨 Identidade visual

- Cor principal: laranja Rio Sulense (`#FF5A0A`)
- Tipografia: Poppins (títulos) + Inter (corpo de texto)
- Ícones automotivos discretos no fundo (pistão, motor, engrenagem, chassi)
- Layout em cartões arredondados, com cronômetro circular como elemento de
  assinatura visual (inspirado na chama do logo RIO)

---

## 🛠️ Personalização rápida

| O que mudar | Onde |
|---|---|
| Cores da marca | Variáveis CSS no topo de `style.css` (`:root`) |
| Tempo por pergunta | `CONFIG.timePerQuestion` em `script.js` |
| Quantidade de perguntas por partida | `CONFIG.totalQuestions` em `script.js` |
| Pontuação | `CONFIG.scoreCorrect` / `CONFIG.scoreMaxSpeedBonus` em `script.js` |
| Textos da tela inicial | `index.html`, seção `#screen-start` |
| Logo | Substitua os arquivos em `imagens/logo_orange.png` e `logo_white.png` |

---

Desenvolvido para treinamento interno de equipes de vendas e promotores Rio Sulense.
