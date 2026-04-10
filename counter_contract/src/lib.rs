#![no_std]
use soroban_sdk::{contract, contractimpl, Env, symbol_short};

#[contract]
pub struct CounterContract;

#[contractimpl]
impl CounterContract {
    /// Count badhao +1 aur naya value return karo
    pub fn increment(env: Env) -> u32 {
        let key = symbol_short!("COUNT");
        let count: u32 = env.storage().instance().get(&key).unwrap_or(0);
        let new_count = count + 1;
        env.storage().instance().set(&key, &new_count);
        // TTL extend karo taaki data expire na ho
        env.storage().instance().extend_ttl(50, 100);
        new_count
    }

    /// Current count read karo (read-only, free)
    pub fn get_count(env: Env) -> u32 {
        let key = symbol_short!("COUNT");
        env.storage().instance().get(&key).unwrap_or(0)
    }

    /// Reset karo (optional - sirf owner ke liye)
    pub fn reset(env: Env) {
        let key = symbol_short!("COUNT");
        env.storage().instance().set(&key, &0u32);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::Env;

    #[test]
    fn test_increment() {
        let env = Env::default();
        let contract_id = env.register_contract(None, CounterContract);
        let client = CounterContractClient::new(&env, &contract_id);

        assert_eq!(client.increment(), 1);
        assert_eq!(client.increment(), 2);
        assert_eq!(client.get_count(), 2);
    }

    #[test]
    fn test_reset() {
        let env = Env::default();
        let contract_id = env.register_contract(None, CounterContract);
        let client = CounterContractClient::new(&env, &contract_id);

        client.increment();
        client.increment();
        client.reset();
        assert_eq!(client.get_count(), 0);
    }
}
