# Meshy terms review

Reviewed 2026-10-31 against the Terms of Use last updated 2026-09-19. This is a working summary, not legal advice. A raw copy is kept locally in `docs/legal/archive/` (not committed).

## What matters to Champions

| Topic | Clause | Effect |
|---|---|---|
| Ownership | §3.2 | Paid customers own their outputs, to the extent the law allows. On the free plan Meshy owns outputs and users receive them under CC BY 4.0 |
| Protection | §§2.4, 7.2 | Outputs may not be eligible for IP protection, and may not be unique or unlike existing models |
| Training | §2.9 | Meshy may use inputs and outputs from all non-Enterprise customers for training, including paid ones, unless the order says otherwise |
| Training opt-out | §2.9 | Email support@meshy.ai. No other method is described |
| Retention | §2.5 | Non-Enterprise API outputs are deleted after three days |
| Inputs | §§2.2, 3.4 | You warrant you hold the rights to your inputs, and likeness use needs consent |
| Prohibited use | §2.6 | No infringing third-party rights, including IP and publicity rights |
| AI identifiers | §2.4 | Do not remove or tamper with AI-generated metadata or watermarks |
| Community | §3.3 | Posting to the Community grants a perpetual, irrevocable licence. Never post Champions assets there |

## Required before generating anything

1. Use a paid plan, so that outputs are owned rather than CC BY.
2. Send the §2.9 training opt-out email from the account holder's address, and keep the reply.
3. Turn on the private option for content in the account settings.

## Pipeline rules

- Download every API output straight away, because of the three-day deletion window.
- Use text prompts only. Never use real trophy photos as inputs, and never name a real trophy or brand in a prompt.
- Check that the conform step doesn't strip AI identifiers covered by §2.4. Stripping metadata during optimisation may conflict with this clause, so this needs an answer before Phase 2.
- Record the plan, terms date and prompt in `asset_rights` for every model.
- Assume AI-made models have thin copyright protection, so don't rely on them as exclusive assets.
