# Meteo.

Site de página única (SPA) para consultar o estado do tempo de qualquer cidade, com galeria fotográfica e previsão das próximas 48 horas. Construído apenas com **HTML, CSS e JavaScript puro**, usando **Bootstrap 5**, **Chart.js**, a API do **OpenWeather** e a API pública da **Wikipédia/Wikimedia**.

> Não precisa de build, instalação de dependências nem framework. Basta abrir o site num servidor local.

---

## Funcionalidades

### Tempo atual
- Temperatura atual em graus Celsius.
- Ícone e descrição do estado do céu (em português, via `lang=pt`).
- Sensação térmica, humidade e velocidade do vento (convertida de m/s para km/h).
- Data e hora local da cidade, calculadas a partir do `timezone` devolvido pelo OpenWeather.

### Localização e pesquisa
- Ao carregar a página, tenta obter a localização do utilizador através da **Geolocation API** do navegador.
- Se a permissão for recusada, expirar ou falhar, carrega automaticamente a cidade padrão (**Porto**).
- Pesquisa de cidades por nome, através do botão ou da tecla **Enter**.
- Botão de geolocalização na navbar para voltar a usar a localização atual.
- Todas as secções são atualizadas em simultâneo, sem recarregar a página.

### Home
- Secção com `100vh` (e `100svh` em mobile) e imagem de fundo da cidade pesquisada.
- Overlay escuro em gradiente para garantir a legibilidade.
- Cartão com efeito *glassmorphism*, centrado, com os dados meteorológicos.
- Transição suave entre a imagem de fundo anterior e a nova (duas camadas com *crossfade*).

### Galeria
- Carrossel Bootstrap com **3 imagens** da cidade.
- Imagens obtidas da Wikipédia/Wikimedia através de:
  - `action=query&prop=pageimages` para a imagem principal;
  - `page/media-list` para imagens adicionais da página.
- Pesquisa primeiro na Wikipédia em português e, se necessário, na Wikipédia em inglês.
- Filtra mapas, bandeiras, brasões, logótipos e imagens SVG.
- Elimina duplicados (incluindo o mesmo ficheiro em tamanhos diferentes) e ignora imagens com menos de 800 px.
- Se forem encontradas menos de 3 imagens válidas, completa a galeria com imagens genéricas de cidade/paisagem do Unsplash.
- A primeira imagem da galeria é também usada como fundo da secção Home.

### Previsões
- Gráfico de linhas com **Chart.js**.
- Usa o endpoint `forecast` do OpenWeather, com `units=metric` e `lang=pt`.
- Mostra os primeiros **16 intervalos de 3 horas** — ou seja, as próximas 48 horas.
- Eixo temporal formatado em português (dia da semana + hora local da cidade).
- Tooltip com temperatura e descrição do estado do céu.
- Antes de desenhar um novo gráfico, a instância anterior é destruída com `.destroy()`, evitando gráficos sobrepostos.

### Tratamento de erros
- Alerta Bootstrap discreto e temporário para:
  - cidade não encontrada;
  - erros de rede;
  - chave de API inválida;
  - limite de pedidos excedido;
  - falha ao obter a previsão.
- Em caso de erro, os dados anteriores permanecem visíveis em vez de a página ficar vazia.
- A galeria tem sempre um *fallback* de imagens, mesmo que a Wikipédia falhe.

### Navegação e acessibilidade
- Navbar fixa com fundo translúcido ao fazer scroll.
- Links **Home**, **Galeria** e **Previsões** com *smooth scroll* e indicação da secção ativa (*scrollspy*).
- Barra de pesquisa centrada no desktop e integrada no menu em ecrãs menores.
- Atributos `aria-label`, texto alternativo nas imagens e suporte a `prefers-reduced-motion`.

---

## Estrutura do projeto

