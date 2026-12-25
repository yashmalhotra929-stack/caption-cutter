# Changelog

## 0.8.2

- New web address: https://caption-cutter.github.io/. The old one sends people there.

## 0.8.1

- The bar in the phone is now a row of dots at the bottom. The dot of the current video is wider and fills up as it plays.

## 0.8.0

- The style bar is now inside the phone, with arrows on both sides to slide between styles.
- Three new drawn scenes with much more movement: a perfume ad, the evening train and a night drive. The filmed clips, the balloons and the Box style are gone.

## 0.7.0

- The phone preview shows four videos, two filmed and two drawn, each with its own caption style.
- A bar under the phone switches between the styles. It replaces the style menu.
- New style: Box, dark words on a white label.

## 0.6.0

- The phone preview opens with a moving scene and running captions, in every style in turn.

## 0.5.9

- App names pop up over the logos in the share menu.

## 0.5.8

- App logos in the share menu, opening in a small window.

## 0.5.6

- More places to share: Instagram, Telegram, Facebook, Threads, Reddit, LinkedIn and email.

## 0.5.5

- A Share button.

## 0.5.4

- A logo, a tab icon, and a picture for shared links.

## 0.5.3

- Word times on the timing check: 95% within 0.07 seconds of the voice.
- Browsers now always load the newest files after an update.
- Hyphenated words stay together.

## 0.5.0

- English captions use a second model that finds exactly when each word is spoken.
- Removes the timing slider.
- A timing check in `bench/`.

## 0.4.1

- Much closer word timing: about 0.05 seconds from the voice on the sample clip, down from about 0.2.
- A timing slider to move all captions earlier or later.
- Handles videos where the sound starts after the picture.

## 0.4.0

- Saves the video with the captions on it, inside the browser.
- The preview takes the shape of the video and matches the saved file.
- Replaces the size menu with the slider.

## 0.3.3

- A slider to move the captions up or down.

## 0.3.2

- A slider for the caption size. Changing the style or size no longer resets lines fixed by hand.

## 0.3.1

- Smaller captions, with a size setting.

## 0.3.0

- Starts captions when the sound really starts, using the pauses in the speech.
- Three caption styles: Aesthetic, Highlight and Clean. The page starts with Aesthetic, 1 or 2 words at a time, and long words alone.
- Captions no longer flicker in short pauses, and old captions no longer show over a new video.

## 0.2.0

- Writes captions from the speech in a video, inside the browser.

## 0.1.1

- Adds a limit on words per caption. The page starts at 1 or 2 words, or 3 when they are short.
- Removes phrases that some YouTube transcripts give twice.
- Cuts captions where phrases end, and avoids ending on words like "the" and "to".

## 0.1.0

First version: reads timed transcripts, SRT, VTT and plain text, previews captions, and exports SRT and VTT.
