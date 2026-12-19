# Arquitetura de Computadores — animações e ferramentas de apoio

Site da disciplina de Arquitetura de Computadores (Bacharelado em Ciência da Computação, IFC Campus Videira),
publicado em <https://angelitaaraujo.github.io/arquitetura_de_computadores/>.

HTML, CSS e JavaScript puros. Sem build, sem dependências. Para ver localmente, abra `index.html` no navegador.

## Conteúdo

| Página | Aula | O que mostra |
|---|---|---|
| `animacoes/camadas-abstracao.html` | 1 | As 10 camadas, da Aplicação à Física; a ISA como contrato |
| `animacoes/gargalo-von-neumann.html` | 2 | CPU esperando o barramento; cache como bancada da cozinha |
| `animacoes/memoria-por-dentro.html` | 3 | Memória por dentro: endereços, sizeof, alinhamento, endianness, ponteiros e vetores (8/16/32/64 bits) |
| `riscv/registradores.html` | RISC-V | Registradores x0–x31: nomes ABI, funções, preservação, exemplos e perguntas |
| `riscv/buscar-usar-guardar.html` | RISC-V | Animação curta: estoque[2] − 1 vira lw → addi → sw |
| `riscv/busca-de-instrucoes.html` | RISC-V | Busca de instruções: PC, memória de instruções, somador PC + 4 e valores nos fios (mouse, foco e toque). |
| `riscv/decodificador.html` | RISC-V | Decodificador: cola hexa, binário ou assembly, o estudante tenta o tipo (R, I, S, B, U, J) e vê os campos. Lógica em `js/rv32i.js`. |
| `riscv/datapath.html` | RISC-V | Datapath monociclo (figura do livro, blocos do VIDE), um tipo de instrução por vez; tipos R, I, S, B, U e J (add, sub, and, or, addi, lw, sw, beq, lui, auipc, jal). U e J usam extensões ao datapath do livro, desenhadas em traço-ponto. Desenho e passos em `js/datapath.js` (novo tipo = nova entrada em `TIPOS`). |
| `riscv/pc-caminho.html` | RISC-V | O PC escolhe o caminho: Um if em assembly: o PC segue para PC + 4 ou salta. |
| `riscv/laco-passo-a-passo.html` | RISC-V | Laço passo a passo: Um for somando um vetor, com o contador de voltas. |
| `riscv/montar-beq.html` | RISC-V | Montar o beq: A distância do desvio espalhada pelos campos do formato B. |
| `riscv/chamar-e-voltar.html` | RISC-V | Chamar e voltar: O jal guarda o ra e o ret volta ao ponto certo. |
| `riscv/pilha-sobe-e-desce.html` | RISC-V | A pilha sobe e desce: O sp e os quadros de pilha durante soma(3). |
| `praticas/memoria-de-papel.html` | 3 | Prática em dupla: complemento de 2, little-endian, endereços de vetor |

## Acessibilidade

Todas as páginas têm o **VLibras** (tradutor para Libras do governo federal, botão azul no canto), o link “Ir para o conteúdo” e o botão **🧩 Modo simples** (menos itens, botões maiores, teoria escondida). Código em `js/acessibilidade.js` e `css/acessibilidade.css`.

Todas as animações avançam só quando a pessoa pede, funcionam pelo teclado
(setas, Page Up/Down para passador de slides), têm “sem movimento”, zoom de 50% a 150% (− e +) e som que pode ser desligado,
e não dependem só da cor (instrução = quadrado, dado = círculo).
