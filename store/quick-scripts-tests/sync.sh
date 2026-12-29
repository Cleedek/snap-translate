#!/bin/sh
# sync.sh <name> [git ref]: test copy of the extension, from the worktree or from a commit
mkdir -p /private/tmp/claude-502/s/655815443057/scratchpad/$1 && cd /Users/filip/snap-translate/.claude/worktrees/1-3-3-scripts-ca3e05
if [ -n "$2" ]; then rm -rf /private/tmp/claude-502/s/655815443057/scratchpad/$1/* && git archive $2 | tar -x -C /private/tmp/claude-502/s/655815443057/scratchpad/$1 --exclude store --exclude mockups; else rsync -a --delete --exclude .git --exclude store --exclude mockups --exclude .claude ./ /private/tmp/claude-502/s/655815443057/scratchpad/$1/; fi
node -e 'const fs=require("fs"),d=process.argv[1],p=d+"/manifest.json",m=JSON.parse(fs.readFileSync(p));m.host_permissions.push("<all_urls>");fs.writeFileSync(p,JSON.stringify(m,null,1));const o=d+"/overlay.js";fs.writeFileSync(o,fs.readFileSync(o,"utf8").replace("mode: \x27closed\x27","mode: \x27open\x27"))' /private/tmp/claude-502/s/655815443057/scratchpad/$1
ln -sfn /private/tmp/claude-502/s/655815443057/scratchpad/pics /private/tmp/claude-502/s/655815443057/scratchpad/$1/pics
