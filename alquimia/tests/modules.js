/* Lista única de scripts do jogo, na ordem de carregamento (usada pelos testes). */
const fs = require('fs'), path = require('path');
const dataDir = path.join(__dirname, '..', 'js', 'data');
const data = fs.readdirSync(dataDir).filter(f => /^(era\d+|extras)\.js$/.test(f)).sort().map(f => 'js/data/' + f);
module.exports = ['js/data/categories.js', ...data, 'js/core/db.js', 'js/core/engine.js', 'js/core/progression.js',
  'js/core/achievements.js', 'js/core/missions.js', 'js/core/hints.js', 'js/core/challenges.js', 'js/core/save.js'];
