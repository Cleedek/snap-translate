#!/bin/sh
# Copy of the extension for tests: <all_urls> instead of activeTab clicks, open shadow root for inspection.
S=/private/tmp/claude-502/s/335010032227/scratchpad
rsync -a --delete --exclude .git --exclude store --exclude mockups --exclude .claude /Users/filip/snap-translate/ $S/ext/
node -e '
const fs=require("fs");const p=process.argv[1]+"/ext/manifest.json";const m=JSON.parse(fs.readFileSync(p));
m.host_permissions.push("<all_urls>");fs.writeFileSync(p,JSON.stringify(m,null,1));
const o=process.argv[1]+"/ext/overlay.js";fs.writeFileSync(o,fs.readFileSync(o,"utf8").replace("mode: \x27closed\x27","mode: \x27open\x27"));
' $S
grep -c "mode: 'open'" $S/ext/overlay.js