```text
Meteo./
├── index.html        → estrutura e conteúdo de todas as secções
├── style.css         → tema, layouts, animações e responsividade
├── script.js         → lógica da aplicação, APIs e gráfico
├── config.js         → chave local do OpenWeather (ignorado pelo Git)
├── config.example.js → modelo para criar o config.js
├── scripts/
│   └── build-config.js → gera o config.js durante o build da Vercel
├── vercel.json       → configuração do build e da pasta de saída
├── .gitignore        → impede o envio da chave e de ficheiros locais
└── README.md         → documentação do projeto
```

### `index.html`
- Navbar fixa (`fixed-top`) com o menu, a pesquisa e o botão de geolocalização.
- Contentor de alertas.
- `<header id="home">` com as duas camadas de fundo, o overlay e o cartão meteorológico.
- `<section id="galeria">` com o carrossel de 3 imagens.
- `<section id="previsoes">` com o cartão e o `<canvas>` do gráfico.
- Footer com créditos das APIs e bibliotecas.
- Carregamento do Bootstrap 5, Bootstrap Icons, Chart.js e Google Fonts através de CDN.
- Carregamento do `config.js` antes do `script.js`.

### `style.css`
- Variáveis globais de cor, tipografia e espaçamento.
- Estilos da navbar, da pesquisa, dos alertas, do cartão e das secções.
- Overlay e *crossfade* do fundo da Home.
- Estilização personalizada do carrossel, indicadores e controlos.
- Layout do gráfico e estados de carregamento.
- *Media queries* para tablet e telemóvel.
- Regras de acessibilidade para movimento reduzido.

### `script.js`
- Leitura da chave do OpenWeather a partir de `config.js`.
- Configuração das APIs, imagens de fallback e estado da aplicação.
- `loadCity()` — fluxo central que coordena todos os pedidos e atualizações.
- `locateUser()` — geolocalização com fallback.
- `renderCurrentWeather()` — preenche o cartão principal.
- `fetchWikipediaImages()` / `getCityImages()` — recolha, filtragem e fallback das imagens.
- `renderGallery()` / `applyHeroImage()` — atualização do carrossel e do fundo.
- `renderForecastChart()` / `clearForecastChart()` — criação e destruição do gráfico.
- `fetchJSON()` — pedidos HTTP com mensagens de erro traduzidas.
- Funções auxiliares de datas, países, capitalização e deduplicação de imagens.

---

## Fluxo da aplicação

```text
Localização automática  ou  Pesquisa do utilizador
                    │
                    ▼
               loadCity()
                    │
      ┌─────────────┼─────────────┐
      ▼             ▼             ▼
Tempo atual     Previsão      Imagens
OpenWeather    OpenWeather    Wikipédia
      │             │             │
      └─────────────┼─────────────┘
                    ▼
     renderCurrentWeather()
     renderForecastChart()
     renderGallery()
     applyHeroImage()
```

Cada carregamento recebe um `requestId`. Se o utilizador pesquisar outra cidade antes de o pedido anterior terminar, os resultados antigos são ignorados. Isto evita que uma resposta lenta substitua os dados de uma pesquisa mais recente.

### APIs utilizadas

| Serviço | Endpoint | Objetivo |
|---|---|---|
| OpenWeather | `data/2.5/weather` | Tempo atual |
| OpenWeather | `data/2.5/forecast` | Previsão de 5 dias / 3 horas |
| Wikipédia (PT/EN) | `w/api.php` + `pageimages` | Imagem principal da cidade |
| Wikipédia (PT/EN) | `api/rest_v1/page/media-list` | Imagens adicionais da cidade |
| Unsplash | `images.unsplash.com` | Fallback de paisagens/cidades |

Não é necessária qualquer chave para a Wikipédia/Wikimedia.

---

## Configuração inicial

Antes de abrir o site pela primeira vez, cria o ficheiro local com a chave do OpenWeather:

```powershell
Copy-Item config.example.js config.js
```

Depois abre `config.js` e substitui o valor de exemplo pela tua chave:

```js
window.OPENWEATHER_API_KEY = "A_TUA_CHAVE_OPENWEATHER";
```

