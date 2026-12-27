# Bingo 3D

Bingo de 75 bolas no navegador, com globo giratório em 3D para sortear os números na hora do jogo.

**Jogar agora:** https://kronobingo.vercel.app

![Bingo 3D com alguns números já sorteados](docs/bingo.png)

## O que faz

- Sorteia de 1 a 75 (B, I, N, G, O) com o globo girando e a bola saindo pela calha.
- Marca no painel tudo o que já saiu, mostra as últimas cinco bolas e quantas faltam.
- Sorteia pelo botão **GIRAR** ou pela barra de espaço.
- Guarda a partida no navegador: fechou ou recarregou, ela continua de onde parou.
- **Novo jogo** pede confirmação e devolve as bolas ao globo.
- Tem botão para ligar e desligar o som.
- Reduz as animações quando o sistema está configurado para isso.

## Como o sorteio funciona

A cada giro, o número é escolhido entre os que ainda não saíram, então não há repetição.
A escolha usa o gerador aleatório seguro do navegador (`crypto.getRandomValues`), descartando
a sobra do intervalo para que todos os números tenham a mesma chance. A animação só mostra o
resultado: a física das bolas não interfere no sorteio.

## Tecnologias

TypeScript, Vite, Three.js, GSAP e Vitest.

## Rodar no computador

É preciso ter o [Node.js](https://nodejs.org) instalado.

```bash
npm install
npm run dev
```

Depois, abra http://localhost:5175.

Outros comandos: `npm test` roda os testes e `npm run build` gera a versão de produção em `dist/`.

## Pastas

```
src/
  motor/        sorteio, partida salva e testes
  cena/         globo, bolas, física e confete em 3D
  ui/           painel, botões e anúncios acessíveis
  som/          efeitos sonoros
  contrato.ts   tipos que ligam as partes
  main.ts       junta tudo
docs/           imagem deste README
```
