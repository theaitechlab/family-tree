/* run: node tests/relation.test.mjs */
import assert from 'node:assert/strict';
import { setPeople } from '../js/view.js';
import { relation, steps } from '../js/relation.js';

const p = (id, g, parents = [], spouses = []) => ({ id, name: id, g, parents, spouses });
setPeople([
  p('gpa', 'm', [], ['gma']), p('gma', 'f', [], ['gpa']),
  p('dad', 'm', ['gpa', 'gma'], ['mum']), p('mum', 'f', [], ['dad']), p('unc', 'm', ['gpa', 'gma'], ['aunt']), p('aunt', 'f', [], ['unc']),
  p('me', 'm', ['dad', 'mum'], ['wife']), p('sis', 'f', ['dad', 'mum']), p('cuz', 'f', ['unc', 'aunt']),
  p('wife', 'f', ['wdad'], ['me']), p('wdad', 'm'), p('kid', 'f', ['me', 'wife'], ['kidh']), p('kidh', 'm', ['kidhd'], ['kid']), p('kidhd', 'm'),
  p('alone', 'm')
]);
const is = (b, text) => assert.equal(relation('me', b).text, text);
is('wife', 'wife is me’s wife.');
is('dad', 'dad is me’s father.');
is('gma', 'gma is me’s grandmother.');
is('unc', 'unc is me’s uncle (father’s brother).');
is('cuz', 'cuz is me’s first cousin (father’s brother’s daughter).');
is('wdad', 'wdad is me’s father-in-law (wife’s father).');
is('kidh', 'kidh is me’s son-in-law (daughter’s husband).');
is('kidhd', 'kidhd is me’s daughter’s husband’s father.');
is('aunt', 'aunt is the wife of me’s uncle, unc.');
is('alone', 'No connection is recorded between me and alone.');
assert.deepEqual(relation('me', 'cuz').path, ['me', 'dad', 'gpa', 'unc', 'cuz']);
const nums = (a, b) => steps(relation(a, b).path);
assert.deepEqual(nums('me', 'cuz'), [1, 2, 3, 2, 1]);   /* up, then down */
assert.deepEqual(nums('me', 'unc'), [1, 2, 3, 2]);
assert.deepEqual(nums('gpa', 'me'), [3, 2, 1]);         /* only down */
assert.deepEqual(nums('me', 'wife'), [1, 1]);
console.log('Relation checks passed.');
