---
name: trello-card
description: For maintainers with access to the Champions Trello board. Work a card from it end to end. Use when the user pastes a trello.com/c/ link, says "work on this card", "pick up this Trello task", or says a card's PR has merged and the card should be completed.
---

# Trello card workflow

This is for maintainers: it needs access to the private board and a Trello connector. Contributors don't need either.

The Champions board has three lists: **To Do**, **In Progress**, **Done**. This skill keeps a card in step with the work. Never hardcode IDs; look the lists up by name each time.

Tools: `trelloReadCard`, `trelloReadBoard`, `trelloWriteCard` (load with ToolSearch if deferred). `trelloWriteCard` needs the card's ARI (the `id` from `trelloReadCard`), not the URL.

## 1. Read

1. `trelloReadCard` `get` with the URL the user gave. Note the title, description, checklists, comments and attachments.
2. If the description is empty or unclear, ask the user what they want before planning.

## 2. Start

1. `trelloReadBoard` `get` with the card's `boardId` and find the list named **In Progress**.
2. If the card is not already there, `trelloWriteCard` `move` it to that list.
3. `add_comment`: "Started in Claude Code on branch `<branch>`." (omit the branch if none yet).
4. Plan the work (plan mode), then implement as usual.

## 3. Open the PR

- Put the card's short URL on its own line in the PR description: `Trello: https://trello.com/c/<shortLink>`.
- Follow the repo's commit and PR style (short imperative title, summary body, attribution lines).
- Do not move the card to Done yet, and never merge the PR yourself. The user merges.

## 4. Finish (after the user says it merged)

1. Find the PR number (from the conversation, or `gh pr list --head <branch> --state all`).
2. Verify: `gh pr view <n> --json state,mergedAt,url`. Only continue if `state` is `MERGED`.
   - `OPEN`: tell the user it is not merged yet; leave the card in In Progress.
   - `CLOSED` without merge: tell the user; leave the card where it is and ask what to do.
3. `trelloWriteCard` `move` the card to the **Done** list, then `mark_done`.
4. `add_comment` with the PR URL: "Merged: <url>".
5. Report what was moved.

## Guardrails

- Only touch cards the user named. Confirm before acting on any other card.
- If a list called In Progress or Done is missing, stop and ask rather than guessing.
- Convert any timestamps you report to the user's timezone.
