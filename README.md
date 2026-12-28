# Drownhold

A 3D lane-battle game that runs in the browser. Play alone with bots, or send friends a link: up to six in a match, three a side, playing together or against each other.

No build step: it is plain HTML and JavaScript. Test with `node test/balance.js 20 1` and `node test/online.js`.

Playtest kit: put your Google Form address and field in `js/kit.js`, then `node tools/playtest-report.js responses.csv`. Check it with `node test/kit.js`.
