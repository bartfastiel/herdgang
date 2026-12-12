import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from '../../src/recipe/format.ts';
import { groupTags } from '../../src/recipe/tags.ts';
import { durationsIn, fitsTime, fmtMinutes, LONG, timeLine, totalMinutes } from '../../src/recipe/time.ts';

const recipe = (head: string) => parse(`# X\n${head}\n\nRühren.\n`);

test('total time: the header counts, otherwise an estimate from „Zeit“', () => {
  assert.equal(totalMinutes(recipe('Gesamtzeit: 1 h 50 min').recipe), 110);
  assert.equal(totalMinutes(recipe('Zeit: 30 min Arbeit, 3 h gesamt\nGesamtzeit: 200 min').recipe), 200);
  assert.equal(totalMinutes(recipe('Zeit: 30 min Arbeit, 2 h 30 min gesamt (plus Einweichen)').recipe), 150);
  assert.equal(totalMinutes(recipe('Zeit: 30 min Arbeit, 1 h 30 min Gehen, 35 min Backen').recipe), 155);
  assert.equal(totalMinutes(recipe('Zeit: 45 min').recipe), 45);
  assert.equal(totalMinutes(recipe('Ergibt: 4 Stück').recipe), undefined);
  assert.ok(recipe('Gesamtzeit: lange').errors.some((e) => /Gesamtzeit/.test(e.message)));
  assert.ok(recipe('Ergibt: 4 Stück').warnings.some((e) => /Gesamtzeit/.test(e.message)));
  assert.equal(durationsIn('20 min Arbeit, 2–3 Tage Trocknen'), 2900);
  assert.equal(durationsIn('über Nacht'), 600);
});

test('time as text, without two totals that contradict each other', () => {
  assert.equal(fmtMinutes(45), '45 min');
  assert.equal(fmtMinutes(60), '1 h');
  assert.equal(fmtMinutes(110), '1 h 50 min');
  assert.equal(fmtMinutes(242), '4 h');
  assert.equal(fmtMinutes(1855), '1 Tag 7 h');
  assert.equal(timeLine(recipe('Zeit: 30 min Arbeit, 3 h gesamt\nGesamtzeit: 185 min').recipe), '3 h bis zum Essen, davon 30 min Arbeit');
  assert.equal(timeLine(recipe('Zeit: 30 min\nGesamtzeit: 35 min').recipe), '35 min bis zum Essen');
  assert.equal(timeLine(recipe('Zeit: 30 min Arbeit, 3 h gesamt').recipe), '30 min Arbeit, 3 h gesamt');
});

test('time filter: up to a limit, or explicitly long', () => {
  assert.ok(fitsTime(30, 30));
  assert.ok(!fitsTime(31, 30));
  assert.ok(fitsTime(undefined, 0));
  assert.ok(!fitsTime(undefined, 30));
  assert.ok(fitsTime(LONG + 1, LONG + 1));
  assert.ok(!fitsTime(LONG, LONG + 1));
});

test('tags by group, unknown ones last', () => {
  const g = groupTags(new Map([['Süß', 3], ['Suppe', 1], ['Bayern', 2], ['Hauptgericht', 5]]));
  assert.deepEqual(g.map((x) => x.tags), [['Hauptgericht', 'Suppe'], ['Süß'], ['Bayern']]);
  assert.equal(g[2].title, 'Weitere');
});
