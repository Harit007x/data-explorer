Prompt caching on the SQL call's tools and system prompt

The tools and the system prompt (schema + rules) are identical on every question, about 1,600 tokens.
A `cache_control` mark on the system prompt caches everything up to it, so later questions read those
tokens at 0.1x the input price instead of 1x (written once at 1.25x, kept 5 minutes after last use).
Change: `saasmax-be/src/query/llm.ts` (system prompt sent as a block with `cache_control`).
