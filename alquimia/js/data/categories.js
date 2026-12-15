/* ELEMENTAL GOD — categorias, eras e registro de dados.
 * Os arquivos eraN.js chamam EG.DATA.add(era, texto).
 * Linha:  id|Nome|emoji|categoria|receitas|descrição
 *  - receitas: "a+b;c+d" (ordem dos ingredientes não importa)
 *  - id com prefixo "!" = descoberta lendária (efeito especial)
 *  - categoria "secreto" = elemento oculto na enciclopédia até ser descoberto */
var EG = window.EG = window.EG || {};
EG.DATA = {
  categories: {
    fund:        { name: 'Elementos Fundamentais',        color: '#f5d37a', icon: '✦' },
    agua:        { name: 'Água e Fenômenos Aquáticos',    color: '#3fa7f0', icon: '💧' },
    fogo:        { name: 'Fogo e Energia',                color: '#ff7a3d', icon: '🔥' },
    terra:       { name: 'Terra e Minerais',              color: '#b08a5a', icon: '🪨' },
    ar:          { name: 'Ar e Atmosfera',                color: '#9fd8f2', icon: '💨' },
    clima:       { name: 'Clima e Fenômenos Naturais',    color: '#5fb8d8', icon: '⛈️' },
    plantas:     { name: 'Plantas e Vegetação',           color: '#62c25a', icon: '🌿' },
    terrestres:  { name: 'Animais Terrestres',            color: '#d9923f', icon: '🐾' },
    aquaticos:   { name: 'Animais Aquáticos',             color: '#2fb5c4', icon: '🐟' },
    aves:        { name: 'Aves e Insetos',                color: '#c9b03a', icon: '🐦' },
    humanos:     { name: 'Seres Humanos',                 color: '#ec7a9a', icon: '🧑' },
    corpo:       { name: 'Corpo Humano e Biologia',       color: '#e0556b', icon: '🫀' },
    alimentos:   { name: 'Alimentos e Agricultura',       color: '#f2b33d', icon: '🍞' },
    materiais:   { name: 'Materiais e Metais',            color: '#9aa4b1', icon: '🔩' },
    quimica:     { name: 'Química',                       color: '#36d0b0', icon: '🧪' },
    construcoes: { name: 'Construções e Arquitetura',     color: '#c47a52', icon: '🏛️' },
    ferramentas: { name: 'Ferramentas e Máquinas',        color: '#8c96a8', icon: '🔨' },
    tecnologia:  { name: 'Eletricidade e Tecnologia',     color: '#5b8cff', icon: '💡' },
    transportes: { name: 'Transportes',                   color: '#ff6b5b', icon: '🚗' },
    sociedade:   { name: 'Sociedade e Civilização',       color: '#e06a4f', icon: '🏛' },
    economia:    { name: 'Economia e Comércio',           color: '#d4af37', icon: '🪙' },
    ciencia:     { name: 'Ciência',                       color: '#45c7e8', icon: '🔬' },
    espaco:      { name: 'Espaço e Astronomia',           color: '#7b6cf6', icon: '🪐' },
    fisica:      { name: 'Universo e Física',             color: '#a77bff', icon: '⚛️' },
    mitologia:   { name: 'Mitologia e Fantasia',          color: '#d05ad8', icon: '🐉' },
    abstrato:    { name: 'Conceitos Abstratos',           color: '#b3b8d6', icon: '💭' },
    secreto:     { name: 'Secretos e Especiais',          color: '#ffd700', icon: '🗝️' }
  },
  eras: [
    { n: 1, name: 'Origens',                    desc: 'Os quatro elementos despertam e moldam o mundo primitivo.' },
    { n: 2, name: 'Natureza',                   desc: 'Minerais, clima e ecossistemas cobrem o planeta.' },
    { n: 3, name: 'Vida',                       desc: 'Organismos surgem, evoluem e povoam terra, mar e céu.' },
    { n: 4, name: 'Civilização',                desc: 'Agricultura, ferramentas, cidades e comércio.' },
    { n: 5, name: 'Desenvolvimento',            desc: 'Metalurgia, máquinas, transportes e engenharia.' },
    { n: 6, name: 'Revolução Tecnológica',      desc: 'Eletricidade, computadores, internet e inteligência artificial.' },
    { n: 7, name: 'Ciência e Universo',         desc: 'Física, astronomia e exploração espacial.' },
    { n: 8, name: 'Descobertas Extraordinárias', desc: 'Conceitos profundos, fantasia e segredos do cosmos.' }
  ],
  chunks: [],
  add: function (era, text) { this.chunks.push({ era: era, text: text }); }
};
