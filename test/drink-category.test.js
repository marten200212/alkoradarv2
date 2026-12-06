'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { correctedDrinkCategory: fix } = require('../public/drink-category');
const { parseProduct, cfg } = require('../collectors/other-import');
const vm = require('node:vm');
const { loadBrowserModules } = require('../test-support/browser-context');
const fs = require('node:fs');
const reported = [
  'Muu alk.jook Koff Lime&Vodka 5.5% 0.33L prk',
  'Muu alk.jook Mix Vodka Cactus&Green Apple 4% 0.33L pdl',
  'Muu alk.jook Mix Vodka&Watermelon 4% 0.33L pdl',
  'Muu alk.jook Mix Vodka&Wild Berry 4% 0.33L pdl',
];
test('all four reported mixed drinks are RTD, including existing vodka records', () => {
  for (const n of reported) assert.equal(fix(n, 'vodka'), 'rtd');
});
test('keep true spirits, ciders, alcohol-free and liqueurs in appropriate categories', () => {
  for (const [n, c] of [
    ['Viin Example Vodka 40% 700ml', 'vodka'],
    ['Gin 37.5% 700ml', 'gin'],
    ['Rum 40% 700ml', 'rum'],
    ['Whisky 40% 700ml', 'whisky'],
    ['Siider Apple 4.5% 330ml', 'cider'],
    ['Vodka liköör 20% 500ml', 'liqueur'],
    ['Alcohol-free gin cocktail 0.0% 330ml', 'free'],
    ['Õlu Example 4.0% 500ml', 'beer'],
    ['Pv Example 0.75L', 'wine'],
  ])
    assert.equal(fix(n, c), c);
});
test('other spirit-based RTDs do not land under base spirit', () => {
  for (const [n, c] of [
    ['Gin & tonic 5,5% 330ml', 'gin'],
    ['Rum & cola 5% 330ml', 'rum'],
    ['Whisky cocktail 8% 330ml', 'whisky'],
    ['Vodka watermelon 4% 330ml', 'vodka'],
  ])
    assert.equal(fix(n, c), 'rtd');
});
test('Coop collector assigns mixed drinks to RTD and preserves the price', () => {
  const s = cfg.find((s) => s.key === 'coop');
  const row = parseProduct(
    '<h1>' + reported[0].replace('&', '&amp;') + '</h1><p>1,65€</p><p>5,00€ / L</p>',
    'https://coophaapsalu.ee/toode/example-mixed-drink/',
    s
  );
  assert.equal(row?.category, 'rtd');
  assert.equal(row?.price, 1.65);
});
test('visible catalog corrects previously stored records without changing price or source', () => {
  const ctx = { URL };
  vm.createContext(ctx);
  loadBrowserModules(ctx);
  vm.runInContext(
    fs.readFileSync('public/app.js', 'utf8') +
      `\notherRows=[{id:'one',name:${JSON.stringify(reported[0])},category:'vodka',price:1.65,store:'Coop',city:'Haapsalu',link:'https://coophaapsalu.ee/toode/example-mixed-drink/'}];this.result=visible();this.original=otherRows[0];`,
    ctx
  );
  assert.equal(ctx.result.length, 1);
  assert.equal(ctx.result[0].category, 'rtd');
  assert.equal(ctx.result[0].price, 1.65);
  assert.equal(ctx.original.category, 'vodka');
  assert.equal(ctx.result[0].link, ctx.original.link);
});
const acrossSpirits = [
  ['Vodka & orange juice 12%', 'vodka'],
  ['Vodka kokteil 30%', 'vodka'],
  ['Gin & tonic 25%', 'gin'],
  ['Gin toonikuga 5,5%', 'gin'],
  ['Rumm koolaga 5%', 'rum'],
  ['Rum & Cola 30%', 'rum'],
  ['Whisky & Ginger Ale', 'whisky'],
  ['Jack Daniels & Coca-Cola 5%', 'whisky'],
  ['Tequila Sunrise 15%', 'tequila'],
  ['Tequila Margarita 28%', 'tequila'],
  ['Brandy Cocktail 32%', 'brandy'],
  ['Cognac & Soda 8%', 'brandy'],
  ['Cream liqueur ready-to-drink cocktail 12%', 'liqueur'],
  ['Muu alk.jook Mix Liköör 5%', 'liqueur'],
  ['Mojito 15%', 'rum'],
  ['Premixed cocktail 30%', 'gin'],
  ['Long drink 5%', 'vodka'],
  ['Gin 5%', 'gin'],
];
test('all seven hard-liquor categories exclude explicit mixed drinks even when ABV is high or absent', () => {
  for (const [n, c] of acrossSpirits) assert.equal(fix(n, c), 'rtd', n);
});
test('actual hard liquors and cocktail ingredient liqueurs stay in correct categories', () => {
  for (const [n, c] of [
    ['Lemon Vodka 37.5%', 'vodka'],
    ['Pink Gin 37.5%', 'gin'],
    ['Spiced Rum 35%', 'rum'],
    ['Honey Whisky 35%', 'whisky'],
    ['Tequila Blanco 38%', 'tequila'],
    ['Cognac VS 40%', 'brandy'],
    ['Kooreliköör 17%', 'liqueur'],
    ['Kokteililiköör 20%', 'liqueur'],
    ['Cocktail liqueur 20%', 'liqueur'],
    ['Amaretto liqueur 28%', 'liqueur'],
    ['Alcohol-free rum cocktail 0%', 'free'],
    ['Apple cider 5%', 'cider'],
  ])
    assert.equal(fix(n, c), c, n);
});
test('trusted product type can override a misleading spirit name without guessing', () => {
  assert.equal(fix('Brand X 330 ml', 'vodka', 'Alkohoolne kokteil'), 'rtd');
  assert.equal(fix('Brand X 700ml', 'gin', 'ready-to-drink'), 'rtd');
  assert.equal(fix('Unknown product 5%', 'whisky'), 'other');
  assert.equal(fix('Unidentified product 12%', 'brandy'), 'other');
  assert.equal(fix('Unidentified vodka drink 20%', 'vodka'), 'other');
  assert.equal(fix('Brand X 17%', 'liqueur', 'Kooreliköör'), 'liqueur');
});
test('mixed category stays stable when an imported row is classified again', () => {
  for (const [n, c] of acrossSpirits) {
    const result = fix(n, c);
    assert.equal(fix(n, result), result, n);
  }
});
test('existing records across every spirit category are recategorized in visible catalog', () => {
  const ctx = { URL };
  vm.createContext(ctx);
  loadBrowserModules(ctx);
  const rows = acrossSpirits.map(([name, category], i) => ({
    id: String(i),
    name,
    category,
    price: 2,
    store: 'Coop',
    city: 'Haapsalu',
    link: 'https://coophaapsalu.ee/toode/test-' + i + '/',
  }));
  vm.runInContext(
    fs.readFileSync('public/app.js', 'utf8') +
      `\notherRows=${JSON.stringify(rows)};this.result=visible();`,
    ctx
  );
  assert.equal(ctx.result.length, rows.length);
  assert.ok(ctx.result.every((r) => r.category === 'rtd' && r.price === 2));
});
