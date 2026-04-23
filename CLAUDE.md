# latensee

Static site that measures HTTP round-trip time from the user's browser to every AWS commercial region and ranks them. Vite + React + TypeScript + MapLibre on Cloudflare Pages.

## Design Context

### Users
Curious power users — the Hacker-News / infra-Twitter crowd who enjoy instrumentation tools. They want to look at numbers, compare regions, and get a believable answer quickly. They can tolerate (and actually prefer) unfamiliar UI if it reads as credible and precise.

### Brand Personality
Minimal, technical, modern. The site should feel like a clean instrument — numbers first, decoration last. Closer to Vercel / Fly.io / Linear than to a generic SaaS dashboard. The voice is quiet and factual; no exclamation points, no marketing tone.

### Aesthetic Direction
- Dark mode only. Near-black background (`#0b1020`), pale text, a single mint accent (`#6ee7b7`), and a green→yellow→red heatmap for latency.
- Monospace wordmark and numerics; sans-serif (system-ui) for prose and UI labels.
- Data-dense, tight spacing, sharp edges — no rounded cards, no gradients, no drop shadows.
- The globe (MapLibre, CARTO dark-matter, globe projection) is the one "cinematic" element and carries the visual weight; the rest of the chrome stays out of its way.

**Anti-references:** crypto/web3 neon, enterprise AWS-console chrome, marketing landing pages with hero/testimonials, generic bootstrap SaaS dashboards.

### Design Principles
1. **Numbers win.** Every pixel that isn't serving the measurement is suspect. Use tabular figures, right-aligned columns, monospace for anything the user might compare.
2. **One accent, one scale.** Mint green for interactive/best, the five-step heatmap for latency. No secondary accent colors.
3. **System fonts only.** Use `ui-monospace` / `ui-sans-serif` stacks. No web-font downloads — they're slow and they look like every other SaaS.
4. **Restraint over decoration.** No gradients, no shadows, no rounded cards, no animated blobs. Borders, spacing, and type do the work.
5. **The instrument, not the dashboard.** This is a tool you come to, get an answer from, and leave — not a product to dwell in. Surface the answer ("best region: X at Yms") prominently; everything else is backup.
