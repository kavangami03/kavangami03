# Profile setup

This folder becomes the special repo `kavangami03/kavangami03`. GitHub shows its
README at the top of your profile, above the pinned repos.

## 1. Create the repo (2 minutes)

1. Go to https://github.com/new
2. Repository name: `kavangami03` (exactly your username). GitHub will say it's a special repo.
3. Public. Do **not** add a README, .gitignore or licence.
4. Create.

## 2. Push this folder

```bash
cd "D:\Live Sites\kavangami03"
git init -b main
git add .
git commit -m "Animated profile README"
git remote add origin https://github.com/kavangami03/kavangami03.git
git push -u origin main
```

## 3. Let the Action publish the stats and snake

1. Repo → Settings → Actions → General → Workflow permissions → **Read and write permissions** → Save.
2. Repo → Actions → **Profile cards** → Run workflow.
3. After about a minute an `output` branch appears with `activity.svg` and the snake files.
   From then on it runs every day by itself.

Optional: to count languages from private repos too, create a classic token with the
`read:user` and `repo` scopes and add it as a repo secret named `STATS_TOKEN`.

## 4. Fill in your profile (Edit profile on github.com/kavangami03)

- **Bio:** `Front-end developer · Next.js, GSAP & Lenis · I build websites that move.`
- **Company:** `@Softqube-Technologies` (links the org)
- **Location**, **Website**, and **Social accounts** → add LinkedIn
- **Pronouns** if you want them
- Settings → Public profile → **Private contributions** stays on, so the graph counts your org work.

## 5. Add your contact links

Open `profile.config.mjs`, fill in `links` (LinkedIn, email, website, X), then:

```bash
npm install
npm run build
git add . && git commit -m "Add contact links" && git push
```

Red buttons appear under the contact card for every link you fill in.

## 6. Clean up the pins

The **Website** links on the pinned `Hampton-Family-Dental` and `Dobaria-LAW` repos return
Vercel 404s. Either update each repo's Website field (repo page → ⚙ next to About) or pin
repos whose live sites are current.

## 7. Achievements you can earn normally

- **Pull Shark:** get 2 pull requests merged.
- **Quickdraw:** close an issue or PR within 5 minutes of opening it.
- **YOLO:** merge a PR without a review.
- **Pair Extraordinaire:** co-author a merged commit with a teammate.
- **Galaxy Brain:** 2 accepted answers in GitHub Discussions.
- **Starstruck:** a repo with 16 stars.

## Editing later

| Change | Do this |
|---|---|
| Text, typing lines, stack, links | Edit `profile.config.mjs`, then `npm run build` and push |
| Preview locally | `npm run build`, `npm run stats -- --out .preview/dist`, `npm run preview` → open `.preview/profile.html` |
| Stats look old | Actions → Profile cards → Run workflow |
| Scheduled runs stopped | GitHub pauses schedules after 60 days without repo activity: Actions → Profile cards → Enable |
