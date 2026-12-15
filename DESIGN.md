# TenderIQ AI — Design & UI/UX Specification (`DESIGN.md`)

> **Version:** 1.0 (Phase 1 MVP)  
> **Scope:** Strict visual, layout, component, and interaction standards for TenderIQ AI.

---

## 1. Tech Stack & Core Libraries

- **Framework:** Next.js 15+ (App Router, React 19, TypeScript strict mode)
- **Styling:** Tailwind CSS v4 (CSS custom properties + utility tokens)
- **UI Primitives:** `shadcn/ui` (Radix-accessible primitives: `Sheet`, `Tabs`, `Select`, `Badge`, `Button`, `Input`, `Switch`, `Checkbox`, `Tooltip`, `Separator`, `Progress`, `ScrollArea`)
- **Icons:** `lucide-react` (1.5px–1.75px stroke weight, `16px` inline, `18px` nav, `20px` header)
- **Typography:**
  - **UI Sans:** `Inter` / `Geist` (`font-sans`, crisp geometric sans-serif)
  - **Monospace:** `JetBrains Mono` / `Geist Mono` (`font-mono`) for Tender IDs, RFP clause references, page numbers, DPIIT/Udyam IDs
  - **Numbers:** Enforce `tabular-nums` on all currency values (`₹`), readiness scores (`0–100`), dates, and countdowns.

---

## 2. Aesthetic Philosophy

**Reference Standard:** Linear + Notion + Stripe Dashboard.  
- **Ultra-clean, calm, high-trust enterprise SaaS.** Procurement teams and founders read dense legal/RFP clauses; the interface must lower cognitive load.
- **Zero visual clutter:** No decorative gradients, no glassmorphism blur overlays, no heavy drop shadows, no flashy animations, no neon colors.
- **Surface hierarchy via subtle 1px borders and luminance shifts**, never thick dividers or heavy elevation.
- **Evidence-first clarity:** Eligibility claims must always pair a subtle semantic badge with verifiable RFP clause/page metadata.

---

## 3. Color Palette & Design Tokens

### 3.1 Core Neutrals & Accent

| Token | Hex | Tailwind / Usage |
|---|---|---|
| `--bg-canvas` | `#F8FAFC` | Main app background (`Slate 50`) |
| `--bg-surface` | `#FFFFFF` | Cards, drawers, sidebar, top bar, inputs |
| `--bg-subtle` | `#F1F5F9` | Table headers, secondary pills, hover fills, tab tracks |
| `--border-subtle` | `#E2E8F0` | All 1px card, drawer, sidebar, and table borders |
| `--border-strong` | `#CBD5E1` | Input hover/focus borders, active outline buttons |
| `--text-primary` | `#0F172A` | Headings, tender titles, primary figures (`Slate 900`) |
| `--text-secondary` | `#334155` | Body copy, RFP clause quotes (`Slate 700`) |
| `--text-muted` | `#64748B` | Labels, metadata, timestamps, helper text (`Slate 500`) |
| `--accent-primary` | `#0F766E` | Primary CTA buttons, active nav indicators, focus rings (`Deep Teal 700`) |
| `--accent-hover` | `#115E59` | Primary CTA hover (`Teal 800`) |
| `--accent-soft` | `#F0FDFA` | Active sidebar item fill, selected filter highlight (`Teal 50`) |
| `--accent-border` | `#99F6E4` | Subtle accent border (`Teal 200`) |

### 3.2 Semantic Badges (Pastel Tints Only — No Loud Neon)

All classification (`S1–S7`) and status badges use **soft pastel background + 1px tinted border + high-contrast dark text** (`text-xs font-medium px-2 py-0.5 rounded-md border`).

| Code | Classification | Background | Text | Border |
|---|---|---|---|---|
| **S1** | Fully Eligible | `#ECFDF5` | `#065F46` | `#A7F3D0` |
| **S2** | Experience Exempt | `#F0FDFA` | `#115E59` | `#99F6E4` |
| **S3** | Turnover Exempt | `#F0F9FF` | `#075985` | `#BAE6FD` |
| **S4** | Combined Relaxations | `#EEF2FF` | `#3730A3` | `#C7D2FE` |
| **S5** | Eligible w/ OEM Support | `#FFFBEB` | `#92400E` | `#FDE68A` |
| **S6** | Subject to Clarification | `#FFF7ED` | `#9A3412` | `#FED7AA` |
| **S7** | Not Eligible | `#FEF2F2` | `#991B1B` | `#FECACA` |

