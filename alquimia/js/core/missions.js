/* Missões opcionais que guiam a progressão. Sempre há até 3 ativas, na ordem da lista. */
(function (EG) {
  'use strict';
  function inCats(cats) { return function (g) { var n = 0; g.ownedIds().forEach(function (id) { if (cats.indexOf(g.db.el[id].cat) >= 0 && EG.STARTING.indexOf(id) < 0) n++; }); return n; }; }
  function anyOf(ids) { return function (g) { return ids.some(function (id) { return g.has(id); }) ? 1 : 0; }; }
  function M(id, name, desc, goal, fn, coins, xp) { return { id: id, name: name, desc: desc, goal: goal, fn: fn, coins: coins, xp: xp }; }

  var LIST = [
    M('nat5', 'Forças da Natureza', 'Descubra 5 elementos de água, fogo, terra, ar ou clima.', 5, inCats(['agua', 'fogo', 'terra', 'ar', 'clima']), 15, 30),
    M('energia', 'Fonte de Energia', 'Desenvolva uma fonte de energia.', 1, anyOf(['energia']), 10, 20),
    M('ceu', 'Olhe para Cima', 'Descubra o Céu.', 1, anyOf(['ceu']), 10, 20),
    M('tempo', 'O Fluxo do Tempo', 'Descubra o Tempo.', 1, anyOf(['tempo']), 25, 50),
    M('vida', 'Centelha da Vida', 'Descubra a Vida.', 1, anyOf(['vida']), 25, 50),
    M('planta', 'Raízes', 'Faça brotar uma planta.', 1, anyOf(['planta']), 15, 30),
    M('animal', 'Primeiro Animal', 'Crie seu primeiro animal.', 1, inCats(['terrestres', 'aquaticos', 'aves']), 20, 40),
    M('plantas10', 'Jardineiro', 'Descubra 10 plantas.', 10, inCats(['plantas']), 30, 60),
    M('animais15', 'Zoólogo', 'Descubra 15 animais.', 15, inCats(['terrestres', 'aquaticos', 'aves']), 40, 80),
    M('humano', 'Despertar', 'Descubra o Humano.', 1, anyOf(['humano']), 40, 80),
    M('ferramenta', 'Engenhosidade', 'Crie uma ferramenta.', 1, anyOf(['ferramenta']), 20, 40),
    M('comida5', 'Banquete', 'Descubra 5 alimentos.', 5, inCats(['alimentos']), 25, 50),
    M('casa', 'Lar', 'Construa uma casa.', 1, anyOf(['casa']), 25, 50),
    M('metal', 'Metalurgia', 'Descubra como produzir metal.', 1, anyOf(['cobre', 'ferro']), 30, 60),
    M('cidade', 'Fundação', 'Desenvolva uma cidade.', 1, anyOf(['cidade']), 40, 80),
    M('comercio', 'Mercador', 'Estabeleça o comércio.', 1, anyOf(['comercio']), 30, 60),
    M('roda', 'Em Movimento', 'Invente a roda.', 1, anyOf(['roda']), 20, 40),
    M('transporte3', 'Viajante', 'Descubra 3 meios de transporte.', 3, inCats(['transportes']), 40, 80),
    M('maquina', 'Revolução Industrial', 'Construa uma máquina a vapor.', 1, anyOf(['maquinavapor']), 50, 100),
    M('eletricidade', 'Faça-se a Luz', 'Domine a eletricidade.', 1, anyOf(['eletricidade']), 50, 100),
    M('computador', 'Era Digital', 'Descubra uma tecnologia avançada: o computador.', 1, anyOf(['computador']), 60, 120),
    M('internet', 'Conectados', 'Crie a internet.', 1, anyOf(['internet']), 60, 120),
    M('ia', 'Mente Artificial', 'Crie a Inteligência Artificial.', 1, anyOf(['ia']), 80, 160),
    M('foguete', 'Rumo às Estrelas', 'Construa um foguete.', 1, anyOf(['foguete']), 70, 140),
    M('planeta', 'Novos Mundos', 'Descubra 3 planetas do Sistema Solar.', 3, function (g) { return ['mercurio', 'venus', 'marte', 'jupiter', 'saturno', 'urano', 'netuno', 'planetaterra'].filter(function (i) { return g.has(i); }).length; }, 70, 140),
    M('magia', 'Além da Ciência', 'Descubra a Magia.', 1, anyOf(['magia']), 60, 120),
    M('mito5', 'Contador de Lendas', 'Descubra 5 criaturas ou lugares míticos.', 5, inCats(['mitologia']), 70, 140),
    M('secreto3', 'Guardião de Segredos', 'Encontre 3 elementos secretos.', 3, inCats(['secreto']), 100, 200),
    M('universo', 'Cosmos', 'Descubra o Universo.', 1, anyOf(['universo']), 120, 240),
    M('mestre', 'O Último Segredo', 'Torne-se o Mestre Elemental.', 1, anyOf(['mestre']), 300, 600)
  ];

  EG.Missions = {
    list: LIST,
    progress: function (game, m) { return Math.min(m.goal, m.fn(game)); },
    active: function (game) {
      var s = game.state; return LIST.filter(function (m) { return !s.missions[m.id]; }).slice(0, 3);
    },
    check: function (game) {
      var s = game.state, done = [];
      // Só as missões ativas podem ser concluídas, mas as seguintes avançam em cascata
      var guard = 0;
      while (guard++ < LIST.length) {
        var act = this.active(game), any = false;
        for (var i = 0; i < act.length; i++) {
          var m = act[i];
          if (m.fn(game) >= m.goal) {
            s.missions[m.id] = game.now(); done.push(m); any = true;
            game.emit('mission', m); game.addCoins(m.coins, 'missão'); game.addXP(m.xp);
          }
        }
        if (!any) break;
      }
      return done;
    }
  };
})(window.EG);