O `index.html` carrega o `config.js` antes do `script.js`, e o `script.js` lê a chave através de `window.OPENWEATHER_API_KEY`.

> O `config.js` está no `.gitignore` e nunca é enviado para o GitHub. O `config.example.js` serve apenas como modelo.

---

## Como executar

O projeto não tem etapa de build. Como a geolocalização funciona melhor em `localhost` ou HTTPS, recomenda-se um servidor local:

```bash
# Opção 1 — com Node.js
npx serve .

# Opção 2 — com Python
python -m http.server 5173
```

Depois abrir `http://localhost:5173`.

Também é possível abrir `index.html` diretamente no navegador, embora a geolocalização possa ser bloqueada nesse contexto; nesse caso o site usa automaticamente o Porto.

---

## Deploy na Vercel

O projeto está preparado para ser publicado na Vercel sem colocar a chave no repositório.

O ficheiro `vercel.json` define:

- **Build Command:** `node scripts/build-config.js`
- **Output Directory:** `dist`

Durante o build, o script `scripts/build-config.js`:

1. Copia `index.html`, `style.css` e `script.js` para `dist/`.
2. Lê a variável de ambiente `OPENWEATHER_API_KEY`.
3. Gera `dist/config.js` com a chave.
4. Publica a pasta `dist/`.

### Configurar a chave na Vercel

No painel do projeto:

1. Abrir **Settings → Environment Variables**.
2. Criar a variável:
   - **Name:** `OPENWEATHER_API_KEY`
   - **Value:** a chave do OpenWeather
   - **Environments:** Production, Preview e Development
3. Guardar e fazer **Redeploy** (Deployments → ⋯ → Redeploy).

Sem essa variável, a Vercel publica o site, mas o `config.js` fica sem chave e o browser mostra o erro *“A chave da API do OpenWeather não é válida.”*.

A chave nunca é escrita no repositório: `config.js` é local e `dist/` é gerado apenas no build.

---

## Configuração da API key

A chave **não está guardada no repositório**. O `index.html` carrega primeiro o `config.js`, que define:

```js
window.OPENWEATHER_API_KEY = "A_TUA_CHAVE";
```

O `script.js` usa esse valor na constante `OPENWEATHER_API_KEY`. O ficheiro `config.js` está listado no `.gitignore`, por isso não é versionado.

Para usar outra conta, basta alterar o valor em `config.js`. A chave continua visível no lado do cliente — num projeto de produção deve ser restringida no painel do OpenWeather ou movida para um pequeno backend/proxy.

---

## Tecnologias

- **HTML5** semântico
- **CSS3** (variáveis, grid, flexbox, `backdrop-filter`, animações)
- **JavaScript** moderno (ES2020+, `async/await`, `fetch`, `Promise.allSettled`)
- **Bootstrap 5** — navbar, carrossel, alertas e utilitários
- **Bootstrap Icons**
- **Chart.js 4**
- **Google Fonts (Outfit)**
- **OpenWeather API**
- **Wikipédia / Wikimedia API**
- **Unsplash** (imagens de fallback)

---

## Estado do projeto

- [x] Layout responsivo de página única
- [x] Navbar fixa com smooth scroll e scrollspy
- [x] Pesquisa por botão e tecla Enter
- [x] Geolocalização com fallback para Porto
- [x] Tempo atual completo
- [x] Fundo dinâmico com crossfade
- [x] Galeria com 3 imagens da Wikipédia
- [x] Fallback de imagens
- [x] Gráfico de previsão de 48 horas
- [x] Atualização sem recarregar a página
- [x] Alertas de erro
- [x] Chave da API protegida fora do repositório
- [x] Verificação no browser em desktop e mobile

---

## Autor

**Rodrigo Araújo Matias**

- GitHub: [@Rodrimatias07](https://github.com/Rodrimatias07)
- Repositório: [Rodrimatias07/Meteo.](https://github.com/Rodrimatias07/Meteo.)

Projeto desenvolvido no âmbito da formação na **UPCA — Universidade**.
