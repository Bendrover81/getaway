#include "../include/getawaypot.hpp"

static constexpr uint32_t WEEK_SECONDS = 7 * 24 * 60 * 60;
// 1970-01-05 was a Monday. UTC Monday 00:00 weeks match the game seed.
static constexpr uint32_t MONDAY_EPOCH = 4 * 24 * 60 * 60;

uint32_t getawaypot::week_start_at(uint32_t unix_sec) const {
  if (unix_sec < MONDAY_EPOCH) return MONDAY_EPOCH;
  uint32_t delta = unix_sec - MONDAY_EPOCH;
  return unix_sec - (delta % WEEK_SECONDS);
}

uint64_t getawaypot::week_id_at(uint32_t unix_sec) const {
  // Store YYYYMMDD of the UTC Monday. Converted off-chain from the same Monday.
  // The JS client sends the matching week_id; this helper is used to open rounds.
  time_point_sec tp{week_start_at(unix_sec)};
  // Fallback compact id: Monday unix / week. The JS week label is authoritative
  // on submitrun, and openweek writes the Monday unix-derived YYYYMMDD below.
  (void)tp;
  uint32_t start = week_start_at(unix_sec);
  // Days since Unix epoch.
  uint32_t days = start / 86400;
  // Civil date from days (Howard Hinnant).
  int32_t z = static_cast<int32_t>(days) + 719468;
  int32_t era = (z >= 0 ? z : z - 146096) / 146097;
  uint32_t doe = static_cast<uint32_t>(z - era * 146097);
  uint32_t yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
  int32_t y = static_cast<int32_t>(yoe) + era * 400;
  uint32_t doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
  uint32_t mp = (5 * doy + 2) / 153;
  uint32_t d = doy - (153 * mp + 2) / 5 + 1;
  uint32_t m = mp + (mp < 10 ? 3 : -9);
  y += (m <= 2);
  return static_cast<uint64_t>(y) * 10000 + m * 100 + d;
}

getawaypot::config_row getawaypot::require_config() {
  config_singleton cfg(get_self(), get_self().value);
  check(cfg.exists(), "pot is not initialised");
  return cfg.get();
}

getawaypot::state_row getawaypot::require_state() {
  state_singleton st(get_self(), get_self().value);
  check(st.exists(), "week state missing");
  return st.get();
}

void getawaypot::ensure_week(uint32_t now) {
  state_singleton st(get_self(), get_self().value);
  uint64_t current = week_id_at(now);
  if (!st.exists()) {
    st.set(state_row{
      current,
      asset{0, token_symbol},
      asset{0, token_symbol},
      asset{0, token_symbol},
      week_start_at(now),
      false
    }, get_self());
    return;
  }
  state_row row = st.get();
  if (row.week_id == current) return;
  check(row.settled, "previous week must be settled before a new week opens");
  asset rolled = row.rollover_balance + row.seed_balance;
  st.set(state_row{
    current,
    rolled,
    asset{0, token_symbol},
    asset{0, token_symbol},
    week_start_at(now),
    false
  }, get_self());
}

void getawaypot::add_credit(name player) {
  credits_table credits(get_self(), get_self().value);
  auto it = credits.find(player.value);
  if (it == credits.end()) {
    credits.emplace(get_self(), [&](auto& row) {
      row.player = player;
      row.remaining = 1;
    });
  } else {
    credits.modify(it, same_payer, [&](auto& row) { row.remaining += 1; });
  }
}

void getawaypot::consume_credit(name player) {
  credits_table credits(get_self(), get_self().value);
  auto it = credits.find(player.value);
  check(it != credits.end() && it->remaining > 0, "no paid run credit");
  if (it->remaining == 1) credits.erase(it);
  else credits.modify(it, same_payer, [&](auto& row) { row.remaining -= 1; });
}

void getawaypot::payout(name to, asset quantity, const std::string& memo) {
  if (quantity.amount <= 0) return;
  config_row cfg = require_config();
  action(
    permission_level{get_self(), "active"_n},
    cfg.token_contract,
    "transfer"_n,
    std::make_tuple(get_self(), to, quantity, memo)
  ).send();
}

ACTION getawaypot::init(name token_contract, asset entry_fee) {
  require_auth(get_self());
  check(is_account(token_contract), "token contract missing");
  check(entry_fee.symbol == token_symbol, "entry fee must be GETAWAY");
  check(entry_fee.amount > 0, "entry fee must be positive");
  config_singleton cfg(get_self(), get_self().value);
  cfg.set(config_row{token_contract, entry_fee, false}, get_self());
  ensure_week(current_time_point().sec_since_epoch());
}

ACTION getawaypot::setfee(asset entry_fee) {
  require_auth(get_self());
  check(entry_fee.symbol == token_symbol && entry_fee.amount > 0, "bad entry fee");
  config_singleton cfg(get_self(), get_self().value);
  config_row row = require_config();
  row.entry_fee = entry_fee;
  cfg.set(row, get_self());
}

