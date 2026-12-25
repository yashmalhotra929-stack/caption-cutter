const test = require('node:test');
const assert = require('node:assert/strict');
const { RATE, splitAudio, cleanWords, toTranscript } = require('../speech.js');
const { cut } = require('../captions.js');

test('short audio stays in one piece', () => {
  assert.deepEqual(splitAudio(new Float32Array(RATE * 5)), [{ from: 0, to: RATE * 5 }]);
});

test('long audio is cut at a quiet moment, with nothing lost', () => {
  const samples = new Float32Array(RATE * 70).fill(0.5);
  samples.fill(0, RATE * 25, RATE * 25.5);
  const pieces = splitAudio(samples);
  assert.ok(pieces[0].to >= RATE * 25 && pieces[0].to <= RATE * 25.5);
  assert.equal(pieces[0].from, 0);
  assert.equal(pieces.at(-1).to, samples.length);
  pieces.forEach((p, i) => {
    assert.ok(p.to > p.from && p.to - p.from <= RATE * 28);
    if (i) assert.equal(p.from, pieces[i - 1].to);
  });
});

test('cleans the words from the model', () => {
  const words = cleanWords([
    { text: ' [Music', timestamp: [0, 1] }, { text: ' playing]', timestamp: [1, 2] },
    { text: ' Hello', timestamp: [2, 2.4] }, { text: ' there.', timestamp: [2.3, null] },
  ], 28, 10);
  assert.deepEqual(words.map((w) => w.text), ['Hello', 'there.']);
  assert.equal(words[0].start, 30);
  assert.ok(words[1].start >= words[0].end && words[1].end > words[1].start);
});

test('word times reach the captions, and the transcript can be read back', () => {
  const words = [{ text: 'Hello', start: 61.2, end: 61.5 }, { text: 'there.', start: 61.5, end: 62 }, { text: 'Bye.', start: 65, end: 65.4 }];
  const result = cut('', { words, maxWords: 2 });
  assert.equal(result.kind, 'speech');
  assert.deepEqual(result.captions.map((c) => [c.start, c.text]), [[61.2, 'Hello there.'], [65, 'Bye.']]);
  assert.equal(toTranscript(words), '1:01.20 Hello there.\n1:05.00 Bye.');
  assert.equal(cut(toTranscript(words)).captions.at(-1).start, 65);
});
