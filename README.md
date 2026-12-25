# Caption Cutter

Turn a video transcript into short, timed captions for Shorts, Reels and TikTok. Free, and it runs in your browser: nothing is uploaded.

## Use it

1. Open **[Caption Cutter](https://yashmalhotra929-stack.github.io/caption-cutter/)** in your browser. There is nothing to install.
2. Paste your transcript.
3. Choose how many words show at a time, then press Play to preview. You can add your video to check the timing.
4. Click any line to fix its words.
5. Copy or download the SRT or VTT file and import it into your video editor.

## What you can paste

| Input | Timing |
| --- | --- |
| Transcript with times, such as `0:04 Hello` | Follows your times |
| SRT or VTT file, including YouTube automatic captions | Follows the file |
| Plain text | Estimated. Add the video length to get closer |

## Limits

- It does not listen to audio, so you need a transcript first.
- Inside each timed line, word times are estimated from word length.
- Languages written without spaces, such as Chinese and Japanese, are not split yet.

## Use it in code

```js
const { cut, toSRT } = require('./captions.js');
const { captions } = cut('0:00 Hello there, welcome back.', { maxChars: 20 });
console.log(toSRT(captions));
```

## Contribute

Bug reports and ideas are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
