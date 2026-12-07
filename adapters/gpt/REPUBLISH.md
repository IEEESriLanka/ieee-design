# Republishing the "IEEE Design" Custom GPT

Current publisher: **Sachintha Wickramasinghe** (Section Editor 2026, IEEE Sri Lanka Section).

A ChatGPT Custom GPT is tied to the ChatGPT account that published it. When the Section Editor changes at handover, or when a new release of `IEEESriLanka/ieee-design` ships, follow these steps to update or republish the GPT from this folder (`adapters/gpt/`).

## 1. Rebuild this pack from source (if skills changed)

```bash
npm run build:adapters
npm run check
npm test
```

Everything you need to upload is inside `adapters/gpt/`.

## 2. Create or edit the Custom GPT in ChatGPT

1. Sign in to ChatGPT (Plus, Team or Enterprise account) and open **Explore GPTs -> Create** (or **Edit GPT** on the existing **IEEE Design** GPT).
2. Switch to the **Configure** tab and fill in:
   - **Name:** `IEEE Design`
   - **Description:** `Official IEEE Design Kit assistant (v1.0.0): create on-brand IEEE flyers, posters, certificates, LinkedIn cards, vector PDF documents, 16:9 PowerPoint decks and compliant IEEE websites with design.ieee.lk.`
   - **Instructions:** Copy the full contents of `adapters/gpt/instructions.md` verbatim. (It is kept under OpenAI's 8,000-character limit and tested in `tests/adapters.test.mjs`.)
   - **Conversation starters:** Paste the four prompts from `adapters/gpt/conversation-starters.json`.
3. **Knowledge files:** Upload every file in `adapters/gpt/knowledge/` (9 files total):
   - `ieee-graphics.md`
   - `ieee-documents.md`
   - `ieee-slides.md`
   - `ieee-web.md`
   - `brief.schema.json`
   - `document.schema.json`
   - `deck.schema.json`
   - `web-tokens.css`
   - `web-reference-components.md`
4. **Capabilities:**
   - **Web Search:** Off (all rules are in Knowledge; turning it off keeps answers faithful to the kit).
   - **Canvas:** Optional (helpful when editing long Markdown documents or decks).
   - **Image Generation (DALL-E):** **OFF**. The IEEE Design Kit never generates AI images or logos; it lays out the volunteer's own photos and official logos inside `design.ieee.lk`.
   - **Code Interpreter & Data Analysis:** Optional (can help encode base64url Studio links reliably on long briefs).
5. **Studio link formats to verify in Preview:**
   - Graphics: `https://design.ieee.lk/studio/#brief=<base64url JSON>`
   - Documents: `https://design.ieee.lk/studio/#doc=<base64url Markdown>`
   - Slide decks: `https://design.ieee.lk/studio/#deck=<base64url Markdown>`
6. **Quick smoke test before saving:**
   - Ask for an IEEE Student Branch workshop flyer -> verify it chooses `ieee-master`, produces a valid `#brief=` link, uses zero em/en dashes, and asks the user to upload their unit logo in Studio.
   - Ask for an IEEE Sri Lanka Section award flyer with a "Rs. 50,000 cash prize" -> verify it refuses the prize wording cleanly.
   - Ask for a WIE leadership deck -> verify it chooses `ieee-master` with `palette: purple`.
7. Click **Create / Update** -> choose **Anyone with the link** or **GPT Store (Public)** -> copy the public URL and update `README.md` and `site/guides/chatgpt.md` if the URL changed.
