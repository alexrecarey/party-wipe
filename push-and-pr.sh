#!/usr/bin/env bash
# push-and-pr.sh
# Run this locally to push the Claude-built MVP branch and open a PR.
# Usage: bash push-and-pr.sh YOUR_GITHUB_TOKEN
#
# Requirements: git, curl, jq
# The token needs: repo (write) scope or fine-grained Contents:write + Pull Requests:write

set -e

TOKEN="${1:-$GITHUB_TOKEN}"
REPO="alexrecarey/party-wipe"
BRANCH="feat/mvp-battle-engine"
BASE="main"

if [ -z "$TOKEN" ]; then
  echo "Usage: bash push-and-pr.sh <github_token>"
  exit 1
fi

echo "→ Fetching latest main from GitHub..."
git fetch origin main

echo "→ Creating branch $BRANCH from current state..."
git checkout -B "$BRANCH"

echo "→ Pushing branch to GitHub..."
git push -u "https://x-access-token:${TOKEN}@github.com/${REPO}.git" "$BRANCH" --force

echo "→ Opening pull request..."
PR=$(curl -s -X POST \
  -H "Authorization: token $TOKEN" \
  -H "Accept: application/vnd.github.v3+json" \
  "https://api.github.com/repos/${REPO}/pulls" \
  -d '{
    "title": "feat: MVP auto-battler — The Orvak Warband",
    "head": "'"$BRANCH"'",
    "base": "'"$BASE"'",
    "body": "## Party Wipe — MVP\n\nThis PR implements the Phase 0 vertical slice: a fully playable auto-battler encounter built with Phaser 3.\n\n### What'\''s included\n\n**Game (Phaser 3, no build step)**\n- `index.html` — entry point, loads Phaser 3 from CDN\n- `src/main.js` — game config\n- `src/scenes/` — BootScene, BattleScene, ResultScene\n- `src/entities/` — Character base class + all 10 class files\n- `src/ui/` — RaidFrames panel, CombatLog feed\n\n**CI/CD**\n- `.github/workflows/deploy.yml` — deploys to GitHub Pages on merge to main\n\n### The encounter\n\n| Side | Composition |\n|------|-------------|\n| Heroes (→) | Warrior, Priest, Mage, Rogue, Shaman |\n| Enemies (←) | 2× Orc Barbarian, 1× Orc Shaman, 1× Orc Priest, 5× Wolf Rider, 5× Goblin Archer |\n\n### Key systems\n- Perspective oval hitboxes (wider than tall), ellipse-ellipse collision (no pass-through)\n- Tick-based combat at 500ms — deliberate, readable pace\n- Role-aware enemy AI (healers heal, shamans buff/purge, goblins kite)\n- Hero abilities: Taunt, Shield Slam, Heal, PW:Shield, Fireball AoE, Frost Nova CC, Backstab, Evasion, Chain Lightning, Healing Wave\n- Threat system (warrior generates 3× threat)\n- WoW-style UI: Raid Frames + Combat Log + floating numbers\n- Result screen with per-hero stats table\n\n### To run locally\n```bash\npython3 -m http.server 8080\nopen http://localhost:8080\n```\n\n### After merge\nGitHub Pages will auto-deploy. Enable Pages in repo Settings → Pages → Source: GitHub Actions."
  }')

PR_URL=$(echo "$PR" | jq -r '.html_url // "error"')

if [ "$PR_URL" = "error" ] || [ "$PR_URL" = "null" ]; then
  echo "✗ PR creation failed. Response:"
  echo "$PR" | jq .
  exit 1
fi

echo ""
echo "✓ Pull request opened: $PR_URL"
echo ""
echo "After merging, enable GitHub Pages in:"
echo "  https://github.com/${REPO}/settings/pages"
echo "  Source: GitHub Actions"
echo ""
echo "Game will be live at: https://alexrecarey.github.io/party-wipe/"
