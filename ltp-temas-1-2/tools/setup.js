// Prepara el motor en node: fuentes + lienzo de @napi-rs/canvas.
const path = require('path');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const Engine = require('../src/engine.js');
const build = require('../src/film.js');
const F = path.join(__dirname, '..', 'fonts');
for (const [f, n] of [['STIXTwoText-Regular.otf', 'Stix'], ['STIXTwoText-Italic.otf', 'Stix'], ['STIXTwoText-Bold.otf', 'Stix'], ['STIXTwoText-BoldItalic.otf', 'Stix'],
  ['STIXTwoMath-Regular.otf', 'StixMath'], ['AdwaitaSans-Regular.ttf', 'Sans'], ['AdwaitaSans-Italic.ttf', 'Sans'], ['SourceCodePro-Regular.otf', 'Mono'], ['SourceCodePro-Semibold.otf', 'Mono']]) GlobalFonts.registerFromPath(path.join(F, f), n);
Engine.init(createCanvas);
function durations() { try { delete require.cache[require.resolve('../src/duraciones.js')]; return require('../src/duraciones.js'); } catch (e) { return {}; } }
function words() { try { delete require.cache[require.resolve('../src/palabras.js')]; return require('../src/palabras.js'); } catch (e) { return {}; } }
module.exports = { Engine, createCanvas, film: () => build(Engine, durations(), words()) };
