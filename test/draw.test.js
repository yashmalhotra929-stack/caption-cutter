const test = require('node:test');
const assert = require('node:assert/strict');
const { captionAt, retime } = require('../draw.js');

test('finds the caption for a moment', () => {
  const captions = [{ start: 0, end: 1 }, { start: 2, end: 3 }];
  assert.equal(captionAt(captions, 0.5), 0);
  assert.equal(captionAt(captions, 1.5), -1);
  assert.equal(captionAt(captions, 2), 1);
});

test('a line fixed by hand keeps its word times', () => {
  const caption = { start: 1, end: 2, words: [{ text: 'your', start: 1 }, { text: 'country', start: 1.7 }] };
  assert.deepEqual(retime(caption, 'your nation'), [{ text: 'your', start: 1 }, { text: 'nation', start: 1.7 }]);
  assert.deepEqual(retime(caption, 'nation'), [{ text: 'nation', start: 1 }]);
  assert.deepEqual(retime(caption, ' '), []);
});
