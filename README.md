# ScoreX90 Creator Dashboard

Dashboard بسيط لصفحة Football Instagram: fixtures, live scores, standings, transfers, news links, captions and hashtags.

## 1) شنو خاصك

- RapidAPI key ديال SofaScore.
- GitHub account.
- Vercel account.
- logo ديالك باسم `logo.png` بجانب `index.html`.

## 2) Vercel setup

1. ارفع المشروع لـ GitHub.
2. دخل لـ Vercel > Add New Project > Import GitHub repo.
3. زيد Environment Variable:
   - Name: `RAPIDAPI_KEY`
   - Value: API key ديالك
4. Deploy.

## 3) Local test

```bash
npm install -g vercel
npm install
vercel dev
```

## 4) تعديل الدوريات

فتح `index.html` وبدل IDs داخل `LEAGUES` حسب RapidAPI SofaScore.

```js
const LEAGUES = [
  {name:'Premier League', id:39, season:2026},
  {name:'La Liga', id:140, season:2026}
];
```


## RapidAPI SofaScore setup

Vercel > Project > Settings > Environment Variables:

- RAPIDAPI_KEY = key ديالك من RapidAPI
- RAPIDAPI_HOST = sofascore.p.rapidapi.com

مهم: إلا كنتي نشرّتي key قبل فـ chat ولا GitHub، دير Regenerate من RapidAPI واستعمل key جديد.

Standings فـ SofaScore كيحتاجو غالباً seasonId ديال SofaScore، ماشي غير 2026. إلا standings ماخدموش، دخل RapidAPI Playground ديال SofaScore ولقا seasonId ديال الدوري، وحطو فـ input ديال season فالدashboard.
