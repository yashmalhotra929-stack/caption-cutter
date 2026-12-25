<img src="icon-180.png" width="72" alt="Caption Cutter logo">

# Caption Cutter

Turn a video into short, timed captions for Shorts, Reels and TikTok. It listens to the speech and writes the captions. Free, and it runs in your browser: your video is never uploaded.

## Use it

1. Open **[Caption Cutter](https://yashmalhotra929-stack.github.io/caption-cutter/)** in your browser. There is nothing to install.
2. Choose your video, pick the language and press Write captions. Or paste a transcript.
3. Choose how many words show at a time, then press Play to preview.
4. Click any line to fix its words.
5. Copy or download the SRT or VTT file and import it into your video editor.

## What you can paste

| Input | Timing |
| --- | --- |
| Transcript with times, such as `0:04 Hello` | Follows your times |
| SRT or VTT file, including YouTube automatic captions | Follows the file |
| Plain text | Estimated. Add the video length to get closer |

## Save your video

Pick a style (Aesthetic, Highlight or Clean), drag the sliders for size and place, then press Save video with captions. You get a new video file with the captions on it. It needs a recent Chrome, Edge or Safari. Videos larger than 1920 pixels are made smaller.

SRT and VTT files hold the words and times only, not the style.

## Limits

- Speech recognition uses small models, so it can mishear names, slang, and speech over loud music. Always check the words.
- The first time, it downloads about 175 MB of speech models (80 MB for languages other than English). Videos can be up to 10 minutes.
- When you paste a transcript, word times inside each line are estimated from word length.
- Languages written without spaces, such as Chinese and Japanese, are not split yet.

## Use it in code

```js
const { cut, toSRT } = require('./captions.js');
const { captions } = cut('0:00 Hello there, welcome back.', { maxChars: 20 });
console.log(toSRT(captions));
```

## Built with

[Whisper](https://github.com/openai/whisper) speech recognition and [wav2vec 2.0](https://huggingface.co/facebook/wav2vec2-base-960h) for exact word times, through [Transformers.js](https://github.com/huggingface/transformers.js). Videos are made with [Mediabunny](https://github.com/Vanilagy/mediabunny). The sample clip is from John F. Kennedy's 1961 inaugural address, which is in the public domain. The timing check also uses a [LibriVox](https://librivox.org) reading of Sense and Sensibility, also in the public domain.

Share icons are from [Font Awesome Free](https://fontawesome.com) (CC BY 4.0). The app logos belong to their owners.

## Contribute

Bug reports and ideas are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

## Demo videos

The two filmed clips in the phone preview (`demo-1.mp4`, `demo-3.mp4`) are cut from Pexels videos 7482679, 4350888 and 14252914. They are used under the [Pexels license](https://www.pexels.com/license/), not the MIT license of this project. The people in them do not endorse this tool, and their captions are made up. The two drawn scenes (`scene.js`, `scene2.js`) are part of this project.
