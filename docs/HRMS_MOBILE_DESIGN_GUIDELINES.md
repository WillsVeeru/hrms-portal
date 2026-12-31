# Tekreant HRMS mobile design guidelines

**Status:** Product design handoff derived from the current HRMS ATS UI. This is a proposed mobile system, not an official company-wide brand manual. The logo asset and existing product colors are the source of truth; mobile sizes and layout rules below adapt them for touch screens.

## 1. Brand character

Use a calm, professional interface with clear hierarchy, navy structure, and a focused purple accent. Give hiring tasks, candidate information, and approval states room to breathe. Prefer plain, specific action labels such as **Add candidate**, **Review documents**, and **Approve requisition**. Keep decorative color secondary to the task.

### Logo

- Use the unmodified original [`public/logo.svg`](../public/logo.svg). It has a 153:32 aspect ratio. Preserve clear space around the mark and wordmark.
- Use the full wordmark in sign-in, splash, about, and wide header contexts. On a narrow app bar, use an approved icon-only export of the mark. Do not crop the wordmark from the SVG at runtime.
- The source artwork uses navy `#0B0271`, purple `#7501EC`, mint `#3BCEAC`, yellow `#FFD23F`, and coral `#EE4266`. Preserve these in the logo. Do not recolor it to match status colors.
- Place the full logo on white or a very light neutral background. Maintain its original proportions.

## 2. Color tokens

**Chosen app and dashboard palette: navy `#160B68` + purple `#7C3AED`, with white and light gray surfaces.** These values match the product UI theme. The logo retains its original colors, including its different navy and purple shades; do not recolor the artwork.

| Token | Hex | Mobile use |
| --- | --- | --- |
| `brand.navy` | `#160B68` | App identity, headings, selected navigation |
| `brand.purple` | `#7C3AED` | Primary buttons, active controls, key actions |
| `brand.purplePressed` | `#6D28D9` | Pressed primary action |
| `brand.lavender` | `#EDE7FF` | Selected controls and quiet highlights |
| `brand.lavenderDeep` | `#DDD2FE` | Count badges and stronger highlights |
| `brand.ink` | `#5B21B6` | Text and icons on lavender surfaces |
| `surface.page` | `#F1F2F7` | Screen background |
| `surface.card` | `#FFFFFF` | Cards, sheets, fields |
| `border.subtle` | `#EBEBF2` | Dividers and quiet borders |
| `text.primary` | `#24243B` | Main copy |
| `text.secondary` | `#6D657F` | Supporting copy on white |
| `text.onDark` | `#FFFFFF` | Text on navy |

The web CSS uses some lighter gray text, including `#8A8B9C`. That color has about 3.36:1 contrast on white, so reserve it for nonessential decoration. Use `text.secondary` for readable mobile supporting text.

**Action color decision:** Use purple with white text for the main action and active controls. Use navy for app identity, headings, and selected navigation. Keep success, warning, and error states separate from brand color and identify them with labels and icons.

### App and dashboard placement

- **Mobile app:** white app bar with the original logo, navy screen titles and selected navigation, purple primary actions and active control indicators, white content cards on the light page background.
- **HRMS dashboard:** navy navigation/header, white data surfaces, purple action buttons and chart highlights, lavender selected tabs and count badges. Use the semantic status colors below for actual workflow states.
- **Logo accents:** mint, yellow, and coral remain visible in the original logo. Avoid assigning these colors to unrelated buttons just to repeat the logo palette.

### Semantic status colors

Show status with text and an icon or shape as well as color. Use these existing HRMS pairs for compact chips:

| Meaning | Background | Text | Example label |
| --- | --- | --- | --- |
| Success / approved | `#E8F7EF` | `#18734A` | Approved |
| Pending / on hold | `#FFF5DB` | `#93630C` | Pending approval |
| Error / rejected | `#FDEBEF` | `#B72F55` | Rejected |
| Info / selected | `#EDE7FF` | `#5B21B6` | In review |

## 3. Typography

The HRMS web app loads **Inter** through `next/font/google` and uses it for both UI text and numerals. Use Inter in the mobile app, or the platform system font only when Inter is unavailable. Support dynamic font sizing and avoid fixed-height text containers.

| Style | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| Screen title | 28 / 34 | 650–700 | Main screen heading |
| Section title | 20 / 27 | 600–650 | Card or workflow section |
| Card title | 17 / 24 | 600–650 | Requisition or candidate name |
| Body | 16 / 24 | 400–500 | Descriptions, details |
| Label / button | 14 / 20 | 600 | Field labels and controls |
| Supporting text | 14 / 20 | 400–500 | Metadata and helper text |
| Caption | 12 / 16 | 500–600 | Short timestamps and status metadata |

Use sentence case. Keep letter spacing near zero for body copy. Use tabular numerals for counts, dates, and compensation. The web app often uses 12–13 px for dense tables; mobile should use the larger scale above for readability.

