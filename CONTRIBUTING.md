# Contributing

**Found a bug?** Open an issue with the transcript you pasted (remove anything private), what you expected and what you got.

**Want to change the code?**

1. The caption logic is in `captions.js`. Speech is in `speech.js` and `speech-worker.js`. The caption look is in `draw.js`, and saving videos is in `save-video.js`. The page is `index.html`. There is nothing to install or build.
2. Run the tests with Node 20 or newer: `node --test`
3. Add a test for any change to the logic, then open a pull request.
