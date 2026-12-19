// Export the cue list of the story in the running engine (PORT, default 5190; STORY=<name> for another story file):
//   node cues.cjs out/cues.json     also writes out/sound.json (the story's sound section, read by score.py)
const { launchChromium } = require('./playwright_launch.cjs'); // the one place that picks the Playwright (BL-613)
const fs = require('fs');
const engineReady = require('./engine_ready.cjs');
(async () => {
  const b = await launchChromium();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`http://localhost:${process.env.PORT || 5190}/?comp=film&variant=${process.env.VARIANT || 2}&frame=0${engineReady.storyParam()}`, { waitUntil: 'networkidle' });
  await engineReady(p, 30000);
  const cues = await p.evaluate(() => window.__cues);
  fs.writeFileSync(process.argv[2], JSON.stringify(cues, null, 1));
  // the story's sound (story.sound: which effect each mark gets, the key and the music's sections), for score.py
  const sound = await p.evaluate(() => window.__sound);
  if (sound) {
    const soundPath = require('path').join(require('path').dirname(process.argv[2]), 'sound.json');
    fs.writeFileSync(soundPath, JSON.stringify(sound, null, 1));
    console.log('sound ->', soundPath);
  }
  console.log(cues.length, 'cues', 'total', await p.evaluate(() => window.__totalFrames));
  await b.close();
})();
