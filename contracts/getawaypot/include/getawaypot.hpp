#pragma once

#include <eosio/eosio.hpp>
#include <eosio/asset.hpp>
#include <eosio/singleton.hpp>
#include <eosio/crypto.hpp>
#include <string>

using namespace eosio;

// GETAWAY weekly community pot.
// 95% of each entry goes to the current week, 5% rolls to the next week,
// 0% creator take, 0% burn (reserved). settleweek is permissionless once
// the UTC week has closed. Empty weeks keep the pot for the next round.
CONTRACT getawaypot : public contract {
public:
  using contract::contract;

  static constexpr symbol token_symbol{"GETAWAY", 4};
  static constexpr uint8_t pot_percent = 95;
  static constexpr uint8_t rollover_percent = 5;
  static constexpr uint8_t dev_percent = 0;
  static constexpr uint8_t burn_percent = 0;
  static constexpr uint8_t max_ranks = 10;

  [[eosio::on_notify("*::transfer")]]
  void on_transfer(name from, name to, asset quantity, std::string memo);

  ACTION init(name token_contract, asset entry_fee);
  ACTION setfee(asset entry_fee);
  ACTION setpaused(bool paused);
  ACTION submitrun(name player, uint64_t week_id, uint32_t seed, uint64_t score,
                   std::string run_hash, uint32_t pause_count, uint32_t pause_ms,
                   uint32_t ticks, std::string version);
  ACTION markverified(uint64_t week_id, name player, std::string run_hash);
  ACTION settleweek(uint64_t week_id);
  ACTION openweek();

private:
  TABLE config_row {
    name token_contract;
    asset entry_fee;
    bool paused;
    EOSLIB_SERIALIZE(config_row, (token_contract)(entry_fee)(paused))
  };
  using config_singleton = singleton<"config"_n, config_row>;

  TABLE state_row {
    uint64_t week_id;
    asset pot_balance;
    asset rollover_balance;
    asset seed_balance;
    asset burn_balance;
    uint32_t opened_at;
    bool settled;
    EOSLIB_SERIALIZE(state_row, (week_id)(pot_balance)(rollover_balance)(seed_balance)(burn_balance)(opened_at)(settled))
  };
  using state_singleton = singleton<"state"_n, state_row>;

  TABLE credit_row {
    name player;
    uint64_t remaining;
    uint64_t primary_key() const { return player.value; }
  };
  using credits_table = multi_index<"credits"_n, credit_row>;

  TABLE score_row {
    name player;
    uint64_t score;
    uint32_t seed;
    std::string run_hash;
    uint32_t pause_count;
    uint32_t pause_ms;
    uint32_t ticks;
    std::string version;
    bool verified;
    uint64_t primary_key() const { return player.value; }
    uint64_t by_score() const { return score; }
  };
  using scores_table = multi_index<"scores"_n, score_row,
    indexed_by<"byscore"_n, const_mem_fun<score_row, uint64_t, &score_row::by_score>>>;

  TABLE used_row {
    uint64_t id;
    std::string run_hash;
    name player;
    uint64_t week_id;
    uint64_t primary_key() const { return id; }
    checksum256 by_hash() const { return hash_string(run_hash); }
  };
  using used_table = multi_index<"usedruns"_n, used_row,
    indexed_by<"byhash"_n, const_mem_fun<used_row, checksum256, &used_row::by_hash>>>;

  static checksum256 hash_string(const std::string& value) {
    return sha256(value.c_str(), value.size());
  }

  config_row require_config();
  state_row require_state();
  void ensure_week(uint32_t now);
  uint64_t week_id_at(uint32_t unix_sec) const;
  uint32_t week_start_at(uint32_t unix_sec) const;
  void add_credit(name player);
  void consume_credit(name player);
  void payout(name to, asset quantity, const std::string& memo);
  bool memo_week_matches(const std::string& memo, uint64_t week_id) const;
  static int64_t mul_div(int64_t amount, int64_t share, int64_t denom);
};
