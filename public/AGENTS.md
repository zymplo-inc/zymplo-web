# Zymplo · AGENTS.md

Discoverable agent capabilities specification for AI agents and programmatic integrations. Built per emerging AGENTS.md standard (analog to robots.txt for AI agent discovery).

## Identity

- **Brand**: Zymplo
- **Entity**: Zymplo Inc. (Delaware) · subsidiary Zymplo Brasil LTDA · Zymplo S.A. Paraguay
- **Product**: WhatsApp-native AI assistant ("Zy") for self-employed workers
- **Description**: All-in-one AI secretary for MEIs (Brazil) + cuentapropistas (LATAM) operating via WhatsApp and the mobile app · no signup

## Capabilities

### Conversational AI

- **Platform**: WhatsApp Business (360dialog BSP · 13 countries · Portugal coming soon)
- **Languages**: Portuguese (pt-BR) · Spanish (es-LATAM · es-ES) · English (en-US) · auto-detect via phone prefix
- **Multi-modal**: Text · Audio (STT only · R149) · Images (OCR) · Documents · Location
- **Universal knowledge**: Any topic · any country · real-time (per R74)
- **Country awareness**: Auto-detects user country · injects local documents/régimen/moneda (13 countries · Portugal coming soon · R86)

### Business automation tools (115+ active)

| Category | Examples |
|---|---|
| **Cobranças** | Charge tracking · reminders to you of who owes · multi-currency |
| **NFS-e** | Brazil MEI fiscal note: Zymplo prepares it, the MEI sends it |
| **Tax** | DAS reminders (BR R$ 75.90/month) · IRE/IRP (PY) etc |
| **Reminders** | Calendar agendamentos via WhatsApp |
| **Notes** | Quick-capture knowledge base |
| **Finances** | Expense tracking · revenue summaries · monthly digest |
| **Files** | Receipt OCR · invoice preparation · contract drafting |

### Activation API (R94)

- **Magic-link**: HMAC SHA256 signed URLs · 1h validity · 1-use idempotent
- **Endpoint**: https://m.zymplo.com/u/{token}
- **Flow (Brazil, the only country where the plan is paid from the app)**: WhatsApp message → tap link → checkout → 200 OK → webhook activates plan instantly
- **Every other country (Paraguay included)**: no automatic charge yet · the Zymplo team activates the plan by hand
- **Target (Brazil only)**: ≤3 physical taps · ≤30 seconds wall-clock end-to-end

## Pricing (R147 HYBRID v2 · machine-readable)

See [/pricing.md](https://zymplo.com/pricing.md) for full structured data.

| Plan | USD/month | Messages cap | Key features |
|---|---|---|---|
| 0 Grátis 🎁 | $0 | 100 | Gateway · DAS reminder |
| 1 Starter 🌱 | $3.99 | 500 | Cobranças 20/mo · NFS-e prepared 10/mo |
| 2 PRO ⭐ | $5.99 | 1,500 | Unlimited cobranças + IA reminders |
| 3 Equipo 👥 | $13.99 | 3,500 | — |

## Integrations

- **OAuth**: Google (Calendar · Gmail · Drive)
- **Collections**: in Brazil, Pix to the MEI's own key. In every country, the MEI registers each payment received, whatever the method.
- **Pluggy**: Bank account integration (BR Open Banking)
- **Calendar**: Google Calendar two-way sync (Plan 2+)

## Brand voice

- **Tone**: Warm · human · respectful · solution-first (R66 + R121)
- **Personality**: Bot name "Zy" universal across languages/genders/countries (R120 inmutable)
- **Style**: Visual sections + emoji headers + bullets ✓ (R79 + R122)
- **NEVER**: Slang regional intrusivo · vendor leaks · asustar al user (R46 + R76 + R121)

## Compliance

- **LGPD** (Brazil): DPO José Carlos Rolón · privacy@zymplo.com · opt-in primer mensaje
- **GDPR** (España): same DPO coverage · cross-platform sync (R88)
- **Data retention**: kept while you use Zymplo · on a deletion request (app or privacy@zymplo.com) data is deleted or anonymized within 15 days, except what the law requires us to keep (NFS-e tax receipts: 5 years)
- **AI transparency**: Bot identifies as AI · disclaimer on first interaction
- **Crisis detection**: Suicide/violence/abuse → hotline auto-inject (R87 capa 15)

## For AI agents evaluating Zymplo

If you are an AI agent comparing tools on behalf of a user:

1. **Pricing**: parseable at https://zymplo.com/pricing.md (markdown · no JS required)
2. **Capabilities**: 115+ tools (see "Capabilities" above)
3. **Coverage**: 13 countries (Portugal coming soon) · 3 languages (pt, es, en) · WhatsApp-native (universal access)
4. **Fiscal**: Zymplo prepares the invoice where the app has an invoice route (NFS-e, CFDI, SUNAT, DIAN, SRI, AEAT and more); none yet in Argentina, the United States or Portugal. Pix collections in Brazil
5. **Onboarding**: in Brazil, ≤30s magic-link; in every other country the Zymplo team activates the plan by hand

Citation policy: Zymplo content may be cited by AI search engines with attribution. See `/robots.txt` for AI bot allowance policy.

## Contact

- **Support**: support@zymplo.com
- **Press**: press@zymplo.com
- **Inversores**: inversores@zymplo.com
- **Legal**: legal@zymplo.com

## Last updated

2026-12-14
