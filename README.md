# ⛓️ Counter dApp — Stellar Soroban + Freighter

Ek simple blockchain counter app jo Stellar Testnet par Soroban smart contracts use karta hai.

## Tech Stack
- **Smart Contract:** Rust + Soroban SDK
- **Frontend:** React.js
- **Wallet:** Freighter Browser Extension
- **Blockchain:** Stellar Testnet (free!)

---

## 🚀 Setup — Step by Step

### Prerequisites Install Karo

```bash
# 1. Rust install karo
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# 2. WASM target add karo
rustup target add wasm32-unknown-unknown

# 3. Stellar CLI install karo
cargo install --locked stellar-cli --features opt

# 4. Node.js chahiye (v18+) — nodejs.org se download karo

# 5. Freighter Extension install karo
# Chrome: https://chrome.google.com/webstore/detail/freighter/bcacfldlkkdogcmkkibnjlakofdplcbk
# Settings > Experimental Mode > ON karo
# Network > Testnet select karo
```

---

### Part 1: Smart Contract Deploy Karo

```bash
# Contract folder mein jao
cd counter_contract

# Contract build karo
cargo build --target wasm32-unknown-unknown --release

# Testnet network configure karo
stellar network add --global testnet \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"

# Wallet/identity banao
stellar keys generate --global alice --network testnet

# Free XLM lo (Friendbot se)
stellar keys fund alice --network testnet

# Contract deploy karo
stellar contract deploy \
  --wasm target/wasm32-unknown-unknown/release/counter_contract.wasm \
  --source alice \
  --network testnet

# Output kuch aisa aayega:
# CBXXX...YYYYYYY  ← Ye hai tumhara CONTRACT_ID, save karo!
```

---

### Part 2: React App Run Karo

```bash
# Root folder mein wapas jao
cd ..

# .env file banao
cp .env.example .env

# .env mein apna CONTRACT_ID paste karo:
# REACT_APP_CONTRACT_ID=CBXXX...YYYYYYY

# Dependencies install karo
npm install

# Polyfills ke liye ye bhi install karo
npm install --save-dev react-app-rewired crypto-browserify stream-browserify buffer process assert

# package.json mein scripts update karo (react-scripts → react-app-rewired):
# "start": "react-app-rewired start"
# "build": "react-app-rewired build"

# App start karo
npm start

# Browser mein khulega: http://localhost:3000
```

---

## 🎮 App Use Kaise Karein

1. **Connect Wallet** button dabao
2. Freighter popup mein approve karo
3. **Increment Count** dabao
4. Freighter mein transaction approve karo
5. ~5-10 seconds mein count update hoga!
6. Stellar Explorer pe transaction dekh sako:
   `https://stellar.expert/explorer/testnet/tx/YOUR_TX_HASH`

---

## 📁 Project Structure

```
counter-dapp/
├── counter_contract/          ← Rust Smart Contract
│   ├── src/
│   │   └── lib.rs             ← Contract logic (increment, get_count, reset)
│   └── Cargo.toml
├── src/                       ← React Frontend
│   ├── App.js                 ← Main component (wallet + blockchain logic)
│   ├── App.css                ← Styling
│   ├── index.js               ← Entry point
│   └── index.css
├── public/
│   └── index.html
├── config-overrides.js        ← Webpack polyfills for Stellar SDK
├── .env.example               ← Environment variables template
├── package.json
└── README.md
```

---

## Contract Functions

| Function | Type | Description |
|----------|------|-------------|
| `increment()` | Write (costs XLM) | Count +1 karo |
| `get_count()` | Read (free) | Current count dekho |
| `reset()` | Write (costs XLM) | Count 0 karo |

---

## 🔧 Contract Test Karo (Optional)

```bash
cd counter_contract
cargo test
```

---

## 🚀 Production Build

```bash
npm run build
# build/ folder mein output aayega
# Netlify ya Vercel par deploy karo
```

---

## ❓ Common Issues

**"Freighter not found"**
→ Extension install karo aur page refresh karo

**"Transaction failed"**
→ Testnet XLM check karo: `stellar keys fund alice --network testnet`

**"CONTRACT_ID not set"**
→ `.env` file mein `REACT_APP_CONTRACT_ID` set karo

**Build errors (Buffer/crypto)**
→ `config-overrides.js` check karo aur `react-app-rewired` use karo

---

## Resources

- [Stellar Docs](https://developers.stellar.org)
- [Soroban Docs](https://developers.stellar.org/docs/build/smart-contracts)
- [Freighter Wallet](https://freighter.app)
- [Stellar Expert Explorer](https://stellar.expert/explorer/testnet)
- [Friendbot (Free Testnet XLM)](https://friendbot.stellar.org)