**Portal & Auxiliary Pills:**
- **Portal Tags (`GeM`, `CPPP`, `NICSI`, `STPI`, `BECIL`, `State eProcure`):** Neutral `#F1F5F9` background, `#334155` text, `#E2E8F0` border.
- **Urgency / Closing Soon (≤ 5 days):** `#FFFBEB` bg, `#92400E` text, `#FDE68A` border.
- **Corrigendum Alert:** `#F0F9FF` bg, `#075985` text, `#BAE6FD` border.

---

## 4. Layout Architecture

### 4.1 App Shell
- **Responsive Collapsible Left Sidebar:**
  - Desktop expanded: `240px` fixed width, `#FFFFFF` background, `1px solid #E2E8F0` right border.
  - Desktop collapsed: `64px` icon-only rail with tooltips (`⌘B` or toggle button).
  - Mobile (`< 1024px`): Slide-in drawer triggered from top bar menu button.
  - **Navigation Items (5 Core Views):**
    1. `All Tenders` (`LayoutGrid` / `FileSearch`)
    2. `Startup Opportunities` (`Sparkles` / `Rocket`)
    3. `Company Profile` (`Building2`)
    4. `Growth Simulator` (`TrendingUp`)
    5. `Tracked & Alerts` (`BookmarkCheck`)
  - **Sidebar Footer Profile Pill:** Compact card showing current Company Name, DPIIT/MSE badge, and active Turnover (`₹X Cr`), clicking navigates to `Company Profile`.

- **Clean Top Bar (`56px` height):**
  - Sticky top, `#FFFFFF`, `1px solid #E2E8F0` bottom border.
  - Left: Current view title + subtle tender count pill.
  - Center/Right: Global quick search input (`Search tender title, ID, department, or OEM...`), active Profile Context Badge (`Evaluating as: [Name] • DPIIT • ₹0 Cr`), and Alerts indicator dot if unread corrigenda exist.

- **Main Content Canvas:**
  - Background `#F8FAFC`.
  - Max width `1280px` centered (`mx-auto px-4 sm:px-6 py-6`).
  - Vertical rhythm: `space-y-5` between major sections (KPI strip → Filter bar → Tender list).

### 4.2 Slide-Over Tender Detail Drawer
- Uses right-aligned `Sheet` (`w-full sm:max-w-[700px]`, `#FFFFFF`, left border `#E2E8F0`).
- **Rule:** Main feed stays completely uncluttered; clicking any tender card opens the drawer without losing scroll position or active filters.
- **Sticky Drawer Header:**
  - Top meta row: Portal badge + Tender ID (`font-mono text-xs`) + Bookmark/Track toggle + Close button.
  - Title (`text-lg font-semibold text-[#0F172A] leading-snug`).
  - Department & Location + Deadline countdown.
  - Classification Strip: `S1–S7` semantic badge + `Bid Readiness Score` (`XX / 100` pill + slim progress bar).
