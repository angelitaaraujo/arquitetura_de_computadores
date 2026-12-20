# Repositório arquitetura_de_computadores

Site didático de Arquitetura de Computadores. HTML + CSS + JS puro, publicado no
GitHub Pages a partir da raiz da branch `main`. Sem build, sem npm, sem framework.
Todo caminho é relativo.

## Mapa das pastas

- `index.html` — página inicial.
- `animacoes/` — uma página autônoma por animação, mais `animacoes/index.html`.
- `praticas/` — práticas de aula (páginas autônomas), mais `praticas/index.html`.
- `riscv/` — seção de consulta sobre a ISA RISC-V (registradores etc.), mais `riscv/index.html`. Mesmo padrão de tela das animações; Voltar leva a `riscv/index.html`.
- `css/basecoat.css`, `css/styles.css` — base copiada do site de Sistemas Operacionais (não editar).
- `css/animacoes.css` — estilos compartilhados das animações (cores do modelo de slides “Quadrados”).
- `js/tema.js` — tema claro/escuro, som (Web Audio, `AC.som`), zoom de 50% a 150% e “sem movimento”.
- `index_files/` — logotipo.

## Animação nova

- Arquivo novo em `animacoes/<slug>.html`, copiando o `<head>`, o cabeçalho e o rodapé de uma animação existente.
- CSS específico em `<style>` na própria página; o que for comum vai para `css/animacoes.css`.
- JavaScript no fim do `<body>`, numa IIFE com `'use strict'`.
- Cabeçalho `futuristic-header` (título com emoji + `brand-badge` da aula) e, à direita: ← Voltar (para o índice da pasta), 🔊 Som, zoom − 🔍 + de 50% a 150% em passos de 25% (clicar em 🔍 volta a 100%) e 🌓 Tema. Copiar de uma página existente.
- Som: usar `AC.som` (passo, certo, errado, fim, tique...) nos eventos da página; nunca som contínuo.
- Toda animação e prática tem `<details class="theory-details">` (sempre COLAPSADO, sem `open`) com "📖 Teoria em resumo" (cartões `theory-card`), logo após a barra de preferências, como nos jogos do site de SO.
- Adicionar o cartão em `animacoes/index.html` (e em destaque no `index.html`, se for o caso).

## Regras de acessibilidade (turma com TEA, TDAH e AEE)

- TODA página nova carrega no `<head>` `css/acessibilidade.css` e `<script src="…/js/acessibilidade.js" defer>`: eles põem o widget VLibras (Libras, gov.br), o link "Ir para o conteúdo" e o botão 🧩 Modo simples (classe `html.modo-simples`; marque com `data-avancado` o que deve sumir nele; escreva uma frase curta com ícone em `<p class="so-simples">` logo após o subtítulo, que só aparece nele; dica que precisa ficar: `data-essencial`).

- Nada avança sozinho sem a pessoa pedir; sempre ter “um passo” e “recomeçar”.
- Teclado: setas e Page Up/Down; foco visível; `aria-live` na explicação.
- Respeitar `html.sem-movimento` e `prefers-reduced-motion`.
- Não depender só de cor (forma ou texto junto).
- Sem som contínuo, sem pisca-pisca contínuo; o som sempre pode ser desligado.

## Conteúdo

- ISA da disciplina: RISC-V RV32I. Conferir fatos e codificações antes de publicar.
- Não publicar material de avaliação nem gabaritos neste repositório (ele é público).

## Navegação comum (js/tema.js)
- `tema.js` injeta em toda página: "← Voltar" (history.back; sem histórico segue o link da pasta) e "🏠 Início" (index da disciplina). Nos index.html (`.site-header`) também injeta o zoom − 🔍 +. O cabeçalho acompanha o zoom só 25% da variação.
- Páginas novas: manter `.futuristic-header` com `.control-group` e um primeiro `a.btn-icon` "← Voltar" apontando para o índice da pasta.
