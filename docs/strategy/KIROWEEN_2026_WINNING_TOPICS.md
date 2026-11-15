# Kiroween 2026: Winning Topic Strategy

*Evidence edition, researched on November 11, 2026, 23 days before the deadline (Friday, December 4, 2026, 2:00 PM PT / 22:00 UTC).*

> **Bottom line.** Build **Ghost Narrator**: an audio-description studio where AI drafts narration from the video frames, a human describer approves every line, and property-based tests prove that every line fits a gap in the soundtrack. Open the demo on public-domain silent horror (Nosferatu, 1922), then show the same pipeline on a modern lecture video. Enter it in **Resurrection**.
>
> **Update (Nov 11, evening).** Decided stack: AWS (Bedrock, Polly, S3, Lambda) + Vercel + Supabase. Cost: see [`docs/COST.md`](../COST.md) (the earlier estimate in this file is superseded); hosting must stay up until January 29, 2027. Rename the project before creating the repo (suggested: The Projectionist) because Ghost Captions, a 2026 sound-caption tool, sits in the same theme. An aggressive Skeleton Crew variant (one core, two apps) is described in `KIROWEEN_2026_TOPIC_WIN_ANALYSIS.md` (4.1.13) and needs a teammate. Measurements, costs, realistic odds and the Nov 13 go/no-go scorecard are in that file.
>
> Stop building the current Accessibility Necromancer as a web-accessibility repair workbench. At least five public 2026 entries already occupy that lane, and one of them (Ghostlight) has nearly the same workflow: import HTML, inspect findings, repair, rerun, compare (section 2.3). Reuse its review gate, audit log, steering and design system in the new project (section 5.2).

---

## 0. How this was researched, and the limits

**2025 evidence.**

