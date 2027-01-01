#!/usr/bin/env bash
# Print testnet rehearsal commands. Does not deploy, does not read keys,
# and does not talk to the network.
set -euo pipefail

CREATOR="${1:-YOURTESTNAME}"
POT="${2:-getawaypot}"
TOKEN="${3:-testgetaway}"

cat <<EOF
# GETAWAY pot testnet rehearsal (print only)
# Run these yourself with your own test account. This script does not deploy.

proton chain:set proton-test
proton account:create ${CREATOR}
proton account:create ${POT}
proton faucet:claim XPR ${CREATOR}
proton ram:buy ${CREATOR} ${POT} 450000

# Build from contracts/getawaypot after CDT is installed:
#   make
#   proton contract:set ${POT} ./getawaypot.wasm ./getawaypot.abi -p ${POT}@active
#   proton account:permission:add ${POT} active eosio.code --parent owner
#   proton action ${POT} init '["${TOKEN}", "0.0100 GETAWAY"]' -p ${POT}@active

# Fake week (replace the Monday date with the open UTC week):
#   proton action ${TOKEN} transfer '["alice","${POT}","0.0100 GETAWAY","entry:YYYY-MM-DD"]' -p alice@active
#   proton action ${POT} submitrun '...' -p alice@active
#   proton action ${POT} markverified '...' -p ${POT}@active
#   proton action ${POT} settleweek '...' -p ${CREATOR}@active
#   proton action ${POT} openweek '[]' -p ${CREATOR}@active

# Full plain-English steps: contracts/getawaypot/TESTNET.md
EOF
