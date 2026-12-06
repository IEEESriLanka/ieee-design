# Launch Guide Flyer Series (Spec Section 7.5b)

Six launch pieces teaching IEEE volunteers how to use `design.ieee.lk`, built with the IEEE Design Kit itself (`ieee-sri-lanka-section` profile) in both **4:5 flyer** (`1080 x 1350`) and **LinkedIn announcement card** (`1200 x 627`) formats. Each 4:5 flyer carries a scannable QR code pointing to its guide page on `design.ieee.lk`:

| # | Idea | Guide URL | Briefs |
|---|---|---|---|
| 01 | Meet `design.ieee.lk`: on-brand designs without a designer | `https://design.ieee.lk/` | `01-meet-flyer.json`, `01-meet-linkedin.json` |
| 02 | Make a flyer in three steps: brief, upload, pick | `https://design.ieee.lk/guides/flyer/` | `02-flyer-steps-flyer.json`, `02-flyer-steps-linkedin.json` |
| 03 | Ask your AI assistant: the skill writes the brief, you add the photos | `https://design.ieee.lk/get-the-kit/` | `03-ai-assistant-flyer.json`, `03-ai-assistant-linkedin.json` |
| 04 | Get your logos right: light ground, dark ground, partners smaller than IEEE | `https://design.ieee.lk/guides/logos-for-dark-grounds/` | `04-logos-right-flyer.json`, `04-logos-right-linkedin.json` |
| 05 | Beyond flyers: posters, certificates, documents and decks | `https://design.ieee.lk/guides/` | `05-beyond-flyers-flyer.json`, `05-beyond-flyers-linkedin.json` |
| 06 | Your photos stay on your device: nothing is uploaded | `https://design.ieee.lk/studio/` | `06-privacy-flyer.json`, `06-privacy-linkedin.json` |

Render any piece locally with:

```bash
npm run render -- samples/launch-series/01-meet-flyer.json --treatment navy
```
