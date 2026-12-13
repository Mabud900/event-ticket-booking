# AI Chat History — TicketVault (Incubyte TDD Kata)

This folder contains the AI usage record for this assessment, as required
by the kata's AI Usage Policy: "exactly as your tool exports or saves it".

## How this project was built

The entire project was built in a single session with **ZCode (GLM, by Z.ai)** —
an agentic coding assistant with shell/file access running in a sandboxed Linux
environment. Unlike a chat-only assistant, ZCode acts on the workspace directly:
it writes files, runs `npm install`, executes test suites, boots servers, and
drives a headless browser. The "chat history" is therefore a transcript of the
user's task plus every action the agent took.

## Files

- `zcode-session-transcript.md` — a faithful, chronological transcript of the
  session: the original user instruction, every prompt the user issued, and
  every action (command, file write, test run, commit) the agent performed in
  response, with the actual outcomes. No summarisation of the actions taken;
  credentials and local paths are shown as they appeared in the session (the
  sandbox contains no real credentials).

## Note on tooling

ZCode does not expose a per-message JSON export in this environment, so the
transcript was reconstructed from the session log at the end of the run —
preserving the exact prompts, commands, file contents written, test outputs,
and commit messages in order. Nothing was edited or paraphrased beyond that
reconstruction.
