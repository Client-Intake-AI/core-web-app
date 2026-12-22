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
- Whether a question must be answered, the core questions included (see below)

Every submission keeps the exact wording the client saw, so changing a question never changes how older submissions read in the firm portal.

## The core questions

A few answers feed the conflict check and the draft Statement of Claim: who the other parties are, others involved, the other driver's insurer, when it happened, what happened, and the outcome hoped for.

You decide how the form asks them. You can reword them, change their hints, move them, show them only after another answer, make them optional or required, or remove them from the form. Two things to know before you make one optional or remove it:

- **The "other party" questions** (the other parties, others involved, the other driver's insurer) are what the firm checks against its conflict list. If the form doesn't ask them, or the client leaves them blank, only the client's own name is checked. Lawyers then see a notice on the submission saying so, and may need to check for conflicts by hand before they authorize.
- **The facts** (when it happened, what happened, the outcome hoped for) go into the draft. If the form doesn't ask one, the draft shows a gap for the lawyer to fill in.

What you can't change, even here: a core question's internal name or the kind of answer it takes (for example, turning the list of names into a single text box, or "When did this happen?" into a multiple choice). Claude will stop and ask you to bring in a developer for those.

## What needs a developer

Claude will stop and ask you to bring in a developer for these:

- **Renaming a core question's internal name or changing the kind of answer it takes** (see "The core questions" above)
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
