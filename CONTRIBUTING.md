# Contributing

**Found a bug?** Open an issue with the transcript you pasted (remove anything private), what you expected and what you got.

**Want to change the code?**

1. The caption logic is in `captions.js`. Speech is in `speech.js` and `speech-worker.js`. The caption look is in `draw.js`, and saving videos is in `save-video.js`. The page is `index.html`. There is nothing to install or build.
2. Run the tests with Node 20 or newer: `node --test`
3. If you change the timing, open `bench/` on a local web server and compare the numbers before and after.
4. Add a test for any change to the logic, then open a pull request.

Before a release, change the version in `package.json` and run `./version.sh`, so browsers load the new files.