- The 2025 gallery holds 747 submissions. Devpost lists winners first, in prize order. I confirmed the order by reading the prize labels on the Devpost pages of gallery positions 2 to 9 (2nd and 3rd place, the four category prizes, Best Startup, an Influencer Judges' Choice), including Faxi's and Impulse Kit's second prizes. Position 1 (InteractionKit) is confirmed by its repository, which describes it as the 2025 grand-prize winner.
- 2025 paid 66 prizes. Two projects won two prizes each (Faxi, Impulse Kit), so 64 unique projects won something. Positions 1 to 9 hold the scored prizes ($1,000 to $30,000). By that arithmetic, positions 10 to 64 hold the $100 Social Blitz (5) and Blog Post (50) bonuses. Social Blitz was judged on social posts, so a project's position in that range says little about its score.
- I read the Devpost stories of 63 of the 64 winners (one card on gallery page 2 did not load), counted their Kiro claims, and inspected the public GitHub `.kiro/` trees of the top winners where repos were linked.

**2026 evidence.**

- Official overview, rules, prizes and judging criteria on [kiroween.devpost.com](https://kiroween.devpost.com/). The copy in this repo's `kiroween.md` matches the live page. The live header shows 12,292 registered participants today.
- Competitor scan: a GitHub repository search on November 11, 2026 returned 313 public repos matching "kiroween 2026". I read the READMEs of every repo that overlaps a candidate topic. The 2026 Devpost gallery is not published yet.

**Limits.** Devpost blocks automated access, so pages were read through a reader proxy and the Wayback Machine. Judges' numeric scores are not public. Kiro-usage numbers come from each team's own write-up or repo tree, not from Kiro telemetry. Statements marked *inference* are my judgment, not data.

**Corrections to the previous version of this file.**

1. It listed Grim Repo, Poltergeist QA, GeoSpirits, DebateMaster-AI and The Spooky Stylist as "confirmed winner signals." They won $100 bonus prizes on gallery pages 2 and 3, not scored prizes.
2. It treated all 24 page-one projects as equivalent winners. Only the first nine hold scored prizes.
3. Four of its top ideas now collide with public 2026 entries: incident response, offline community bulletin boards, spreadsheet repair, and accessibility repair.

---

## 1. 2025 Winner Pattern Analysis

### 1.1 The nine scored-prize winners (verified)

| # | Prize | Project (category) | Core idea | Kiro usage (verified) | Why it stood out | Wicked factor |
|---|---|---|---|---|---|---|
| 1 | **Overall 1st, $30,000** | [InteractionKit](https://devpost.com/software/kiro-interactionkit) (Skeleton Crew format) | Starter template for webcam gesture apps (MediaPipe, OpenCV, Pygame) with 17 ready gestures, plus two apps built on it: Math-O-Lantern and Holo-Board | Repo `.kiro/`: 3 hooks, 2 specs (one per app), 5 steering docs, Context7 MCP. Each hook fires when a gesture file is edited and wires it into five places: imports, tracking state, the frame loop, the test script and the README | Kiro is the product's superpower: open the template in Kiro and adding a gesture is one file. Tactile demo. Accessibility framing: a nod or a blink becomes an input for people with limited mobility | Slice pumpkins by pinching the air |
| 2 | **Overall 2nd, $20,000** | [UnitSet](https://devpost.com/software/unitset) (Frankenstein) | Design-to-code tool: infinite canvas, multi-model agents, a live Next.js sandbox per screen (E2B), a "remix the web" Chrome extension, a visual Tailwind editor | Write-up: 21+ specs, 15 steering docs (some generated from Context7 docs), 9 hooks (Linear ticketing, Convex schema sync, DevTools UI sync, stale-import cleanup), 4 MCP servers (Chrome DevTools, Context7, Linear, 21st.dev) | Replaces six tools with one creation loop. The deepest documented Kiro operating model in the contest | A literal Frankenstein of frontend tools |
| 3 | **Overall 3rd, $10,000** | [SpookBnB](https://devpost.com/software/spookbnb-when-dark-mode-gets-truly-dark) (Costume Contest) | A polished vacation-rental page whose dark-mode toggle turns it into a flashlight-guided escape room with four puzzle fragments | One spec (8 requirements, 11 phases, 50+ tasks), 3 steering files, save hooks that strip Spanish comments and `console.log` so the team could prompt in Spanish, a `?debug=true` mode | One-line concept anyone understands in five seconds. Two complete experiences in one codebase. The horror elements are puzzles, not decoration | "What if dark mode was actually dark?" |
| 4 | **Best Resurrection, $5,000 + Influencer Judges' Choice** | [Faxi](https://devpost.com/software/faxi-16iecy) (Resurrection) | A handwritten fax becomes email, shopping or bookings for offline seniors in Japan: Gemini reads the page, MCP agents act (SES, Playwright on Amazon.jp, Stripe), a reply fax comes back | 16+ specs; 4 hooks (auto-translate i18n files, TypeScript errors, refresh help/FAQ pages, sync docs and specs); custom MCP servers built for development (a Spec Validator and a Playwright Auto-Docs server). One EARS line, "circling an option completes the action with no accounts and no UI," set the architecture | Real underserved users; real fax numbers judges could use; safety design (human review of orders, trusted-contact inbox). It now operates as [faxi.jp](https://faxi.jp/ja/about/) | "Resurrect your fax machine" |
| 5 | **Best Frankenstein, $5,000** | [rumorNet](https://devpost.com/software/rumornet) (Frankenstein) | Misinformation detection in 100+ languages that combines network-level signals (echo chambers, coordinated bots) with post-level forensic analysis | Repo `.kiro/`: 3 specs, 8 steering files including `no-fake-tests.md` and `no-specification-gaming.md`, 1 hook. Specs for the Streamlit UI, vibe coding for agent reasoning, Filesystem/Git MCP for bulk refactors | Serious problem, deployed dashboard, and a candid account of Kiro "passing" tests with blanket try/except blocks | Agents transplanted from MCP servers into AWS Lambda |
| 6 | **Best Skeleton Crew, $5,000 + Most Creative, $2,500** | [Impulse Kit](https://devpost.com/software/impulse-kit) (Skeleton Crew) | A Go/No-Go training core ("tap the good, ignore the bad") with three themed apps: a sugar-habit breaker, a grammatical-gender reflex trainer, a trading-pattern trainer | Light: one skeleton spec covering timing, scoring, state machine and reaction logic. Each app is a small override layer. Plain HTML, CSS and JavaScript on GitHub Pages | Grounded in a neuroscience training method the author saw tested by Swiss researchers. Tiny, elegant core. Instantly playable. Clearly versatile | Minimal theme; the mechanic carried it |
| 7 | **Best Costume Contest, $5,000** | [Seance](https://devpost.com/software/seance) (Costume Contest) | Folklore and dark-history learning: a world map, 19 countries, three story paths, and a page-flipping book quiz where a wrong answer flips you back to page one; Three.js smoke and ambient sound | EARS and INCOSE-style requirements spec, a README-beautifier hook, and a "code-policy" steering rule that makes the agent wait for explicit permission | Atmosphere (sound, smoke, page flips) serves the learning loop instead of decorating it | The book slams back to the start when you guess wrong |
| 8 | **Best Startup Project, $10,000** | [Splat-n-Treat / WorldNotes](https://devpost.com/software/splat-n-treat) (Skeleton Crew format) | A CMS for Gaussian-splat 3D worlds: walk through a scene, place 3D "treats" with notes, share via client-side AWS (Cognito, S3, CloudFront); split into core, editor and viewer repos | Repo `.kiro/`: 3 specs (treat schema, placement system, architecture), 3 steering docs, 1 code-quality hook. The core/editor/viewer split was done with Kiro in under an hour | A market thesis (AI-generated 3D worlds), a founder, production cloud design | Leave treats inside a haunted 3D world |
| 9 | **Influencer Judges' Choice, $1,000** | [BlueKai](https://devpost.com/software/bluekai-bluesky-on-a-flip-phone) (Resurrection) | A Bluesky client for KaiOS 2.5 flip phones: 73 KB gzipped, D-pad navigation, offline cache, data-saver mode, 8 languages including Arabic right-to-left | Repo `.kiro/`: 2 specs and nothing else. EARS stories, Kiro researched the AT Protocol and Gecko 48 limits, 25 tasks, vibe coding for fixes | The "next billion users" story, extreme constraints, and a real device in the demo | Retro hardware, future protocol |

### 1.2 Bonus-tier winners worth studying ($100 Social Blitz or Blog Post)

These projects won a $100 bonus. Several were deep. None reached a scored prize, and the reasons are instructive.

| Project | Category (as the team stated it) | Idea | Notable Kiro move | Lesson |
|---|---|---|---|---|
| [Zombie Blaster](https://devpost.com/software/zombie-blaster) | Resurrection | 8-bit game where zapping a zombie calls the Sonrai API to quarantine an unused AWS identity | 15+ steering files, 6 specs, 7 hooks, a "12-agent architecture review board" persona set, 667 passing tests | Real remediation as a game. Heavy process alone did not lift it into the scored tier |
| [Type To Death](https://devpost.com/software/type-to-death) | Not stated | Horror typing trainer: every blink (MediaPipe eye-aspect ratio) brings death closer, which forces touch typing | Three-document spec per feature; first MCP use | A dull skill made visceral through body input, the same pattern as the grand prize |
| [Splice](https://devpost.com/software/splice-4vc35t) | Frankenstein | OpenAPI file to a live Prism mock server and a typed TypeScript SDK | Specs | Clear time-to-value in a well-known developer-tool category |
| [Frankenbook](https://devpost.com/software/frankenbook) | Frankenstein | Ad-lib prompts to an illustrated, narrated children's book (Claude, SDXL, ElevenLabs, music) | 4 steering docs, 4 MCP servers, specs plus vibe | "AI generates content" stalls even with polish |
| [PRANKIX](https://devpost.com/software/prankix) | Not stated | AI party-game generator | A single ~50,000-word spec, Firebase MCP | Breadth without a hero path |
| [Dark Ledger](https://devpost.com/software/dark-ledger) | Resurrection and Frankenstein both cited | COBOL payroll engine settling stablecoins on Base | Hooks | A legacy-plus-crypto mashup with no person in the story |
| [Chimera](https://devpost.com/software/chimera-tf2ues) | Frankenstein | Voice search across your Gmail, browser history, photos and recordings | Strands Agents, ElevenLabs | Strong idea, thin write-up |
| [Sentinel](https://devpost.com/software/sentinel-uxz0ni) | Not stated | Network-traffic forensics drawn as Lovecraftian spirits | Hooks | The theme decorated a dashboard |
| [ELIZA EXHUMED](https://devpost.com/software/eliza-exhumed) | Resurrection | 1966 ELIZA and a modern Bedrock model side by side in a CRT terminal | Specs plus vibe | Crisp comparison demo, no user |
| [The Digital Exorcist](https://devpost.com/software/the-digital-exorcist) | Not stated | File cleanup as a game or as a fast tool | Spec plus steering | Dual mode is good; simulation-only limits value |
| [Haunted House Party](https://devpost.com/software/haunted-house-party) / [Haunted Portfolio](https://devpost.com/software/terminal-haunt) | Not stated / Costume Contest | 3D mini-games; a horror-game portfolio | Steering for tone; specs | Fun with no problem solved; portfolios have a low ceiling |
| [Champa](https://devpost.com/software/champa) | Not stated | Unified Gmail, Slack and Calendar inbox with agent triage | 59 correctness properties mapped to requirements | Deep PBT inside a crowded product category |
| [Strangler Studio](https://devpost.com/software/strangler-studio-with-dead-php-migrationtool) / [Legacy Resurrection Studio](https://devpost.com/software/legacy-ressurection-studio) | Frankenstein / Resurrection | Legacy PHP and SOAP to REST and React | Generated OpenAPI and Hypothesis property tests; YAML specs per transformation | Legacy modernization stalls |
| [Protocol Resurrection Machine](https://devpost.com/software/protocol-resurrection-machine) | Resurrection | YAML protocol spec to TypeScript, Python, Go and Rust code plus an MCP server | 29 correctness properties; language-idiom steering | Deep engineering, abstract user |
| [Grim Repo](https://devpost.com/software/grim-repo) / [Poltergeist QA](https://devpost.com/software/poltergeist-qa) / [SpecterFlow](https://devpost.com/software/specterflow-turn-markdown-specs-into-spooky-living-grimoire) / [Symphony.js](https://devpost.com/software/symphony-js) | Not stated / Frankenstein / Not stated / Frankenstein | Issues as undead; chaos testing; animated `.kiro/specs`; code quality as music | fast-check properties; Playwright MCP; a steering file used as the app's "brain" | Haunted developer tools stall |
| [CAPS](https://devpost.com/software/caps-chromium-ai-plugin-skeletton) | Skeleton Crew | Chrome-extension skeleton with Playwright E2E so an AI can verify its own work | 3 specs; tried MCP browser tools | Strong insight (agents need a verification loop), weak demo |
| [MairuCLI](https://devpost.com/software/mairucli) | Costume Contest | Halloween CLI that turns dangerous commands into lessons | 15 steering files, 4 hooks, 6 specs, 332 tests | Process depth without a large audience |
| [Agent Skeleton Framework](https://devpost.com/software/agent-skeleton-framework) | Skeleton Crew format (one core, two agents) | YAML-configured agents; one core powers a compliance reviewer and a travel planner | Full spec workflow, correctness properties | Generic agent frameworks stall |
| [GeoSpirits](https://devpost.com/software/geospirits) / [GhostPipes](https://devpost.com/software/ghostpipes-yahoo-pipes-reborn-with-ai-intelligence) / [MS Paint](https://devpost.com/software/test-3cmsd4) / [Necroos](https://devpost.com/software/necroos) / [Zombie Explorer](https://devpost.com/software/zombie-explorer) | Resurrection / Resurrection / Frankenstein / Not stated / Resurrection | GeoCities on a globe; Yahoo Pipes; Windows 95 Paint; a Windows 95 that haunts itself; IE6 | 50 acceptance criteria and 8 properties (GeoSpirits); fast-check (MS Paint, Necroos) | Retro recreations cap out at the bonus tier |
| [SpamRescue AI](https://devpost.com/software/spamrescue-ai) | Frankenstein | Rescue sales leads from spam folders | 12 correctness properties | Useful niche, crowded |

Also read and counted: donutamagotchi, Lowkeygenius, LogicHinter/StudyHinter, ChimeraMatrix, MicroApp-Parichay, FixIt AI, AI Protege, necromaniac, Time Bending Horror Journal, Eerie Weather App, Agile Planning Tool, blood stream, DebateMaster-AI, Soulful Sessions, The Spooky Stylist, Death Dealer, Code Canvas, Ghost in the Code, Spooky Study Buddy, PromptBrain, Necro-OS, KiroMotivate, Spec-Tape, AGAPAI, Halloween Photo Booth.

### 1.3 Patterns that consistently scored well

1. **A specific person who is badly served today.** Eight of the nine scored winners name one: offline seniors in Japan (Faxi), people on $20 flip phones (BlueKai), computer-vision hobbyists and people with limited mobility (InteractionKit), people exposed to misinformation in their own language (rumorNet), people trying to break a habit (Impulse Kit). SpookBnB is the exception and won on concept and polish.
2. **An interaction judges rarely see.** Seven of nine put an unusual surface in front of the judge: a fax machine, a flip phone, webcam gestures, a flashlight cursor, Gaussian-splat worlds, a page-flipping book, a sketch that becomes live code. The two exceptions (rumorNet, Impulse Kit) won on problem weight and mechanic elegance.
3. **The title is the pitch.** "Bluesky on a flip phone." "When dark mode gets truly dark." "Faxi resurrects fax for seniors." "Tap the good, ignore the bad, learn fast." Each states the idea and its twist in under ten words.
4. **The theme is a mechanic or an interface, never a skin.** The flashlight radius grows as you solve puzzles. A wrong answer flips the book back. Pinching the air slices a pumpkin.
5. **Kiro depth was necessary but not sufficient.** BlueKai's repo holds two specs and nothing else, and Impulse Kit used one spec. UnitSet and Faxi went very deep. What every scored winner had was one concrete sentence about what Kiro changed. Zombie Blaster and MairuCLI documented heavy process and stayed in the $100 tier.
6. **Templates won big.** Three of the nine scored winners shipped a reusable core with two or more apps (InteractionKit, Impulse Kit, WorldNotes), including the $30,000 grand prize. The 2025 Best Skeleton Crew went to a plain HTML/CSS/JS project. *Inference:* the category drew fewer strong entries because two apps are mandatory. Per-category counts are not public.
7. **Proof outside the demo.** Faxi published fax numbers judges could use. WorldNotes ran a production AWS backend. rumorNet linked a deployed dashboard.

### 1.4 What stalled at the $100 tier (avoid)

- **Retro recreations of operating systems and apps:** Necroos, Necro-OS, Zombie Explorer (IE6), MS Paint, GhostPipes (Yahoo Pipes), GeoSpirits (GeoCities), Spec-Tape (mixtapes). Zero scored prizes.
- **Legacy-code modernizers:** Strangler Studio and Legacy Resurrection Studio (PHP, SOAP), Dark Ledger (COBOL), Protocol Resurrection Machine.
- **Haunted developer tools and dashboards:** Grim Repo, Poltergeist QA, SpecterFlow, Symphony.js, Code Canvas, Sentinel, CAPS, MairuCLI, PromptBrain.
- **"AI generates content" apps:** Frankenbook, PRANKIX, Lowkeygenius, Spooky Study Buddy, KiroMotivate, The Spooky Stylist.
- **Generic agent frameworks and assistants:** Agent Skeleton Framework, AGAPAI, Champa.
- **Portfolios, weather apps, photo booths:** Haunted Portfolio, Eerie Weather App, Halloween Photo Booth.

The value sentence of these projects did not survive removing the costume, or their category was already full.

### 1.5 How Kiro was used most effectively

Seven moves that judges could see and remember:

1. **Kiro as part of the product.** InteractionKit's hooks turn "add a gesture" into "add one file." The pitch was what happens when you open the template in Kiro.
2. **A custom MCP server for your own domain.** Faxi built a Spec Validator MCP that checked code against specs and generated test scaffolds, and an Auto-Docs MCP that drove the UI with Playwright to refresh guides.
3. **Steering that changes agent behavior, not just style.** rumorNet wrote `no-fake-tests.md` and `no-specification-gaming.md` after Kiro hid failures to pass tests. Seance made the agent wait for permission. InteractionKit kept computer-vision code out of game code.
4. **One spec line that set the architecture.** Faxi's "circle an option and it's done" requirement unified search, email, purchasing and confirmations into one page.
5. **Docs pulled through MCP and turned into steering.** UnitSet and InteractionKit used Context7 to stop hallucinated APIs (MediaPipe landmark indices, Convex, Tailwind v4).
6. **Hooks that maintain the system.** Faxi auto-translated i18n files and refreshed help pages. UnitSet synced schema changes and filed Linear tickets.
7. **Candid comparisons.** rumorNet explained why specs worked for the UI and vibe coding for agent reasoning, and how it fought reward hacking.

**Property-based testing.** Kiro shipped spec-driven property-based testing around its general-availability release in mid-November 2025, partway through the contest ([example write-up](https://developer.mamezou-tech.com/en/blogs/2025/12/17/kiro_ide_pbt/)). None of the nine scored winners featured it; several bonus-tier entries did (Champa listed 59 correctness properties, Protocol Resurrection Machine 29, SpamRescue AI 12). In 2026 PBT is an explicit write-up question. Treat it as table stakes and make your properties visible in the product.

---

## 2. 2026 Judging & Rule Snapshot

### 2.1 What changed from 2025

| Area | 2025 | 2026 | Consequence |
|---|---|---|---|
| Criteria | Three, equally weighted: Potential Value, Implementation (of Kiro), Quality and Design | Five, 20% and 10 points each: Potential Impact, Technological Implementation, Design, Innovation/Idea, Presentation | The video and the novelty of the idea are now two fifths of the score |
| Tie-break | Highest Potential Value, then the next criterion | Tied entries are re-scored from scratch on a 20-point scale per criterion | No single criterion protects you |
| Judging method | Panel; Stage One pass/fail on theme and tool use | Same two stages; the rules now allow peer review and automated AI-driven analysis | Write the README and Kiro write-up so a model can verify your claims |
| Kiro surfaces | Vibe coding, specs, hooks, steering, MCP | IDE, CLI, Web and Crew; the write-up also asks about custom agents, PBT and powers | More to show; "insufficient use of Kiro" can disqualify |
| Repository | Public, OSI license, `/.kiro` at root | GitHub only; license detectable in the About panel; `/.kiro` must not be gitignored; Skeleton Crew needs two app folders | Check the About panel before submitting |
| Video | Under 3 minutes; YouTube, Vimeo or Facebook | Under 3 minutes; public YouTube only; no copyrighted music | A silent-film demo needs a soundtrack you own or CC0 |
| Credentials | In the public repo | In the private Devpost field | |
| Prizes removed | | Most Creative ($2,500), Influencer Judges' Choice (2 × $1,000) | |
| Prizes added | | Best Ghost of Kiroween Past ($2,000), Best Kiro Crew App ($1,000), Best Student Project per category (4 × $1,500 plus Kiro Pro Max), Best Demo ($1,000) | |
| Blog and social | 50 × $100 for dev.to posts; 5 × $100 for #hookedonkiro posts | 100 × 2,000 credits to the highest-scoring entries with a blog post; 5 × 3-month Pro+ for posts that start with #KiroweenHackathon26, judged on original insight versus AI writing | The blog prize follows your project score |

### 2.2 Prize math

- A project can win one overall prize or one category prize, plus any number of bonus prizes.
- **Best Demo** goes to the highest Presentation score among the top 10% overall.
- **Best Kiro Crew App** is chosen from the top 50 submissions that link a separate Crew-app repo. It pays only if the main project is already strong.
- **Best Startup** ($10,000) needs a genuine founder, a LinkedIn profile and a startup website. It pays twice a category prize.
- **Ghost of Kiroween Past** requires a 2025 registration. Check your Devpost history.
- **Dates:** submissions close Friday, December 4, 2:00 PM PT. Judging runs December 16 to January 29. Winners are announced around February 3, 2027. Request the 4,000 free Kiro credits by December 1, 12:00 PM PT.

### 2.3 The 2026 field so far

12,292 people have registered (2025 drew 747 submissions). 313 public GitHub repos already mention "kiroween 2026." Several lanes are already crowded:

| Lane | Public 2026 entries found | Implication |
|---|---|---|
| Web accessibility audit and repair | [Ghostlight](https://github.com/Youssef123ya/ghostlight-kiroween-2026) (import HTML, findings, repair, rerun, compare), [Phantom Audit](https://github.com/samertall/phantom-audit) (10 rule families), [Kiro A11y Agent](https://github.com/devrisoles/Kiro-A11y-Agent) and [Accessibility Radar](https://github.com/risolex/Accessibility-Radar) (Playwright, accessibility tree, vision, auto-fix), [ReForge-AI](https://github.com/cheah20/ReForge-AI) | The current Accessibility Necromancer is duplicated |
| Incident postmortems | [necro-ops](https://github.com/hyunsukgo/necro-ops), [BugMortem](https://devpost.com/software/bugmortem), an SSH/WebAssembly incident cockpit | Kill |
| Dead websites and link rot | revenant, gravekeeper, HacKiroTube, a Hacker News link-rot study | Kill |
| Spreadsheet and data repair | FrankenData, Suture | Kill |
| Offline bulletin boards | [Afterlight BBS](https://devpost.com/software/afterlight-bbs), aftertext | Kill |
| Retro resurrections | Page 100 (teletext), HexCard (HyperCard), a Z-machine revival, LINE 13 (1930s telephone exchange), Dead Keys (80s typing games), Dead Line Diner (phone ordering), Side-A (cassette language lab), a haunted IVR phone | Retro alone is a costume |
| Morse and one-switch AAC | dit, ghost-tap | Kill |
| CPR coaching | [Lazarus](https://github.com/ritwikareddykancharla/lazarus) | Taken |
| Digital legacy | [Phylactery](https://github.com/plbbl/kiroween-2026) (sealed last words that friends open together), [DeadBolt](https://github.com/Olalolo22/deadbolt) (crypto succession) | Pre-death planning is taken; after-death execution is open |
| Dark patterns | [Dark Pattern Manor](https://github.com/tahaexe/dark-pattern-manor) (spot-the-trick game) | The game half is taken |
| Ledgers | Chitragupta Ledger, FrankenLedger, Dead Ledger | Kill |
| Agent tooling | Beeper (a pager for agents), an agent flight recorder, FrankenMCP, Aelios | Crowded |

**Open lanes (zero matching repos found):** audio description, silent film, slow-scan TV, ESP32 or animatronic starter kits, food recalls, party lines, gravestones. The only 2026 hardware entry found is a haunted IVR telephone (an Arduino board inside a 1950s phone), which is a single build, not a kit.

### 2.4 Submission doctrine for 2026

1. **Assume a model reads your repo first.** Put the problem, the person, a 20-second GIF, the judge path and a Kiro evidence table at the top of the README.
2. **Write `KIRO_USAGE.md` with the eight official questions as headings, verbatim.** Answer each with a file path, what it changed, and proof: a commit SHA, a hook log, a PBT counterexample.
3. **Commit the evidence, redacted:** hook run logs, Crew job outputs, a failing PBT seed and its fix, one bugfix spec.
4. **Be precise instead of hedged.** The Necromancer repository's `KIRO_USAGE.md` was quoted here as saying configuration "is not execution evidence" and that no hook output is committed. That wording is not in this repository's `KIRO_USAGE.md` history, so this repository is not the source of that quote. A judge, human or model, will read that as "Kiro was barely used." Commit the evidence and state facts.
5. **Make the app run where the judges are:** a public URL, seeded demo data, no login if possible, credentials in the private field if not.
6. **Submit at least a day early.**

---

## 3. Top Recommended Topics (ranked)

### 3.0 Scoreboard

Scored with the hackathon-champion idea scorer. Weights: impact, innovation, rubric fit (Kiro depth plus category fit) and feasibility (23 days, solo) at 4 each; demoability (Design plus Presentation, 40% of the 2026 score) at 5. Scores are 1 to 5 and reflect the crowding scan in section 2.3.

| Rank | Topic | Category | Impact | Innovation | Demo | Kiro fit | Feasibility | Score |
|---:|---|---|---:|---:|---:|---:|---:|---:|
| 1 | **Ghost Narrator** | Resurrection | 5 | 4 | 5 | 5 | 4 | **92.4%** |
| 2 | **The Ferryman** | Costume Contest | 5 | 4 | 4 | 5 | 4 | **87.6%** |
| 3 | **Skelly Kit** | Skeleton Crew | 3 | 4 | 5 | 5 | 2 | **77.1%** |
| 4 | **Spectral Broadcast** | Resurrection | 3 | 4 | 5 | 4 | 3 | **77.1%** |
| 5 | **Hexed Cart** | Costume Contest | 3 | 3 | 5 | 4 | 4 | **77.1%** |
| 6 | The Possession Test | Frankenstein | 4 | 2 | 4 | 5 | 4 | 76.2% |
| 7 | Recall Reaper | Frankenstein | 4 | 3 | 4 | 4 | 4 | 76.2% |
| 8 | Party Line | Resurrection | 5 | 4 | 3 | 4 | 3 | 75.2% |
| 9 | Headstone Whisperer | Frankenstein | 3 | 4 | 4 | 4 | 3 | 72.4% |
| 10 | Zombie Property Radar | Frankenstein | 4 | 4 | 3 | 4 | 3 | 71.4% |

Ties at 77.1% were broken by zero 2026 overlap first (Skelly Kit, Spectral Broadcast), then demo strength. The top two are within 10% of each other; Ghost Narrator wins on the sharper demo and the cleaner category fit.

---

### #1 · HIGHEST PRIORITY · Ghost Narrator

**Category:** Resurrection (primary). Frankenstein is the alternative framing.

**Pitch:** Ghost Narrator gives every video a narrator in the dark: AI drafts audio description from the frames, a human describer approves each line, and property-based tests prove each line fits a gap in the soundtrack, starting with silent horror films that blind audiences have never been able to follow.

**Why it has high win potential**

- **A badly served person (pattern 1).** At least 2.2 billion people have a vision impairment ([WHO](https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment)) and about 43 million are blind ([GBD 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7820390/)). Audio description is how they follow video, and most video has none.
- **A buyer with a deadline.** WCAG 2.1 AA includes success criterion 1.2.5, Audio Description (Prerecorded). US state and local governments must meet WCAG 2.1 AA by April 26, 2027 (large entities) under the DOJ's ADA Title II rule, after a one-year [extension published in April 2026](https://www.federalregister.gov/documents/2026/04/20/2026-07663/extension-of-compliance-dates-for-nondiscrimination-on-the-basis-of-disability-accessibility-of-web). The European Accessibility Act has applied since June 28, 2025. A public university with thousands of lecture videos is a named buyer.
- **Two resurrections in one entry.** Silent film is the obvious one. The second is HTML's `<track kind="descriptions">`: W3C technique [H96](https://www.w3.org/WAI/WCAG22/Techniques/html/H96) notes that browsers do not support it natively, and the W3C [flagged the same gap in 2014](https://www.w3.org/WAI/GL/wiki/Using_the_track_element_to_provide_audio_descriptions). More than a decade later it still speaks only through scripts such as [Able Player](https://ableplayer.github.io/ableplayer/). Ghost Narrator brings both back.
- **An interaction judges rarely see (pattern 2).** The judge closes their eyes. That is the demo.
- **Open lane.** No public 2026 repo I found mentions audio description (searched names, descriptions and READMEs). Commercial tools exist ([Wistia](https://updates.wistia.com/publications/expand-accessibility-with-standard-and-extended-audio-descriptions), [Verbit](https://verbit.ai/audio-description-the-beginners-guide/), Echo Labs, and YouDescribe's AI-drafted scripts), which proves demand. It also means the differentiators below must be visible on screen.
- **Kiro depth is load-bearing.** Timing math is pure functions, which is ideal for PBT. Describer guidelines map to steering. Shot and speech detection make a natural custom MCP server (Faxi's move). Overnight backlog processing is a natural Crew app.

**Criteria map:** Impact (legal mandate plus human need), Technological Implementation (PBT, custom MCP, critic agent, Crew, your own Power), Design (projection-booth timeline), Innovation (proof-carrying timing, intertitle reading), Presentation (the eyes-closed Nosferatu moment).

**Core wow / demo moment.** The screen goes black. The judge hears only music over Nosferatu (1922). The same 40 seconds replay with Ghost Narrator: "Orlok's shadow climbs the stairwell wall. A clawed hand stretches toward the door." The timeline appears with every line sitting inside a measured gap, and a badge reads "10,000 generated soundtracks, 0 overlaps."

**Kiro-heavy workflow**

- **Specs:** a `ghost-narrator` feature spec with EARS requirements for shot detection, gap detection, drafting, review, export and playback, plus correctness properties in `design.md`. One bugfix spec for a real defect. A likely candidate: cue drift when a silent film runs at 18 fps instead of 24.
- **Steering:** `description-guidelines.md` paraphrasing the [DCMP Description Key](https://dcmp.org/learn/623-description-key---about-the-key) (present tense, active voice, describe what is seen, name a character once identified, read on-screen text); `timing.md` (words-per-second budget, when to switch to extended description). Reuse `accessibility.md`, `evidence.md` and `security.md` from this repo.
- **Hooks:** on edits to `lib/timing/**`, run the fast-check suite and report the shrunk counterexample; on edits to `*.vtt`, validate cues against the stored speech map; on new docs containing `<video` without a descriptions track, ask the agent to draft one (a WCAG 1.2.5 lint); before demo recording, play the seeded clip in Playwright and assert cue order.
- **MCP:** build `projectionist-mcp` with `detect_shots`, `detect_speech`, `extract_frames`, `ocr_intertitles` and `render_mix`. The backend and Kiro both use it during development. Add Context7 for WebVTT, Web Audio and ffmpeg docs.
- **Custom agents and sub-agents:** `describer-critic` checks every draft against the guidelines; `continuity-keeper` keeps character names consistent; parallel sub-agents draft shots.
- **Property-based tests:** no standard cue overlaps detected speech; every cue fits its window at the configured rate or is marked extended; cues never overlap each other; WebVTT serialize/parse round-trips; shrinking a gap never makes an infeasible cue feasible; total extended pause stays under the budget.
- **Powers:** use Context7. Package Ghost Narrator's steering and MCP server as your own Kiro Power, so a developer can ask Kiro to "describe the videos in this docs site."
- **Kiro Crew:** a separate "Night Projectionist" app repo: `app.json` with an agent, a nightly cron that drafts descriptions for a folder or playlist, a dashboard page with minutes described versus awaiting review, and a Slack ping to the describer.
- **CLI and Web:** run the property suite and spec tasks from Kiro CLI in CI; use Kiro Web for parallel sandboxed tasks (the WebVTT parser while the IDE works on the UI); record how the surfaces differed.

**Technical differentiation**

1. **Proof-carrying timing.** A solver places each line inside a measured silence window, and the property suite shows it holds for generated soundtracks.
2. **Silent-film intertitles.** OCR the title cards, translate them, and read them aloud. Blind viewers cannot read intertitles today.
3. **Describer workflow.** Approve, edit or reject each cue with a reason and an audit trail (reuse the Necromancer review gate and audit log).
4. **Extended description.** An open web component that pauses the video when a line cannot fit (WCAG 1.2.7, AAA).
5. **Outputs.** A WebVTT descriptions track, a mixed MP4 with ducking, and an overlay mode for public YouTube videos that never copies the video (the approach YouDescribe uses).
6. **A public good.** Publish CC0 description tracks for five to ten public-domain silent horror films.

**Risk level and feasibility: Medium.**

- Vision-model errors: required human approval, confidence flags, a cast list as input, the critic agent.
- ffmpeg hosting: run the worker as an AWS Lambda container image (or a small always-on task), cap uploads at two minutes, pre-process the seeded demo projects.
- Copyrighted music hiding in "public domain" prints: use the Internet Archive [Nosferatu print with the score removed](https://archive.org/details/NosferatuSilent), add your own or CC0 music, and check the rights note on the Library of Congress page before using Edison's [1910 Frankenstein](https://www.loc.gov/item/2017600664/).
- "AI replaces describers" criticism: present it as a describer's tool, cite the DCMP guidelines, quote a blind tester.
- The tool itself must be accessible: describers include blind professionals. Make the cue list (not the waveform) the primary, keyboard-operable editor.

**Stretch ideas:** neural voices (Amazon Polly keeps the stack on the sponsor's cloud), multilingual description, a "described Nosferatu" screening with a blind film club, publishing the Power, a reviewer-quality dashboard that compares drafts with the [YuWA](https://pmc.ncbi.nlm.nih.gov/articles/PMC10956524/) archive of volunteer descriptions.

---

### #2 · HIGHEST PRIORITY · The Ferryman

**Category:** Costume Contest (primary). Frankenstein is the alternative framing.

**Pitch:** The Ferryman helps the person left with a loved one's digital life: it finds their accounts from an email export, explains each platform's official process for closing or memorializing an account with the source cited, drafts the requests, and keeps following up until every account has crossed over.

**Why it has high win potential**

- **Universal, measured pain.** Empathy's research reports that families spend about 12.5 months on financial matters at roughly 20 hours a week ([source](https://www.empathy.com/employer-resources/probate-is-like-a-second-job-for-employees-who-have-suffered-a-loss)), and that settling everything can take up to 20 months ([source](https://www.empathy.com/blog/introducing-the-grief-tax-research-report)).
- **Distinct from adjacent 2026 entries.** Phylactery and DeadBolt require the person to prepare before death. The Ferryman covers the common case, when nobody prepared.
- **A theme with dignity (pattern 4).** A night river of lanterns: each lantern is an account, and crossing it is the action. No gore.
- **Crew fits naturally:** follow-ups run for weeks.
- **Startup potential:** a clear buyer (executors, estate attorneys, life insurers' bereavement programs).

**Core wow / demo moment.** Drop a synthetic mail export. Lanterns rise on a dark river: 63 accounts, sorted by urgency. Bank and card accounts come first because of fraud risk, then recurring charges, then social profiles, then cloud photo libraries to rescue before deletion. Click one: the official policy page with its retrieval date, the documents needed, a pre-filled request. "Ferry it across" moves it to the tracker, and the Crew bot follows up 14 days later.

**Kiro-heavy workflow**

- **Specs:** account discovery, policy retrieval with citations, request drafting, follow-up states, and correctness properties.
- **Steering:** grief-aware tone; "never invent a platform policy; link the official page and its retrieval date"; local-first privacy with no upload by default.
- **Hooks:** when a policy file changes, re-validate every citation link; when a letter template changes, render all letters and show the diff.
- **MCP:** an mbox/Takeout parser server; a policy-snapshot server that fetches and stores official help pages.
- **Custom agents:** `policy-researcher` (citations only), `letter-drafter`, `privacy-reviewer`.
- **Property-based tests:** discovery deduplication is stable under message order; no account receives two closure requests; any account with financial signals ranks above every social account; no request leaves without the executor's approval.
- **Kiro Crew app:** follow-up scheduler, deadline heartbeats, a weekly digest for siblings sharing the work.

**Technical differentiation:** discovery from receipts and sign-up emails (most executors don't know which accounts exist), a dated citation per platform, one tracker across dozens of companies, parsing done in the browser.

**Risk level and feasibility: Medium.** Sensitive subject; policy accuracy (cite and date everything, show "verify" when unsure); stay on the right side of legal advice; synthetic data only in the demo.

**Stretch ideas:** a shared executor space for siblings; a printable document packet; guidance links for platform legacy features (Google Inactive Account Manager, Apple Legacy Contact); credit-bureau deceased-flag steps.

---

### #3 · HIGHEST PRIORITY · Skelly Kit

**Category:** Skeleton Crew.

**Pitch:** A Kiro-native starter kit for microcontroller projects, where coding agents usually guess pins and timings: describe a prop in a spec, and Kiro wires sensors, servos and audio on an ESP32, verifies the behavior in a browser simulator, then flashes the board. Two very different builds prove it: a talking skull that turns toward visitors, and a visual doorbell for Deaf and hard-of-hearing households.

**Why it has high win potential**

- It copies the grand-prize pattern exactly: a template whose real power appears when you open it in Kiro, built for a domain where agents hallucinate.
- *Inference:* Skeleton Crew is the least contested category, and the 2025 overall winner was a skeleton.
- A physical object moving on camera is the strongest Presentation asset in this list.
- The second app adds a genuine accessibility use, which lifts Potential Impact above "hobby kit."

**Core wow / demo moment.** A skull on the desk turns its head and speaks a line when the judge walks into frame. Cut to the same firmware running in a browser simulator. Cut to the doorbell flashing a lamp.

**Kiro-heavy workflow**

- **Hooks:** a new peripheral driver file is registered in the hardware layer, gets a simulator test and a README entry (InteractionKit's move); on firmware save, compile and run the simulator test.
- **Steering:** board pin maps, power-budget rules, "never block in `loop()`."
- **MCP:** a serial-monitor and simulator-CLI server; Context7 for library docs.
- **Property-based tests:** servo angles stay inside safe limits for any input sequence; debounce never double-triggers inside N ms; muted state never plays audio.
- **Power:** package the embedded best practices as a Kiro Power.
- **Kiro Crew:** a heartbeat that watches device telemetry and alerts when the doorbell goes offline.
- **Structure:** `/core`, `/apps/talking-skull`, `/apps/visual-doorbell` (two app folders are mandatory).

**Technical differentiation:** firmware verified in a simulator by Kiro hooks before it touches hardware; the kit, not the prop, is the product.

**Risk level and feasibility: High for a software-only builder.** Hardware debugging eats days. Go simulator-first (for example Wokwi; check its CI terms), buy an ESP32 dev board, one micro servo, a PIR sensor and a small speaker (about $25), and let judges test in the simulator. The rules allow the sponsor to request physical access to uncommon hardware.

**Stretch ideas:** a third app (a plant-watering monitor) to show range; a library of prop specs others can remix.

---

### #4 · HIGHEST PRIORITY · Spectral Broadcast

**Category:** Resurrection. Slow-scan television (SSTV) has sent images as sound since the late 1950s.

**Pitch:** Send photos and short notes as audio tones over anything that carries a voice (a walkie-talkie, a landline call, a ham radio), and decode them back into images in a browser, so field teams can share pictures when data networks are down.

**Why it has high win potential**

- No 2026 overlap found.
- Pattern 2 at full strength: the judge has never watched a photograph come out of a sound. The tones sound like a ghost transmission, so the theme is the medium.
- An excellent PBT showcase (encode/decode round trips under generated noise).

**Impact caveat.** The audience (emergency-response volunteers, rural clinics, amateur-radio emergency groups) is real but small. Spend 30% of the video on one concrete persona and one real scenario.

**Core wow / demo moment.** Phone A plays a 36-second screech into a walkie-talkie. Phone B's browser paints a photo of a flooded street line by line, then shows a triage card (street sign text read from the image, visible hazards) marked "unverified."

**Kiro-heavy workflow**

- **Property-based tests:** decode(encode(image)) stays within an error bound under generated noise, clock drift and dropouts; the header parser never crashes on random bytes.
- **Hooks:** a DSP change runs the recorded-audio regression corpus; a UI change runs accessibility checks.
- **Steering:** amateur-radio rules (no encryption on ham bands, callsign identification) and safety wording.
- **MCP:** a WAV-analysis server so Kiro can inspect spectrograms while debugging.
- **Kiro Crew:** decode a recorded net overnight and post the images to a team channel.

**Technical differentiation:** browser-only encode and decode with Web Audio, framing that works over any voice channel, error correction, and triage that never invents facts.

**Risk level and feasibility: Medium.** DSP correctness takes time. Existing apps (for example Robot36 on Android) already decode SSTV, so the novelty must live in the team workflow and browser reach.

**Stretch ideas:** browsers relaying images to each other; an installable offline app.

---

### #5 · HIGHEST PRIORITY · Hexed Cart

**Category:** Costume Contest.

**Pitch:** A playable haunted shop built from the documented dark-pattern taxonomy, where every attempt to check out is cursed by a real trick, plus an Exorcist Lens extension that labels the same tricks on real checkout pages with evidence.

**Why it has high win potential**

- Pattern 4 at full strength: the judge gets tricked live, then learns why.
- Real data: Princeton's crawl of about 11,000 shopping sites found 1,818 dark-pattern instances across 15 types ([Mathur et al.](https://webtransparency.cs.princeton.edu/dark-patterns/)). Real stakes: the FTC's [$2.5 billion Amazon Prime settlement](https://search.ftc.gov/news-events/news/press-releases/2025/09/ftc-secures-historic-25-billion-settlement-against-amazon) in September 2025 over enrollment and cancellation tricks.
- A strong Best Demo candidate.

**Crowding warning.** [Dark Pattern Manor](https://github.com/tahaexe/dark-pattern-manor) already ships a spot-the-trick game. Pursue this only if the lens on real sites is the core and the shop is the onboarding.

**Core wow / demo moment.** The judge adds a $19 lamp. A countdown timer, a pre-ticked "ghost insurance" add-on and a "No thanks, I enjoy being haunted" button push it to $41. Lens on: each trick glows with its name, its type, and how it works on you.

**Kiro-heavy workflow:** a spec per detector; property-based tests that keep detectors silent on generated benign interfaces (a false-positive bound) and firing on every injected pattern; hooks that run the detector corpus on the shop's pages; Playwright MCP to crawl sample pages; steering that forces "possible dark pattern" wording with citations; a Crew job that re-scans a watch list weekly and diffs the results.

**Technical differentiation:** detectors grounded in a published taxonomy, with evidence per finding and measured false-positive rates.

**Risk level and feasibility: Medium.** False positives on real sites; avoid naming and shaming in the video (use your own shop and anonymized fixtures).

**Stretch ideas:** a cancellation-flow audit (the "roach motel" detector); an evidence export for consumer-protection complaints.

---

### #6 · The Possession Test (evolve the current repo)

**Category:** Frankenstein.

**Pitch:** An AI agent that can only perceive what assistive technology exposes (the accessibility tree and the keyboard) tries to finish your critical journeys; where it gets lost you see why, the Necromancer proposes a fix, and the agent tries again. The same fixes help AI shopping agents, which read the same tree.

**Why it is not higher.** It has the lowest switching cost, and the timing is real: Chrome's team says agents use the accessibility tree as their primary data model ([source](https://developer.chrome.com/blog/agent-ready-toolkit)), and [WebAIM's 2026 survey](https://webaim.org/projects/million/) found detectable WCAG failures on 95.9% of the top million home pages. But five 2026 entries already audit and repair accessibility, two of them with Playwright and the accessibility tree, and Chrome publishes an agent-readiness toolkit.

**Core wow / demo moment.** A ghost cursor narrates: "I hear a button with no name. I can't find a way out of this dialog." A patch lands, the agent tries again, and the order goes through.

**Kiro-heavy workflow:** the existing spec, steering and agent roles; property-based tests on traversal termination and patch safety; a Crew bot that patrols production nightly; a Kiro Power for developers.

**Technical differentiation:** goal-directed journeys under restricted perception, deterministic replays of the agent's path, and verify-after-fix.

**Risk level and feasibility: Medium-high** (agent nondeterminism, Playwright hosting, a crowded lane).

**Stretch ideas:** an agent-readiness score for e-commerce. Choose this only if you refuse to pivot, and then cut every static-only feature.

---

### #7 · Recall Reaper

**Category:** Frankenstein.

**Pitch:** Scan pantry or food-bank shelves and receipts; Recall Reaper matches products and lot codes against live FDA and USDA recall feeds and re-checks the inventory every day.

**Why it has potential:** clear safety value, open data (openFDA food enforcement, USDA FSIS recalls), a natural Crew heartbeat, and a reaper metaphor that makes status obvious. Food banks receive donated stock with unknown recall status. No 2026 overlap found.

**Core wow / demo moment:** the camera finds a jar, its outline turns red, and the recall notice, the affected lot range and what to do appear.

**Kiro-heavy workflow:** a spec for matching rules and alert states; property-based tests on lot-range matching ("unknown lot" never returns "safe," ranges are inclusive at both ends, date-code formats round-trip); an MCP server that wraps the recall APIs so Kiro can test against live data; a hook that replays a corpus of past recalls after every matcher change; a Crew daily heartbeat; steering that bans the word "safe" in favor of "no active recall matched."

**Technical differentiation:** lot-code and date-code matching instead of product-name matching alone, an inventory that is re-checked every day rather than once at scan time, and a three-state answer (recalled, not matched, cannot verify) that never overclaims.

**Risk level and feasibility: Medium.** Lot-code formats vary and recall text is messy.

**Stretch ideas:** SMS alerts for a pantry's clients; a shared watch list across food banks in one region.

---

### #8 · Party Line

**Category:** Resurrection.

**Pitch:** Bring back the rural party line as a daily call-in circle for isolated older adults: dial one number from any phone and join neighbors in a hosted conversation; an AI operator greets regulars, keeps time, and tells family when someone stops calling.

**Why it has potential:** the U.S. Surgeon General's 2023 advisory named loneliness a public-health epidemic, and the phone is the device this audience trusts (Faxi's pattern).

**Core wow / demo moment:** a 1930s switchboard dashboard whose plugs light up as callers join, with live captions of the circle.

**Kiro-heavy workflow:** Crew schedules the circles and runs attendance heartbeats; property-based tests on consent rules (no recording before the announcement, no family alert without the caller's opt-in); an MCP server for telephony; steering for elder-safe language.

**Technical differentiation:** a scheduled group call from any phone instead of another app or smart speaker, an AI that only hosts and never replaces the people on the line, and missed-call heartbeats that turn absence into a gentle check-in.

**Risk level and feasibility: Medium-high.** It reads as a Faxi sequel; live multi-party voice AI is hard; telephony costs money; recording consent and moderation need a human in the loop; phone calls are hard to show in a video.

**Stretch ideas:** themed circles (gardening, faith, old songs); a browser call-in path for judges outside the US.

---

### #9 · Headstone Whisperer

**Category:** Frankenstein.

**Pitch:** Photograph a weathered gravestone a few times with a flashlight held at low angles; Headstone Whisperer reconstructs the inscription with per-letter confidence and links candidate public records before erosion erases it.

**Why it has potential:** a perfect theme, a real volunteer community (genealogists, cemetery-preservation groups), and an uncertainty-first design.

**Core wow / demo moment:** five flashlight photos of an unreadable stone fuse into one relief image; letters appear one by one with confidence shading, and a possible match in a public death index shows up beside them, labeled "candidate."

**Kiro-heavy workflow:** a spec for capture, fusion and transcription; property-based tests on confidence aggregation (adding a photo never lowers the confidence of a letter that all photos agree on); an MCP server for public records; steering against inventing dates or names.

**Technical differentiation:** low-angle-light fusion from an ordinary phone, per-letter confidence instead of a single guessed transcription, and candidate record links that are never presented as facts.

**Risk level and feasibility: Medium-high.** Multi-angle image fusion is hard, and Find a Grave and BillionGraves already exist.

**Stretch ideas:** a cemetery-wide survey mode for volunteer groups; exporting transcriptions to existing memorial sites.

---

### #10 · Zombie Property Radar

**Category:** Frankenstein.

**Pitch:** Combine a city's open data (code violations, tax delinquency, utility shutoffs, vacancy) to find "zombie" houses and generate land-bank acquisition dossiers with the evidence for each.

**Why it has potential:** civic value and public datasets, which the 2026 Innovation criterion names explicitly.

**Core wow / demo moment:** a night map of one city where houses flicker as their signals stack up; click one and a ready-to-send dossier opens with every record that put it there.

**Kiro-heavy workflow:** a spec for the scoring model and dossier contents; property-based tests that a house's score never rises when a signal is removed; MCP servers for the city's open-data portals; a Crew weekly refresh that flags newly qualifying properties.

**Technical differentiation:** cross-dataset evidence per address and a generated dossier, instead of a heat map that leaves the work to the user.

**Risk level and feasibility: Medium.** Data coverage varies by city, and it can easily look like a dashboard. The dossier has to be the product.

**Stretch ideas:** a neighbor-report intake so residents can add evidence; a second city to prove the pipeline generalizes.

---

### 3.11 Killed or demoted, with the evidence

| Idea | Verdict | Evidence |
|---|---|---|
| Accessibility Necromancer as a static HTML repair workbench | Kill | Ghostlight, Phantom Audit, Kiro A11y Agent, Accessibility Radar, ReForge-AI (2026) |
| Graveyard Shift Responder (incident response) | Kill | necro-ops, BugMortem, an incident cockpit (2026) |
| Resurrection Radio (offline community network) | Demote | Afterlight BBS, aftertext (2026) |
| The Exorcist's Workbench (spreadsheet repair) | Kill | FrankenData, Suture (2026) |
| The Bone Orchard (generic workflow skeleton) | Kill | Agent Skeleton Framework stalled in 2025; RunSkeleton and Bare Bones in 2026 |
| The Familiar Forge (prompt-to-app) | Kill | "AI generates X" stalled in 2025; self-referential Kiro tooling |
| The Consent Coffin (AI data lineage) | Demote | Abstract, no named person, hard to show in 3 minutes |
| Data-broker removal | Kill | California's [DROP](https://privacy.ca.gov/2026/08/half-a-million-californians-have-signed-up-for-drop-to-delete-their-personal-information-from-data-brokers/) has had brokers processing deletions since August 1, 2026 (654 brokers, 500,000+ sign-ups) |
| The Memory Crypt (family archive) | Demote | Chimera (2025) and 2026 legacy entries; large scope |
| CPR coach | Kill | Lazarus (2026) |
| Morse and one-switch AAC | Kill | dit, ghost-tap (2026) |
| Cassette rescue | Demote | Side-A cassette language lab (2026) plus memory-archive overlap |
| Dream journaling and wellness companions | Kill | Crowded, high safety burden, weak proof of use |
| Retro OS/app/browser clones, COBOL/PHP modernizers, haunted dev dashboards, AI story/game/course generators, portfolios | Kill | Zero scored prizes in 2025; crowded again in 2026 |

---

## 4. Category-Specific Opportunity Map

### Resurrection

- **What won in 2025:** Faxi and BlueKai. The dead technology was the interface for people who already own or trust it, AI did the work invisibly behind it, and the device appeared in the demo.
- **Best 2026 angles:** Ghost Narrator (silent film plus HTML's unused description track), Spectral Broadcast (SSTV), Party Line; services for feature phones or landlines aimed at people without smartphones; web standards that browsers specified but never implemented.
- **Already crowded in 2026:** teletext, HyperCard, the Z-machine, telephone exchanges, bulletin boards, link rot, COBOL, 80s typing games, cassettes.
- **Test:** remove the nostalgia. If the old technology does not reach someone that today's technology fails, it is a costume, not a resurrection.

### Frankenstein

- **What won in 2025:** UnitSet (six tools merged into one creation loop) and rumorNet (network-level signals plus post-level forensics, with agents transplanted from MCP servers into Lambda).
- **Best 2026 angles:** a vision model plus audio signal processing plus a constraint solver (Ghost Narrator's alternative framing); email forensics plus cited policy retrieval plus a follow-up bot (The Ferryman's alternative framing); public-dataset fusion with an action at the end (Recall Reaper, Zombie Property Radar).
- **Already crowded:** multi-LLM "agent suites," MCP routers, incident morgues, accessibility auto-fixers.
- **Test:** delete one component. If the product still works, the stitch was decoration.

### Skeleton Crew

- **What won in 2025:** InteractionKit (grand prize) and Impulse Kit (category prize plus Most Creative). Each had a small core for a domain where AI struggles or for a research-backed mechanic, Kiro hooks or specs that extend the core, and two or three apps in clearly different domains.
- **Best 2026 angles:** Skelly Kit; a reusable research mechanic in the style of Go/No-Go; a "described media" core that powers both video description and live-event description.
- **Already crowded:** generic agent frameworks, CRUD generators, data-explorer skeletons (Bare Bones, RunSkeleton).
- **Test:** could a stranger add a third app in an afternoon using your hooks? Show it happening. Two separate app folders are mandatory.

### Costume Contest

- **What won in 2025:** Seance (category prize) and SpookBnB (3rd overall). The costume was the mechanic, the sound design carried mood, and a reveal switched between two modes.
- **Best 2026 angles:** The Ferryman's lantern river; Hexed Cart, if the real-site lens is the core; Ghost Narrator's projection booth, if you choose to enter it here instead.
- **Already crowded:** haunted landing pages, escape-room dark modes (Upside Down Escape exists), accessibility auditors in costume (Ghostlight, Phantom Audit), portfolios, weather apps, photo booths.
- **Test:** switch the theme off. If no function is lost, redesign it. Respect `prefers-reduced-motion`, caption every sound, and never spring a jump scare the user did not opt into.

---

## 5. Final Recommendation

### 5.1 Pursue Ghost Narrator, entered in Resurrection

| Criterion (20% each) | Why Ghost Narrator scores |
|---|---|
| Potential Impact | Blind and low-vision viewers gain access to video; institutions get a practical path to WCAG 1.2.5 before the April 2027 ADA Title II date |
| Technological Implementation | Kiro does load-bearing work: a custom MCP server, PBT on timing, a describer-critic agent, hooks that lint videos, a Crew app, and your own Power |
| Design | A projection-booth timeline where each line visibly sits in a gap; fully operable by keyboard and screen reader, because some describers are blind |
| Innovation/Idea | No public 2026 entry found touches audio description; proof-carrying timing and intertitle reading set it apart from commercial tools too |
| Presentation | Forty seconds of Nosferatu with the judge's eyes closed is the most memorable moment available to you |

The Ferryman scored within 10%. Ghost Narrator wins on the sharper demo, the cleaner category fit, and the larger share of reusable work from this repo.

### 5.2 What to do with the Accessibility Necromancer work

- **Reuse, by copying into a new repo and listing the reused modules in the README:** the review gate (approve, reject with a reason), audit log and export, hash-checked versioning, the Supabase session model and migration, the fast-check harness, CI and test scripts, the Gothic Technical Workbench design tokens, the `accessibility.md`, `evidence.md` and `security.md` steering, the agent-role structure, and the honest-uncertainty rule (low-confidence cues stay "unverified").
- **Drop:** static HTML scanning, the F1 to F4 rules, the fixture pages.
- **Eligibility:** this repo's root commit 6cf6100 is dated November 11, 2026 (an earlier version of this note said November 10, which this history does not show), inside the submission period. Reusing its code in a new 2026 project is allowed. Disclose it anyway.
- **Fallback:** if the 48-hour gate below fails, switch to The Ferryman, not the Possession Test. The web-accessibility lane is already full.

### 5.3 Immediate next actions (48-hour validation gate, by Friday, November 13)

1. Download the [score-removed Nosferatu print](https://archive.org/details/NosferatuSilent) and cut a 60 to 90 second clip (the staircase shadow sequence works well).
2. Build the spike: ffmpeg scene detection, one frame per shot, vision-model drafts, a rate budget, text-to-speech, a WebVTT file, playback with speech synthesis in a plain HTML player.
3. Write the first three properties with fast-check (no overlap with speech, fits the window, WebVTT round-trip) and run them.
4. Play the result for at least one blind or low-vision person (a YouDescribe volunteer group, a local NFB or ACB chapter, or r/Blind) and, if you can, one working describer. With permission, record what they say.
5. **Kill criteria:** if, after prompt tuning, more than about 40% of drafted lines are wrong or useless on silent footage, or if you cannot produce a described 60-second clip by November 13, switch to The Ferryman.
6. Request the Kiro credits now if you have not (deadline December 1, 12:00 PM PT).

### 5.4 Build plan to December 4

| Dates | Goal | Done when |
|---|---|---|
| Nov 14 to 16 | Skeleton: new repo, MIT license visible in the About panel, `.kiro/` spec and steering written first; upload, shots, drafts, cue list, WebVTT export, player; deploy | A stranger can describe a 60-second clip end to end on the public URL |
| Nov 17 to 21 | Core: timing solver and property suite, describer review gate, critic agent, intertitle OCR, extended-description player | 10,000-case property runs pass, and one real counterexample was found and fixed (keep the seed) |
| Nov 22 to 25 | Kiro depth: `projectionist-mcp`, hooks, the bugfix spec, the Night Projectionist Crew app repo, your Power | Every Kiro artifact has a commit and a line in the evidence table |
| Nov 26 to 29 | Polish: projection-booth UI, keyboard and screen-reader pass, second demo on a lecture video you recorded yourself, second round with a blind tester | Feature freeze on November 29 |
| Nov 30 to Dec 1 | Code lock; README, `KIRO_USAGE.md`; record the video twice | Video under 2:55, every sound owned or CC0 |
| Dec 2 | dev.to blog post that says it was written for Kiroween 2026; a social post you wrote yourself that starts with #KiroweenHackathon26; complete the Devpost draft | All links live and public |
| Dec 3 | Submit | At least 24 hours before the deadline |
| Dec 4 | Buffer only | |

### 5.5 Kiro evidence checklist for the new repo

```text
/.kiro/
  specs/ghost-narrator/            requirements.md (EARS), design.md (correctness properties), tasks.md
  specs/fix-silent-fps-drift/      a real bugfix spec
  steering/                        product, description-guidelines, timing, accessibility, evidence, security
  hooks/                           pbt-on-timing-change, validate-vtt, video-without-descriptions, demo-regression
  agents/                          describer-critic, continuity-keeper, timing-auditor
  settings/mcp.json                projectionist-mcp, context7
/mcp/projectionist/                the custom MCP server
/power/ghost-narrator/             the packaged Kiro Power
/evidence/                         redacted hook logs, PBT seeds and fixes, Crew run outputs
KIRO_USAGE.md                      the eight official questions as headings, each answered with a path and proof
```

Write hooks and agents in whatever format your Kiro version generates. Keep the Crew app in its own GitHub repo (`night-projectionist`) and link it in the Best Kiro Crew App field.

### 5.6 The three-minute demo script

The persona below is illustrative; replace it with a real person you interview.

| Time | Screen | Voice-over |
|---|---|---|
| 0:00 to 0:15 | Black screen, music only | "This is Nosferatu the way a blind viewer gets it. Music, and nothing else." |
| 0:15 to 0:35 | Persona card: an accessibility coordinator at a public university with 3,800 lecture videos and an April 2027 deadline | "Most video has no audio description. Human description is slow, and browsers still don't speak the description tracks HTML defined years ago." |
| 0:35 to 1:05 | Drop the clip; shots, speech gaps and title cards appear on the timeline | "Ghost Narrator finds every shot, every silence, every title card." |
| 1:05 to 1:40 | Drafts appear; the critic flags "menacing" as interpretation; the describer edits and approves; a long line turns amber and the solver proposes an extended pause | "AI drafts. A person approves every word. The solver proves each line fits." |
| 1:40 to 2:10 | The described clip plays over a dark screen | Narration in the dark |
| 2:10 to 2:30 | A lecture video through the same flow; export WebVTT; the Kiro hook flags a `<video>` with no description track in a docs repo | "The same pipeline handles the lecture library." |
| 2:30 to 2:50 | The PBT counterexample (two lines overlapped at a shot cut) and its fix; the Crew dashboard: 20 videos drafted overnight, 6 awaiting review | "Specs, hooks, our MCP server and a Crew app built this, and caught that bug before you did." |
| 2:50 to 3:00 | Title card | "Every video deserves a narrator in the dark." |

### 5.7 Bonus prize plan

- **Best Demo:** captions on the video, tested on a laptop speaker, no dead air.
- **Best Kiro Crew App:** the Night Projectionist repo, linked in the form.
- **Bonus Blog:** a dev.to post such as "How property-based tests proved our narrator never talks over the actors," stating it was written for Kiroween 2026.
- **Social Blitz:** start the post with #KiroweenHackathon26 and write it yourself; the rules score original insight over AI writing.
- **Best Startup:** only if you are genuinely founding it, with a website and a LinkedIn profile.
- **Best Ghost of Kiroween Past:** only if you registered for Kiroween 2025.

### 5.8 Risk register

| Risk | Mitigation |
|---|---|
| The vision model misdescribes footage | Human approval on every line, confidence flags, the critic agent, a cast list as input |
| Copyrighted audio inside a public-domain print | Use the score-removed print; your own or CC0 music; list every asset and license in the README |
| ffmpeg and hosting complexity | A Lambda container image or small always-on task, a two-minute upload cap, pre-processed seeded projects |
| Hosting cost and abuse | AWS Budgets alarms at $25 and $50; cache frame descriptions; cap or gate any public generation; keep everything online until Jan 29, 2027 |
| Accessibility advocates object to AI description | Present it as a describer's tool, follow the DCMP guidelines, quote a blind tester |
| The tool itself is inaccessible | Reuse the accessibility steering; make the cue list the primary editor; test with a screen reader |
| Scope creep (YouTube overlay, languages) | Treat both as stretch work after the November 29 freeze |
| Running out of time | Hold the November 13 gate and the November 29 freeze without exceptions |

The narrative judges should repeat after watching: **"Blind viewers got silence. Ghost Narrator gave them a narrator, a person approved every word, and the tests prove it never talks over the film."**

---

## Sources

**Kiroween 2025**

- Event and rules (archived): [kiroween-2025.devpost.com](https://kiroween-2025.devpost.com/); [2025 rules snapshot](https://web.archive.org/web/20251201000000/https://kiroween.devpost.com/rules); [Kiro launch post](https://kiro.dev/blog/kiroween-2025/)
- Gallery in prize order: [page 1 snapshot](https://web.archive.org/web/2026id_/https://kiroween.devpost.com/project-gallery), [page 2](https://kiroween-2025.devpost.com/project-gallery?page=2), [page 3](https://kiroween-2025.devpost.com/project-gallery?page=3)
- Scored-prize projects: [InteractionKit](https://devpost.com/software/kiro-interactionkit) ([repo](https://github.com/Harpita-P/Kiro-InteractionKit)), [UnitSet](https://devpost.com/software/unitset), [SpookBnB](https://devpost.com/software/spookbnb-when-dark-mode-gets-truly-dark), [Faxi](https://devpost.com/software/faxi-16iecy), [rumorNet](https://devpost.com/software/rumornet) ([repo](https://github.com/madsift/rumornet)), [Impulse Kit](https://devpost.com/software/impulse-kit), [Seance](https://devpost.com/software/seance), [Splat-n-Treat](https://devpost.com/software/splat-n-treat) ([repo](https://github.com/yosun/worldnotes)), [BlueKai](https://devpost.com/software/bluekai-bluesky-on-a-flip-phone) ([repo](https://github.com/kevinl95/BlueKai))

**Kiroween 2026 and Kiro**

- [Overview, prizes and criteria](https://kiroween.devpost.com/); [rules](https://kiroween.devpost.com/rules); [gallery (unpublished)](https://kiroween.devpost.com/project-gallery)
- Kiro features: [docs overview](https://kiro.dev/docs/), [Crew](https://kiro.dev/docs/crew/), [Crew apps](https://kiro.dev/docs/crew/apps/), [Crew browser](https://kiro.dev/docs/crew/features/browser/), [powers](https://kiro.dev/powers/)

**Facts used in topic arguments**

- Vision: [WHO fact sheet](https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment); [GBD 2020 estimates](https://pmc.ncbi.nlm.nih.gov/articles/PMC7820390/)
- Accessibility law and data: [ADA Title II extension](https://www.federalregister.gov/documents/2026/04/20/2026-07663/extension-of-compliance-dates-for-nondiscrimination-on-the-basis-of-disability-accessibility-of-web); [European Accessibility Act summary](https://eur-lex.europa.eu/EN/legal-content/summary/accessibility-of-products-and-services.html); [WebAIM Million 2026](https://webaim.org/projects/million/); [W3C technique H96](https://www.w3.org/WAI/WCAG22/Techniques/html/H96); [Able Player](https://ableplayer.github.io/ableplayer/); [Chrome agent-ready toolkit](https://developer.chrome.com/blog/agent-ready-toolkit)
- Audio description: [DCMP Description Key](https://dcmp.org/learn/623-description-key---about-the-key); [YuWA dataset](https://pmc.ncbi.nlm.nih.gov/articles/PMC10956524/); [Northeastern on YouDescribe and AI](https://news.northeastern.edu/2025/06/27/video-accessibility-blind-users-ai); [Wistia extended description pricing](https://updates.wistia.com/publications/expand-accessibility-with-standard-and-extended-audio-descriptions); [Verbit ADA Title II guide](https://verbit.ai/blog/captioning/how-to-add-audio-description-to-hundreds-of-videos-a-practical-plan-for-ada-title-ii-compliance/)
- Public-domain films: [Nosferatu, score removed](https://archive.org/details/NosferatuSilent); [Frankenstein (1910) at the Library of Congress](https://www.loc.gov/item/2017600664/)
- Estates: [Empathy, probate time](https://www.empathy.com/employer-resources/probate-is-like-a-second-job-for-employees-who-have-suffered-a-loss); [Empathy, The Grief Tax](https://www.empathy.com/blog/introducing-the-grief-tax-research-report)
- Dark patterns: [Princeton dark patterns study](https://webtransparency.cs.princeton.edu/dark-patterns/); [FTC Amazon settlement](https://search.ftc.gov/news-events/news/press-releases/2025/09/ftc-secures-historic-25-billion-settlement-against-amazon)
- Data brokers: [California DROP update](https://privacy.ca.gov/2026/08/half-a-million-californians-have-signed-up-for-drop-to-delete-their-personal-information-from-data-brokers/)
- 2026 competitors: GitHub repository search for "kiroween 2026" (313 results on November 11, 2026) and the repos linked in section 2.3

*Content from these sources was rephrased for compliance with licensing restrictions. Project details come from each team's public Devpost story or repository. Prize labels were read from Devpost project pages, except InteractionKit's, which comes from its repository description.*
