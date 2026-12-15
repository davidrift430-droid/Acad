# Elemental God

Jogo de alquimia e descoberta, original, 100% offline, sem anúncios, sem energia/recarga e sem microtransações.
Combine os 4 elementos fundamentais (Água, Fogo, Terra, Ar) e reconstrua o universo: **1009 elementos**, **1037 receitas**, 27 categorias e 8 eras.

## Como jogar

- **Abrir direto:** dê dois cliques em `index.html` (funciona via `file://`, sem instalar nada).
- **Servidor local (recomendado, ativa modo app/PWA offline):**
  ```bash
  cd alquimia
  python3 -m http.server 8000
  # abra http://localhost:8000
  ```
- No celular, sirva pela rede local ou hospede a pasta em qualquer servidor estático; use "Adicionar à tela inicial" para instalar.

### Como jogar
- A mesa começa com **Água, Fogo, Terra e Ar**. **Arraste um elemento sobre outro** para combiná-los.
- **Toque** num elemento da gaveta (embaixo, no celular; à direita, no computador) para trazê-lo à mesa, ou **arraste-o direto** sobre uma peça.
  No celular, deslize para os lados para rolar a gaveta e puxe o elemento para cima para arrastá-lo.
- Também dá para tocar em duas peças da mesa, uma depois da outra.
- **Segure** (ou clique com o botão direito) para ver o elemento na enciclopédia. Arraste uma peça de volta para a gaveta para tirá-la da mesa; 🧹 limpa tudo.
- Os botões redondos da gaveta são os **grupos** (só aparecem os que você já tem); 🔍 pesquisa. 💡 dá dicas; ☰ abre missões, enciclopédia, receitas, conquistas, desafios, estatísticas e ajustes.

## Recursos

- Área de criação com cartões, efeito de proximidade, fusão animada, partículas e revelações especiais (raro, épico, lendário, secreto).
- Inventário com pesquisa (ignora acentos), filtros por categoria/favoritos/novos, ordenação (recentes, A–Z, raridade, categoria) e grade/lista.
- Enciclopédia com página de cada elemento, receitas desconhecidas ocultas (`???`), o que ele cria, % por categoria e árvore de combinações.
- Livro de receitas, histórico, estatísticas (tempo de jogo, tentativas inválidas, categoria favorita…).
- Dicas em 3 níveis (tema → um ingrediente → receita), pagas com dicas grátis ou moedas do jogo. Nunca revelam algo indisponível.
- Conquistas com medalhas, níveis/títulos, XP, moedas, missões com recompensas, 20 elementos secretos e 37 lendários.
- Modo desafio (90 s / 10 tentativas), descoberta do dia e modo livre (sem missões/metas).
- Música ambiente e efeitos sonoros gerados no próprio navegador (WebAudio, sem arquivos de terceiros), volumes separados e mudo.
- Salvamento automático (LocalStorage + espelho em IndexedDB), backups automáticos diários e manuais, exportar/importar com verificação de integridade, recuperação automática e confirmação antes de reiniciar.
- Funciona offline (service worker), responsivo para celular, tablet e computador, opção de reduzir animações.

## Estrutura

```
index.html            página única
css/style.css         visual
js/data/              banco de elementos (categories.js, era1..8.js, extras.js)
js/core/              lógica sem DOM: db, engine, progression, achievements, missions, hints, challenges, save
js/ui/                interface: util, audio, fx, board, inventory, panels, app
sw.js, manifest       modo offline/PWA
tests/                testes automatizados
```

## Testes

```bash
cd alquimia
node tests/run-tests.js        # 35 testes do núcleo: integridade do banco, receitas, eras, conquistas, dicas, salvar/restaurar…
node tests/dbcheck.js          # estatísticas do banco (contagens por era, categoria e raridade)
python3 -m http.server 8765 &  # depois:
node tests/ui-test.js http://localhost:8765/index.html [pasta-de-capturas]   # 38 testes de interface (Playwright, inclusive toque real)
```

O teste de integridade garante: nenhum elemento inalcançável, nenhum ingrediente inexistente, nenhuma receita duplicada, nenhum ciclo que impeça a descoberta e que todas as categorias e eras existem. `ui-test.js` precisa do pacote `playwright` com Chromium.

## Adicionar elementos

Cada linha em `js/data/eraN.js` segue o formato:

```
id|Nome|emoji|categoria|ingrediente1+ingrediente2;outroA+outroB|Descrição curta.
```

- Prefixo `!` no id marca um elemento **lendário**; a categoria `secreto` o oculta até ser descoberto.
- Receitas independem da ordem (`a+b` = `b+a`). Execute `node tests/run-tests.js` depois de editar: ele aponta duplicatas e elementos inalcançáveis.
