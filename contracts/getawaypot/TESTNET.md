# Test the GETAWAY pot on XPR Network testnet

This guide is for a later rehearsal on the **free** XPR Network testnet.
Nothing in this repository deploys a contract, and no keys belong in git.

The pot is a not-for-profit weekly community pot:

- 95% of each entry goes into that week's pot
- 5% rolls to the next week
- 0% creator take
- a burn slice is reserved in config and stays **0** until the live numbers are chosen

Players buy a one-time run ticket with the GETAWAY token. The token is not minted yet, so the token contract and symbol stay placeholders until then.

Use tiny amounts. After a clean test week, contract permissions can be locked.

## What you need

- A computer with Node.js and the XPR CLI (`npm i -g @proton/cli`)
- CDT (`cdt-cpp`) so `make` can build `getawaypot.wasm`
- Your **own** testnet account. Create it yourself. Do not paste keys into chat, tickets, or this repo.

Testnet notes:

- Switch with `proton chain:set proton-test`
- Testnet email codes are `000000`
- Free test XPR comes from the faucet, once per account per day
- Explorer: https://testnet.explorer.xprnetwork.org

## 1. Create a test account

```bash
proton chain:set proton-test
proton account:create YOURTESTNAME
```

Pick a 1–12 character name. Store the keys yourself, offline. This repo never asks for them.

Create a **separate** pot account the same way, for example `getawaypot`. Do not put the pot on a personal daily wallet.

Optional helper (prints the commands, does not run them, does not read keys):

```bash
bash contracts/getawaypot/scripts/print-testnet-steps.sh YOURTESTNAME getawaypot
```

## 2. Get free test tokens

```bash
proton faucet:claim XPR YOURTESTNAME
```

You can also use the web faucet: https://resources.xprnetwork.org/faucet

Buy a little RAM for the pot account so the contract tables can store rows:

```bash
proton ram:buy YOURTESTNAME getawaypot 450000
```

## 3. Make a test GETAWAY token

The live token is not minted. For testnet, deploy a standard token contract you control, for example account `testgetaway`, then create `GETAWAY` with 4 decimal places.

Follow the public XPR token guide, using testnet and tiny supplies:

https://docs.xprnetwork.org/guides/create-token.html

Issue a small balance to two or three player accounts. Keep the amounts tiny, such as `1.0000 GETAWAY`.

## 4. Build and deploy the pot contract

From `contracts/getawaypot`:

```bash
make
proton chain:set proton-test
proton contract:set getawaypot ./getawaypot.wasm ./getawaypot.abi -p getawaypot@active
```

Allow the contract to send tokens at settle time:

```bash
proton account:permission:add getawaypot active eosio.code --parent owner
```

Initialise with the **test** token contract and a tiny entry amount:

```bash
proton action getawaypot init '["testgetaway", "0.0100 GETAWAY"]' -p getawaypot@active
```

Replace `testgetaway` with the test token account you created.

## 5. Run a fake week

1. Note the UTC Monday week id, for example `2026-12-21`.
2. From player account `alice`, transfer the entry amount to `getawaypot` with memo `entry:2026-12-21`.
3. Repeat for `bob` and `cara` if you want a small board.
4. Confirm each sender has a credit in the `credits` table.
5. Call `submitrun` as that player, with a 64-character replay hash from a real run.
6. After the public replay check, call `markverified` as `getawaypot`.
7. Wait until the UTC week has closed (next Monday 00:00 UTC). For a rehearsal you can also wait, or use a week that has already ended if the contract was initialised then.
8. Call `settleweek` from **any** account. Settlement is automatic and permissionless.
9. Check player balances: verified ranks share the 95% pot. Tied scores share the ranks they occupy.
10. Call `openweek` and confirm the 5% rollover (plus any leftover pot from an empty week) is the next opening pot.

Also send one transfer with memo `seed` and confirm it lands in `seed_balance`, not as a play credit.

## 6. Check the safety cases

- A second `settleweek` for the same week must fail.
- Reusing the same run hash must fail.
- A transfer with the wrong token, wrong week memo, or too small an amount must fail.
- `markverified` from a player account must fail.
- A week with no verified scores must keep the pot for the next round.

## 7. After a clean tiny week

Leave `PAID_RUNS_ENABLED` false in `src/chain/config.js` until a tiny mainnet week has also settled.

Then lock the pot permissions so weekly settlement does not need a personal wallet. See `README.md` in this folder.

© 2026 Bendrover. All rights reserved.
