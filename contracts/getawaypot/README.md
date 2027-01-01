# GETAWAY weekly pot contract

This folder is the XPR Network smart-contract scaffold for the GETAWAY community pot.
The game stays in free practice mode until the real GETAWAY token and this contract are live.

The pot account is meant to run as a set-and-forget community legacy: entries split automatically, the week settles without a manual payout, and the creator takes 0%.

## What the contract does

- Accepts `GETAWAY` transfers on `on_transfer`.
- Rejects the wrong token contract, the wrong symbol, and zero amounts.
- An `entry:<week>` memo records a paid-run credit for the sender.
- Each entry splits **95%** into this week's pot and **5%** into next week's rollover. Creator take is **0%**.
- A `seed` memo funds the multi-year weekly pot seed. Seed tokens sit in reserve and fold in when a week opens.
- `submitrun` stores the player's best score for the week, linked to the Build 4 replay hash, weekly seed, and pause log.
- Duplicate run hashes are rejected. A paid credit is consumed on submit.
- `markverified` records that the public replay check passed.
- `settleweek` is permissionless after the UTC week closes. Anyone, or a cron, can trigger it. The contract sends the weekly pot to verified ranked accounts by the fixed shares in the game config, with leftover units going to rank 1 so nothing is left behind.
- If a week has no verified scores, the leftover pot rolls into the next week with the 5% reserve.
- Tied scores share the ranks they occupy. Duplicate run hashes are rejected. `settleweek` cannot pay twice.
- A later burn slice of entry fees is reserved in config and stays 0 until the live numbers are chosen.

Offline checks (no network): `npm test`.

Testnet rehearsal, with no keys in the repo: [`TESTNET.md`](TESTNET.md).

## 1. Create a dedicated pot account

Create `getawaypot` (or another 1–12 character XPR name) as its **own** account.

Do **not** deploy the pot onto `bendrover` or any personal wallet. The pot needs its own keys, its own RAM, and later a locked permission set.

Example with the XPR CLI, after you are logged in as the creator account that will pay for the new account:

```bash
# Testnet first.
proton chain:set proton-test
proton account:create getawaypot YOUR_PUBLIC_KEY_HERE
```

Keep the pot keys separate from day-to-day wallet keys.

## 2. Deploy to testnet first

1. Install CDT (`cdt-cpp`) or the XPR contract toolchain.
2. From this folder: `make`
3. Point the CLI at testnet and set the contract:

```bash
proton chain:set proton-test
proton contract:set getawaypot ./getawaypot.wasm ./getawaypot.abi -p getawaypot@active
```

4. Initialise with the test token contract and a tiny entry amount:

```bash
proton action getawaypot init '["testtoken", "0.0100 GETAWAY"]' -p getawaypot@active
```

Replace `testtoken` with the testnet token contract you control.

## 3. Run a tiny-amount test week

1. Create two or three test player accounts.
2. Transfer a tiny `GETAWAY` amount to `getawaypot` with memo `entry:YYYY-MM-DD` (the UTC Monday week id).
3. Confirm each sender now has a credit in the `credits` table.
4. Call `submitrun` with a real replay hash from the game's headless verifier.
5. Replay the run off-chain (`npm run replay` / `src/sim/replay.js`). If it is valid, call `markverified`.
6. After the UTC week closes, call `settleweek` from any account.
7. Confirm the 95% pot moved to verified ranked accounts and the 5% reserve is still on the contract.
8. Call `openweek` and confirm the reserve became the next week's opening pot.

Also send a `seed` memo once, and confirm those tokens land in `seed_balance` rather than as a play credit.

## 4. Allow the contract to send tokens (`eosio.code`)

`settleweek` transfers GETAWAY out of the pot account. The pot's `active` permission must include `eosio.code`:

```bash
proton account:permission:add getawaypot active eosio.code --parent owner
```

If your CLI uses a different permission command, the requirement is the same: `getawaypot@active` must list `eosio.code` so the contract can issue the token transfer.

Without that permission, settlement cannot distribute the pot.

## 5. Point the game at the live accounts

Edit `src/chain/config.js` only:

- `NETWORK` — `'testnet'` while testing, `'mainnet'` at launch
- `POT_ACCOUNT` — the dedicated pot account
- `TOKEN_CONTRACT` — the minted GETAWAY contract (`TBD_UNTIL_MINT` until then)
- `PAID_RUNS_ENABLED` — leave `false` until a tiny mainnet week has settled cleanly

## 6. Lock the pot so it can run as a community legacy

After testnet and a tiny mainnet week both succeed:

1. Confirm `settleweek` works from an unrelated account.
2. Confirm token transfers out succeed with `eosio.code`.
3. Move `owner` to a cold key, then replace `active` with a permission that only the contract needs for settlement, or lock `owner` / `active` to keys you will not use for daily play.
4. A common final step is to set both `owner` and `active` so that only the contract code path can move pot funds, and no personal wallet can drain the account.
5. Publish the account name, token contract, and week rules next to the game.

Once locked, weekly settlement does not need a creator payout step. Anyone can call `settleweek` after Monday 00:00 UTC.

## Tables

| Table | What it stores |
| --- | --- |
| `config` | Token contract, entry amount, paused flag |
| `state` | Current week id, pot balance, rollover, seed reserve |
| `credits` | Unused paid-run credits per account |
| `scores` | Best score per account for a week, with replay hash |
| `usedruns` | Submitted run hashes, so a replay cannot be reused |

## Client payload

The browser builds this `submitrun` data from a finished competitive run:

- `player` — connected XPR account
- `week_id` — UTC Monday as `YYYYMMDD`
- `seed` — weekly seed
- `score` — claimed score
- `run_hash` — Build 4 SHA-256 proof hash
- `pause_count` / `pause_ms`
- `ticks`
- `version`

© 2026 Bendrover. All rights reserved.