void getawaypot::on_transfer(name from, name to, asset quantity, std::string memo) {
  if (to != get_self() || from == get_self()) return;
  config_row cfg = require_config();
  check(!cfg.paused, "pot is paused");
  check(get_first_receiver() == cfg.token_contract, "wrong token contract");
  check(quantity.symbol == token_symbol, "wrong token symbol");
  check(quantity.amount > 0, "quantity must be positive");

  uint32_t now = current_time_point().sec_since_epoch();
  ensure_week(now);
  state_singleton st(get_self(), get_self().value);
  state_row row = st.get();
  check(!row.settled, "week already settled");

  if (memo == "seed" || memo.rfind("seed:", 0) == 0) {
    // Multi-year weekly pot seed. Held aside and folded in when a week opens.
    row.seed_balance += quantity;
    st.set(row, get_self());
    return;
  }

  check(quantity.amount >= cfg.entry_fee.amount, "entry fee too small");
  check(memo.rfind("entry:", 0) == 0, "memo must be entry:<week> or seed");

  int64_t rollover_cut = (quantity.amount * rollover_percent) / 100;
  int64_t dev_cut = (quantity.amount * dev_percent) / 100;
  int64_t pot_cut = quantity.amount - rollover_cut - dev_cut;
  row.pot_balance.amount += pot_cut;
  row.rollover_balance.amount += rollover_cut;
  st.set(row, get_self());
  add_credit(from);
}

ACTION getawaypot::submitrun(name player, uint64_t week_id, uint32_t seed, uint64_t score,
                             std::string run_hash, uint32_t pause_count, uint32_t pause_ms,
                             uint32_t ticks, std::string version) {
  require_auth(player);
  config_row cfg = require_config();
  check(!cfg.paused, "pot is paused");
  check(run_hash.size() == 64, "run hash must be a SHA-256 hex digest");
  check(score > 0, "score must be positive");

  uint32_t now = current_time_point().sec_since_epoch();
  ensure_week(now);
  state_row st = require_state();
  check(!st.settled, "week already settled");
  check(st.week_id == week_id, "week id does not match the open round");

  used_table used(get_self(), get_self().value);
  auto hash_idx = used.get_index<"byhash"_n>();
  check(hash_idx.find(hash_string(run_hash)) == hash_idx.end(), "run hash already submitted");

  consume_credit(player);

  used.emplace(player, [&](auto& row) {
    row.id = used.available_primary_key();
    row.run_hash = run_hash;
    row.player = player;
    row.week_id = week_id;
  });

  scores_table scores(get_self(), week_id);
  auto it = scores.find(player.value);
  if (it == scores.end()) {
    scores.emplace(player, [&](auto& row) {
      row.player = player;
      row.score = score;
      row.seed = seed;
      row.run_hash = run_hash;
      row.pause_count = pause_count;
      row.pause_ms = pause_ms;
      row.ticks = ticks;
      row.version = version;
      row.verified = false;
    });
  } else if (score > it->score) {
    scores.modify(it, player, [&](auto& row) {
      row.score = score;
      row.seed = seed;
      row.run_hash = run_hash;
      row.pause_count = pause_count;
      row.pause_ms = pause_ms;
      row.ticks = ticks;
      row.version = version;
      row.verified = false;
    });
  }
}

ACTION getawaypot::markverified(uint64_t week_id, name player, std::string run_hash) {
  // Off-chain replay verifier (Build 4) confirms the hash, then the pot account
  // marks the row. Anyone can audit the stored hash against the public replay.
  require_auth(get_self());
  scores_table scores(get_self(), week_id);
  auto it = scores.find(player.value);
  check(it != scores.end(), "score row missing");
  check(it->run_hash == run_hash, "run hash mismatch");
  scores.modify(it, same_payer, [&](auto& row) { row.verified = true; });
}

ACTION getawaypot::settleweek(uint64_t week_id) {
  // Permissionless: any account or cron can settle after the UTC week closes.
  state_singleton st(get_self(), get_self().value);
  state_row row = require_state();
  check(row.week_id == week_id, "week id mismatch");
  check(!row.settled, "week already settled");

  uint32_t now = current_time_point().sec_since_epoch();
  check(now >= row.opened_at + WEEK_SECONDS, "week is still open");

  scores_table scores(get_self(), week_id);
  auto idx = scores.get_index<"byscore"_n>();

  std::vector<name> winners;
  std::vector<uint64_t> winner_scores;
  for (auto it = idx.rbegin(); it != idx.rend() && winners.size() < max_ranks; ++it) {
    if (!it->verified) continue;
    winners.push_back(it->player);
    winner_scores.push_back(it->score);
  }

  const uint8_t shares[max_ranks] = {40, 20, 12, 8, 5, 4, 3, 3, 3, 2};
  int64_t pot = row.pot_balance.amount;
  int64_t paid = 0;

  if (!winners.empty() && pot > 0) {
    uint32_t used_share = 0;
    for (size_t i = 0; i < winners.size(); i++) used_share += shares[i];
    std::vector<int64_t> cuts(winners.size(), 0);
    for (size_t i = 0; i < winners.size(); i++) {
      cuts[i] = (pot * shares[i]) / used_share;
      paid += cuts[i];
    }
    cuts[0] += (pot - paid); // dust to rank 1 so the pot is fully assigned
    paid = pot;
    for (size_t i = 0; i < winners.size(); i++) {
      payout(winners[i], asset{cuts[i], token_symbol}, "GETAWAY weekly pot distribution");
    }
    row.pot_balance.amount = 0;
  }

  row.settled = true;
  st.set(row, get_self());
}

ACTION getawaypot::openweek() {
  uint32_t now = current_time_point().sec_since_epoch();
  state_row row = require_state();
  check(row.settled, "current week is not settled");
  check(now >= row.opened_at + WEEK_SECONDS, "next week has not started");
  ensure_week(now);
}
