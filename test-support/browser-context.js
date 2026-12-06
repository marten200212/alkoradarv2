'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

/** Load the same dependencies as index.html into an isolated test context. */
function loadBrowserModules(context) {
  for (const file of ['drink-category.js', 'ui.js', 'catalog-model.js']) {
    const source = fs.readFileSync(path.join(__dirname, '..', 'public', file), 'utf8');
    vm.runInContext(source, context, { filename: file });
  }
}

module.exports = { loadBrowserModules };
