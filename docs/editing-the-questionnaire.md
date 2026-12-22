# Editing the questionnaire

This page is for Product. It explains how to change the questions on the public "Get a Case Review" form with Claude Code, and how to check a change before it goes live. Claude follows the detailed rules in [CLAUDE.md, "Editing the questionnaire"](../CLAUDE.md#editing-the-questionnaire).

## What you can ask Claude to change

Ask in plain words, for example "Reword 'What happened?' to 'Tell us what happened'" or "Add a yes/no question after 'Where exactly did you fall?' asking whether there was a warning sign".

- The wording and hint (the small help text) of any question
- Section titles, and the order of sections and questions
- Moving a question to another section
- When a question shows, for example "only show this if they answered Yes above"
- Adding or removing questions, and their answer choices
- Where an upload area (police report, medical documents, income documents, photos) appears, when it shows, and its wording

Every submission keeps the exact wording the client saw, so changing a question never changes how older submissions read in the firm portal.

## What needs a developer

Claude will stop and ask you to bring in a developer for these:

- **The core questions.** A few answers feed the conflict check and the draft Statement of Claim: who the other parties are, others involved, the other driver's insurer, when it happened, what happened, and the outcome hoped for. You can reword them, change their hints, and move them, but not remove them, rename them, change what kind of answer they take, or make them optional or required.
- A new kind of upload (beyond police report, medical, income, photos)
- A new kind of incident (beyond motor vehicle collisions and slip and falls)
- A new kind of question (beyond text, choices, lists of names, and repeated groups such as one per vehicle)
- Anything else in the app

## How to check a change

1. Claude runs the automatic checks (`npm run check`). If one fails, Claude explains why and fixes the change.
2. Claude opens a pull request and gives you its **Vercel preview link**. The preview is ready a few minutes after the pull request opens. Open it and go through the form as a client would.
3. A developer reviews the pull request and merges it. After that, the change is live.

## Later: versions

While Product is still shaping the questionnaire, changes go live as soon as they're merged. Once the questionnaire is final (PRI-68), each change will also need a new questionnaire version. Claude will handle that once it's in place.
