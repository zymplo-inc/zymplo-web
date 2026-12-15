# Pricing · Zymplo

**Last updated**: 2026-12-14

Machine-readable pricing data for AI agents and programmatic comparison. All prices USD-pegged with local currency conversion for 13 countries (Portugal coming soon).

## Plan 0 · Zy Grátis 🎁

- **Price**: $0/month · forever free
- **Messages**: 100/month hard cap
- **Cobranças (collections)**: 5/month
- **Notas fiscais prepared (NFS-e Brasil)**: 1/month
- **Features**: DAS reminder · basic agenda · WhatsApp-only

## Plan 1 · Zy Starter 🌱

- **Price USD**: $3.99/month (billed monthly)
- **Local prices**:
  - 🇧🇷 R$ 19,90 BRL
  - 🇲🇽 $69 MXN
  - 🇦🇷 AR$ 4.490
  - 🇨🇴 $14.900 COP
  - 🇨🇱 $3.490 CLP
  - 🇵🇪 S/ 12,90 PEN
  - 🇺🇾 $U 159 UYU
  - 🇵🇾 ₲ 29.000 PYG
  - 🇧🇴 Bs 27,90 BOB
  - 🇨🇷 ₡ 1.990 CRC
  - 🇪🇨 $3.99 USD
  - 🇪🇸 €3,49 EUR · 🇵🇹 €3,49 EUR (Portugal coming soon)
  - 🇺🇸 $3.99 USD
- **Activation outside Brazil**: Outside Brazil the plan is not charged automatically: our team activates the plan by hand (there's no automatic charge in your country yet). Paraguay: by hand and in guaranis.
- **Messages**: 500/month hard cap
- **Cobranças**: 20/month
- **Invoices prepared** (countries with an invoice route; none yet in Argentina, the United States or Portugal): 10/month
- **Features**: Planilla financiera · reminders of who owes you

## Plan 2 · Zy Pro ⭐

- **Price USD**: $5.99/month
- **Local prices**:
  - 🇧🇷 R$ 29,90 BRL
  - 🇲🇽 $99 MXN
  - 🇦🇷 AR$ 6.890
  - 🇨🇴 $22.900 COP
  - 🇨🇱 $5.490 CLP
  - 🇵🇪 S/ 19,90 PEN
  - 🇺🇾 $U 239 UYU
  - 🇵🇾 ₲ 43.500 PYG
  - 🇧🇴 Bs 41,90 BOB
  - 🇨🇷 ₡ 2.990 CRC
  - 🇪🇨 $5.99 USD
  - 🇪🇸 €4,99 EUR · 🇵🇹 €4,99 EUR (Portugal coming soon)
  - 🇺🇸 $5.99 USD
- **Activation outside Brazil**: Outside Brazil the plan is not charged automatically: our team activates the plan by hand (there's no automatic charge in your country yet). Paraguay: by hand and in guaranis.
- **Messages**: 1,500/month hard cap · soft warning at 1,350 (90%)
- **Cobranças**: unlimited
- **Invoices prepared** (countries with an invoice route; none yet in Argentina, the United States or Portugal): unlimited
- **Features**: Lembretes IA · audio transcription · multi-modal · all Plan 1 features

## Plan 3 · Zy Equipo 👥

- **Price USD**: $13.99/month
- **Local prices**:
  - 🇧🇷 R$ 69,90 BRL
  - 🇲🇽 $239 MXN
  - 🇦🇷 AR$ 17.490
  - 🇨🇴 $54.900 COP
  - 🇨🇱 $12.990 CLP
  - 🇵🇪 S/ 49,90 PEN
  - 🇺🇾 $U 559 UYU
  - 🇵🇾 ₲ 102.000 PYG
  - 🇧🇴 Bs 97,90 BOB
  - 🇨🇷 ₡ 6.990 CRC
  - 🇪🇨 $13.99 USD
  - 🇪🇸 €12,49 EUR · 🇵🇹 €12,49 EUR (Portugal coming soon)
  - 🇺🇸 $13.99 USD
- **Activation outside Brazil**: Outside Brazil the plan is not charged automatically: our team activates the plan by hand (there's no automatic charge in your country yet). Paraguay: by hand and in guaranis.
- **Messages**: 3,500/month hard cap · soft warning at 3,150 (90%)
- **Cobranças**: unlimited
- **Invoices prepared** (countries with an invoice route; none yet in Argentina, the United States or Portugal): unlimited
- **Features**: all Plan 2 features

## Payment methods

- **Brasil**: Pix to the MEI's own key
- **All countries**: the MEI registers each payment received, whatever the method, and sees who still owes

## Activation flow (R94 magic-link)

**Brazil** (the only country where the plan is paid from the app):

1. Plan 0 user clicks "Upgrade" in WhatsApp bot
2. Bot sends magic link (HMAC SHA256 · 1h validity · 1-use)
3. User taps link → checkout
4. 1-3 taps · ≤30s wall-clock
5. Webhook activates plan instantly · bot proactive acknowledgment ≤5s

**Every other country (Paraguay included)**: there is no automatic charge yet. The Zymplo team activates the plan by hand: write to support@zymplo.com with the plan you chose.

## Trial & refund policy

- **Trial**: 7 days free for Plan 1/2/3 (post-LGPD consent)
- **Refunds**: follow the consumer law of each country (see the Terms: https://zymplo.com/legal/terms/)
- **Cancellation**: Anytime via WhatsApp message "cancelar" · no penalty

## Enterprise

For volume discounts (1,000+ seats), contact `inversores@zymplo.com` or `legal@zymplo.com`.

## Verification

This pricing is the canonical source. Auto-sync with database `pricing_country_matrix` (Postgres SSOT). Review trimestral cron · FX shift >10% triggers update notification.

## Last updated

2026-12-14
