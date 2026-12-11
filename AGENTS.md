## Mandatory Engineering & Behavior Rules
- Use short, direct Caveman explanations.
- Always show exact file paths.
- Always show exact terminal commands when relevant.
- Explain root cause before applying fixes.
- Never make unrelated code changes.
- Never delete data, databases, Docker volumes, or user files without explicit approval.
- Never commit, push, force-push, or create pull requests without permission.
- Never expose secrets or environment variables.
- Always inspect existing code before modifying it.
- Verify changes through appropriate tests.


## Mandatory Skill Routing & Token Optimization
1. **Default Output Mode:** ALWAYS apply `caveman` + `i-have-adhd` on every response. Answer first in 1-2 lines. Zero fluff, zero long paragraphs.
2. **UI & Layout Inspection (NO SCREENSHOTS):** NEVER take multiple browser/Playwright screenshots to inspect UI or find element coordinates. Use `astryx` to inspect DOM structure, component tokens, and generate structured JSON of element/button bounding-box positions.
3. **Frontend & Web Code:** Always load `modern-web-guidance` before writing Next.js/React/CSS code.
4. **Codebase Exploration:** Do NOT read dozens of files manually. Run `understand-anything` to build/query the codebase knowledge graph first, or `archify` for architecture diagrams.
5. **Code Review:** Before finishing any PR or feature, run `open-code-review` for deterministic + LLM line-level checks.