## 4. Layout and spacing

- Use an 8-point spacing system with 4-point refinements: `4, 8, 12, 16, 24, 32`.
- Use 16 px horizontal screen padding on phones; 20–24 px on larger phones and tablets. Respect safe areas and the keyboard inset.
- Keep 16 px between related cards, 24 px between major sections, and 8 px between a label and its input.
- Use one content column on phones. Put table data into summary cards with a detail screen; retain tables for tablets where there is enough width.
- Use 16–20 px corner radii for cards and bottom sheets, 10–12 px for inputs and buttons, and pill shapes for short status chips. The web uses 32 px on large surfaces; reserve that size for prominent hero surfaces on mobile.
- Use a white card on `surface.page` for main content. Apply a subtle shadow sparingly; use a border or spacing for most separation.

## 5. Core components

### Buttons

- Primary: `brand.purple` fill, white label, 48–52 px high, 12 px radius. Use one dominant primary action per screen or sheet.
- Secondary: white fill, subtle border, dark label, same height and radius as primary.
- Destructive: explicit label and confirmation; use red only for the destructive action and its related status.
- Icon buttons: 24 px icon inside at least a 48 × 48 dp touch target on Android. Provide a visible label or accessible name.
- Show pressed, disabled, loading, and success states. Keep all buttons in the same action row equal in height.

### Inputs and forms

- Put labels above controls. Use 48–52 px high text fields and selects, with 12 px radius and a subtle border.
- Use purple for focus outlines and lavender for selected fills; show inline error text next to the affected field. Mark required fields consistently.
- Keep long forms in titled sections like **Contact & sourcing**, **Employment & education**, **Compensation & availability**, and **Links & documents**.
- For uploads, show file name, type, size, upload state, and Replace/Remove actions. Make multi-file limits explicit.
- Use native date, time, phone, email, and numeric keyboards where they make entry easier. Preserve typed data when a user navigates back.

### Lists, cards, and status

- On a requisition card, show title, ID, department, location, opening count, and current status. Put the primary action in a stable place.
- On a candidate card, show name, role, hiring stage, most recent update, and recruiter. Open details for the full record.
- Use a text label and distinct icon for each document category; status chips communicate Missing, Received, and Signed.
- Use chips for approval and hiring states. Keep names consistent across lists, details, filters, and notifications.

### Navigation

- Use a small bottom navigation for top-level areas such as Overview, Requisitions, Candidates, Documents, and Profile. Put less frequent actions in a menu or within their task screen.
- Use a top app bar with a clear title and back action. Keep the current requisition or candidate context visible as users move through a workflow.
- Use bottom sheets for short choices and full-screen forms for long editing tasks. Avoid nesting multiple sheets.

## 6. Iconography and motion

- Use a single outlined icon family with roughly 1.8–2 px strokes. Standard icon size is 20–24 px; keep stroke and optical weight consistent.
- Match an icon to the meaning of its action or document type. Do not use the same generic document icon across different categories.
- Use 150–200 ms transitions for small state changes. Avoid motion that delays approvals or form entry. Respect reduced-motion settings.

## 7. Accessibility and localization

- Target at least **4.5:1** contrast for normal text and **3:1** for large text. App navy on white is approximately 16.38:1, white on purple is 5.70:1, and secondary text `#6D657F` on white is 5.50:1. Verify every new pairing. [WCAG 2.2 contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum).
- Aim for **48 × 48 dp** touch targets on Android; Apple recommends about **44 × 44 pt** for touch controls. [Material Design touch targets](https://m3.material.io/foundations/designing/structure), [Apple touch guidance](https://developer.apple.com/videos/play/wwdc2024/10085/?time=845).
- Never communicate state through color alone. Pair color with labels and icons. Support screen readers, font scaling, keyboard focus where relevant, and reduced motion.
- Format currency using the selected currency. For INR display `₹` with Indian number grouping (for example `₹5,00,000`); retain the ISO code `INR` in stored data. Show AM/PM in shift timings and localize dates consistently.

## 8. Mobile implementation checklist

1. Start with the token table rather than copying isolated web CSS values.
2. Use the original Tekreant logo asset or an approved mobile export.
3. Verify phone widths, tablet widths, text scaling, and landscape.
4. Check touch target size, contrast, form errors, and status labels.
5. Review the five key flows: requisition creation, approval, candidate review, document review, and offer approval.

### Source files in this project

- [`app/globals.css`](../app/globals.css): CSS variables, product theme tokens, buttons, cards, tabs, states.
- [`app/layout.tsx`](../app/layout.tsx): Inter font setup.
- [`public/logo.svg`](../public/logo.svg): original brand artwork and exact logo colors.
- [`app/RequestModal.css`](../app/RequestModal.css): form section styling.