- **4 Clean Tabs (Segmented underline or subtle pill tabs):**
  1. `Summary & BOQ`: Key Dates & Financials grid (Est. Value, EMD, PBG, Bid Validity, Submission & Pre-Bid dates) + Structured BOQ Table (`Item`, `Category`, `Qty`, `Unit`, `Key Technical Spec`).
  2. `Why You Can Participate`:
     - Executive Verdict Banner (plain-English eligibility rationale).
     - `12-Parameter Evaluation Matrix` (collapsible or clean compact 2-column checklist showing Pass / Exempt / Conditional / Fail).
     - **Evidence Cards:** Each matched or conflicting RFP clause in a clean white/slate card displaying: **Parameter**, **RFP Clause Ref**, **Exact Page #**, **Policy Citation** (e.g., GFR Rule 170(i) / DoE OM 20.09.2016), verbatim **Clause Excerpt**, and **Compliance Gap / Action Required**.
  3. `Bid Doc Prep`:
     - Selector / cards for 3 ready-to-use drafts tailored dynamically to the active Company Profile & selected tender:
       1. `Clause-by-Clause Compliance Matrix`
       2. `Startup / MSE Exemption Undertaking` (auto-populates DPIIT #, Udyam #, Incorporation Date, and cites the tender's specific clause & GoI OMs)
       3. `Technical Bid Cover Letter`
     - Interactive **Live Preview Pane** + **Copy to Clipboard** + **Download (`.txt` / `.md` / `.doc` print-ready draft)** buttons.
  4. `Updates`:
     - Chronological **Corrigendum & Date-Extension Timeline** (Date, Corrigendum #, Change Type badge, Summary of impact on Startup/SI eligibility).

---

## 5. Component Rules & Density Standards

### 5.1 KPI Strip (`Startup Opportunities` & `All Tenders`)
- Strictly **4 cards** in a responsive 4-column grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`).
- Each card: `#FFFFFF`, `border border-[#E2E8F0] rounded-lg p-4`.
- Structure: Muted label (`text-xs font-medium text-[#64748B]`) + Primary metric (`text-2xl font-semibold text-[#0F172A] tabular-nums mt-1`) + 1-line calm context (`text-xs text-[#64748B] mt-1`). No sparklines or decorative icons crowding numbers.

### 5.2 Filter Bar
- Single clean horizontal toolbar (`bg-white border border-[#E2E8F0] rounded-lg p-3 flex flex-wrap items-center gap-2.5`).
- Controls: Search input (optional local filter), Portal select (`All`, `GeM`, `CPPP`, `State eProcure`, `NICSI`, `STPI`, `BECIL`), Classification multi/single select (`S1–S7`), Exemption type select (`All`, `Zero Experience`, `Turnover Waiver`, `EMD Waiver`, `OEM Support`), Sort (`Readiness Score`, `Deadline Soonest`, `Value High-Low`), and a single-click `Reset Filters` button when active.

### 5.3 Tender List Cards
- Clean full-width rows/cards (`bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-lg p-4 transition-colors cursor-pointer`).
- **Max 3 information tiers per card:**
  1. **Top Row:** Portal badge + Tender ID (`font-mono`) + Corrigendum indicator (if any) on left; `S1–S7` Semantic Badge + Readiness Score (`86/100`) on right.
  2. **Middle Row:** Tender Title (`text-sm sm:text-[15px] font-semibold text-[#0F172A]`) + Department & Domain (`text-xs text-[#64748B]`).
  3. **Bottom Row:** Key metrics (`Est. Value`, `EMD`, `Deadline`) with `tabular-nums` on left; up to 2 subtle exemption pills (`Experience Exempt`, `EMD Exempt`, `OEM MAF Req.`) + quick Track icon button on right.

### 5.4 Forms (`Company & Startup Profile`)
- Two-column clean form sections (`1px` bordered cards on `#FFFFFF`) with instant autosave + explicit "Recalculate Eligibility" feedback toast/banner showing how many tenders changed status.
- Clear Indian unit labels (`₹ Lakhs` / `₹ Crores`, `DD/MM/YYYY` or ISO date inputs, DPIIT `DIPPxxxxx` format helper).

---

## 6. Formatting, Accessibility & Anti-Patterns

- **Indian Currency Formatting:** Use `en-IN` grouping and readable scale (`₹1.85 Cr`, `₹45.0 L`, `₹0`).
- **Dates & Timezones:** Display IST dates (`18 Dec 2026`) alongside relative urgency (`4 days left`).
- **Keyboard & A11y:** Focus-visible `2px` `#0F766E` ring on interactive controls; `Esc` closes the slide-over drawer; semantic `<button>` and `<main>` landmarks.
- **Explicit Anti-Patterns (Never Do):**
  1. Never render an "Eligible" badge without backing RFP clause & page number inside the drawer.
  2. Never use neon green/red/purple fills (`#00FF00`, `#FF00FF`, saturated gradients).
  3. Never clutter tender feed cards with full BOQ tables or multi-paragraph summaries—keep deep inspection inside the slide-over drawer.
  4. Never hide contradictory clauses (e.g., GeM header says "Yes" while ATC PDF says "No")—surface them explicitly as `S6` or `S7` warnings.
