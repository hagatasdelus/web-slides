# Web Slide

- Do not proactively write comments in code. We prefer code to be self explanatory. When we write comments its because there is something locally unintuitive that a future reader should know. But as we write code our goal is to make all code locally intuitive, removing the need for comments. If we ever do need to write comments, we never introduce jargon. Comments should be understandable to someone who was just dropped into the codebase for the first time. Comments should attempt to be concise, on average 1-2 lines. If you are writing a longer comment its likely there is a lot of useless information, which is bad because the information may become stale as the code changes
- Do not leave random markdown files in the codebase that are meant to be some way to deliver information to me. If you want to write a markdown file write it in a temporary file, and give me the path and chat and I can read it
- Never write code that is explicitly backwards compatible. Systems should handle backwards compatibility (like migrations), not logic. If there is some logic that needs to be written otherwise it would appear it would break older users, you MUST make the assumption that no users have ran that code yet and its unreleased, so it would not make sense to consider the side effects that code would produce. This is a safe assumption because the maintainers of this codebase always ensure code that gets shipped is compatbile with the systems that allow for us to not have to explicitly hardcode backwards compatibility

## TDD Development

Perform development and modifications while cycling through the Red/Green stages of Kent Beck's TDD (tdd skill).

## Development Style

- Basically develop using TDD. Proceed in the order of exploration, Red, Green, Refactoring.
- If instructions or requirements are unclear, ask questions to clarify them before taking action.
- Express specifications in both documents and test cases; if there is a discrepancy, prioritize the tests for review.

## Code Design

- Maintain separation of concerns.
- Separate state and logic.
- Emphasize readability and maintainability.
- Maintain a structure that makes internal implementation easy to refactor or reimplement.

## Commit

- Commits must follow the `git-commit` and `commit-plan` rules.
- First, present a commit plan for each intent using `commit-plan`, get approval, and then execute it.
- Commit messages must follow the Conventional Commits format, and the body must be written in Japanese, explaining the reason for the changes (WHY).
- When squash-merging a PR, the commit title must end with `(#<PR number>)`. GitHub adds it automatically when `--subject` is omitted (`--body` alone is fine); if you pass `--subject`, append `(#<PR number>)` yourself.
- One commit equals one intent. Do not combine unrelated changes; split them by content.
