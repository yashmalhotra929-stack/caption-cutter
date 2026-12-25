const test = require('node:test');
const assert = require('node:assert/strict');
const { cut, toSRT, toVTT, formatTime, toSeconds } = require('../captions.js');

const texts = (result) => result.captions.map((c) => c.text);
const allWords = (result) => texts(result).join(' ');

function checkTimes(captions) {
  captions.forEach((c, i) => {
    assert.ok(c.end > c.start, 'caption ends after it starts: ' + c.text);
    if (i) assert.ok(c.start >= captions[i - 1].end - 1e-6, 'no overlap: ' + c.text);
  });
}

test('reads times', () => {
  assert.equal(toSeconds('1:02:03,5'), 3723.5);
  assert.equal(toSeconds('0:05'), 5);
  assert.equal(formatTime(3723.5, ','), '01:02:03,500');
  assert.equal(formatTime(59.9996, '.'), '00:01:00.000');
});

test('cuts a timestamped transcript without losing words', () => {
  const result = cut('0:00 Most people never start because they wait to feel ready.\n0:04 You will not feel ready.');
  assert.equal(result.kind, 'timed');
  assert.equal(allWords(result), 'Most people never start because they wait to feel ready. You will not feel ready.');
  texts(result).forEach((t) => assert.ok(t.length <= 24, t));
  assert.ok(result.captions.some((c) => c.start === 4));
  checkTimes(result.captions);
});

test('accepts times on their own line and in brackets', () => {
  assert.equal(allWords(cut('0:00\nhello there\n0:02\nmy friend')), 'hello there my friend');
  assert.equal(allWords(cut('[00:00] hello there\n[00:02] my friend')), 'hello there my friend');
});

test('a clock time inside the speech is kept as words', () => {
  assert.equal(allWords(cut('5:00 I woke up at\n4:30 in the morning')), 'I woke up at 4:30 in the morning');
});

test('reads SRT, with Windows line endings', () => {
  const result = cut('1\r\n00:00:01,000 --> 00:00:03,000\r\nHello <i>world</i>\r\n\r\n2\r\n00:00:05,000 --> 00:00:06,000\r\nBye\r\n');
  assert.equal(result.kind, 'subtitles');
  assert.deepEqual(texts(result), ['Hello world', 'Bye']);
  assert.equal(result.captions[0].start, 1);
  assert.equal(result.captions[1].start, 5);
});

test('repeated lines in a normal SRT are kept', () => {
  assert.deepEqual(texts(cut('1\n00:00:01,000 --> 00:00:02,000\nNo.\n\n2\n00:00:02,000 --> 00:00:03,000\nNo.')), ['No.', 'No.']);
});

test('removes repeats from YouTube automatic VTT', () => {
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n \nhello<00:00:01.000><c> there</c>\n\n' +
    '00:00:02.000 --> 00:00:02.010\nhello there\n \n\n00:00:02.010 --> 00:00:04.000\nhello there\nmy<00:00:03.000><c> friend</c>\n';
  assert.equal(allWords(cut(vtt)), 'hello there my friend');
});

test('plain text fills the video length', () => {
  const result = cut('one two three four five six seven eight nine ten', { duration: 20 });
  assert.equal(result.kind, 'plain');
  assert.ok(Math.abs(result.captions.at(-1).end - 20) < 1e-6);
  checkTimes(result.captions);
});

test('removes fillers only when asked', () => {
  assert.equal(allWords(cut('Um, this is uh great')), 'this is great');
  assert.equal(allWords(cut('Um, this is uh great', { removeFillers: false })), 'Um, this is uh great');
});

test('works with Hindi', () => {
  const result = cut('0:00 यह एक परीक्षण है। अब शुरू करते हैं।');
  assert.equal(allWords(result), 'यह एक परीक्षण है। अब शुरू करते हैं।');
  assert.ok(texts(result).includes('यह एक परीक्षण है।'));
});

test('long words and empty input do not break it', () => {
  assert.deepEqual(texts(cut('supercalifragilistic', { maxChars: 10 })), ['supercalifragilistic']);
  assert.deepEqual(cut('  ').captions, []);
});

test('writes SRT and VTT', () => {
  const captions = [{ start: 0, end: 1.5, text: 'Hi' }];
  assert.equal(toSRT(captions), '1\n00:00:00,000 --> 00:00:01,500\nHi\n');
  assert.equal(toVTT(captions), 'WEBVTT\n\n00:00:00.000 --> 00:00:01.500\nHi\n');
});

test('removes phrases that YouTube gives twice, and cuts where phrases end', () => {
  const text = 'We went outside   We went outside   and even swam!   and even swam!   ' +
    'I met people from all over the town   I met people from all over the town   ' +
    'to race for a very big prize    in these old cars.   to race for a very big prize    in these old cars.';
  const wanted = 'We went outside and even swam! I met people from all over the town to race for a very big prize in these old cars.';
  for (const input of [text, '0:08 ' + text, '0:08\n' + text.replace(/ {2,}/g, '\n')]) {
    const result = cut(input);
    assert.equal(allWords(result), wanted);
    assert.equal(result.repeatsRemoved, true);
    assert.ok(texts(result).includes('in these old cars.'));
    texts(result).forEach((t) => assert.ok(t.length <= 24, t));
    checkTimes(result.captions);
  }
  assert.equal(cut(text, { removeRepeats: false }).repeatsRemoved, false);
});

test('a single repeated line in a longer text is kept', () => {
  const text = 'We tried it once\nTry it again\nTry it again\nThen it finally worked for all of us';
  assert.equal(allWords(cut(text)), text.replace(/\n/g, ' '));
});

test('does not end a caption on a weak word when there is a better cut', () => {
  const result = cut('Most people never start a channel because they wait to feel ready.');
  texts(result).forEach((t) => assert.doesNotMatch(t, / (a|the|to|because|they)$/));
});

test('limits the words in each caption', () => {
  const text = 'We went outside and even swam! Then we all came home.';
  const result = cut(text, { maxWords: 2 });
  assert.equal(allWords(result), text);
  texts(result).forEach((t) => assert.ok(t.split(' ').length <= 2, t));
  checkTimes(result.captions);
});

test('allows a third word only when the words are short', () => {
  const text = 'I am so happy because everybody finally understood what we had to do.';
  const result = cut(text, { maxWords: 2, allowShortExtra: true });
  assert.equal(allWords(result), text);
  const counts = texts(result).map((t) => t.split(' ').length);
  assert.ok(counts.includes(3));
  texts(result).forEach((t, i) => assert.ok(counts[i] <= 2 || (counts[i] === 3 && t.length <= 12), t));
});

test('does not join the end of one phrase to the start of the next', () => {
  const result = cut('we met all over the town   to race for a prize', { maxWords: 2, allowShortExtra: true });
  assert.ok(texts(result).some((t) => t.endsWith('town')));
});

test('gives a long word its own caption', () => {
  const text = 'We finally understood why everybody was so happy.';
  const result = cut(text, { maxWords: 2, longWordAlone: true });
  assert.equal(allWords(result), text);
  assert.ok(texts(result).includes('understood'));
  texts(result).forEach((t) => assert.ok(t.split(' ').length <= 2, t));
});
