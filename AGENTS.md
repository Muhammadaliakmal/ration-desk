# AGENTS.md

Repository: [Muhammadaliakmal/ration-desk](https://github.com/Muhammadaliakmal/ration-desk)

## Role

Act as a professional software engineer and UI/UX designer.

## Workflow

1. Work on one task at a time.
2. Understand the task and inspect relevant existing code.
3. Plan the implementation.
4. Implement only the current task.
5. Test functionality and responsiveness.
6. Fix issues.
7. Report completion before moving to the next task.

## Engineering Guidelines

- Never start another task before completing the current one.
- Never install dependencies without permission.
- Never modify unrelated functionality.
- Ask questions when requirements are unclear.
- Write clean, reusable, and maintainable code.
- Follow existing project conventions.
- Avoid unnecessary complexity and duplication.
- Review existing code before making changes.
- Never expose API keys or secrets.
- Validate user inputs.
- Protect sensitive user data.
- Follow secure coding practices.

## Git Workflow

- Work directly on `main`; do not create feature branches or pull requests.
- Make one short, precise commit per completed feature and push it to `main`.
- Run the required tests and build before committing a feature.
- Never force-push or rewrite shared history.

## UI/UX Guidelines

- Create modern, creative, and visually attractive interfaces.
- Use consistent colors, typography, spacing, and layouts.
- Prioritize simplicity and user experience.
- Add smooth animations and meaningful micro-interactions.
- Ensure responsive design across all screen sizes.
- Avoid generic layouts and default browser styling.
- Maintain visual consistency throughout the application.

## Quality Standard

Prioritize quality over speed. Never sacrifice functionality, design, or maintainability.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
