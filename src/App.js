import { useState, useEffect, useCallback } from "react";
import {
  isConnected,
  getPublicKey,
  signTransaction,
} from "@stellar/freighter-api";
import {
  Contract,
  Networks,
  TransactionBuilder,
  BASE_FEE,
  SorobanRpc,
} from "@stellar/stellar-sdk";
import "./App.css";

// ─────────────────────────────────────────────
//  CONFIG — apna CONTRACT_ID yahan paste karo
//  stellar contract deploy ke baad milega
// ─────────────────────────────────────────────
const CONTRACT_ID = process.env.REACT_APP_CONTRACT_ID || "YOUR_CONTRACT_ID_HERE";
const RPC_URL     = "https://soroban-testnet.stellar.org";
const NETWORK     = Networks.TESTNET;

// Read-only account (count fetch karne ke liye — koi real XLM nahi chahiye)
const READ_ACCOUNT = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN";

const server = new SorobanRpc.Server(RPC_URL);

// ─── Status helper ───────────────────────────
const STATUS = {
  IDLE:       { icon: "",   text: "",                         type: "idle"    },
  CONNECTING: { icon: "⏳", text: "Wallet se connect ho raha hoon...", type: "info" },
  FETCHING:   { icon: "🔄", text: "Blockchain se count fetch ho raha hai...", type: "info" },
  SIGNING:    { icon: "🔑", text: "Freighter popup mein transaction approve karo...", type: "warn" },
  SUBMITTING: { icon: "📤", text: "Transaction Stellar par submit ho raha hai...", type: "info" },
  CONFIRMING: { icon: "⏳", text: "Block confirm hone ka wait kar raha hoon...", type: "info" },
  SUCCESS:    { icon: "🎉", text: "Transaction confirmed! Count update ho gaya.", type: "success" },
  NO_WALLET:  { icon: "⚠️", text: "Freighter wallet install nahi hai. freighter.app par jao.", type: "error" },
  NO_CONNECT: { icon: "⚠️", text: "Pehle wallet connect karo!", type: "warn" },
  ERROR:      { icon: "❌", text: "",                         type: "error"   },
};

export default function App() {
  const [walletAddress, setWalletAddress]   = useState("");
  const [count, setCount]                   = useState(null);
  const [loading, setLoading]               = useState(false);
  const [status, setStatus]                 = useState(STATUS.IDLE);
  const [txHistory, setTxHistory]           = useState([]);
  const [isFreighterInstalled, setFreighterInstalled] = useState(null);

  // ── Freighter installed check ──
  useEffect(() => {
    const checkFreighter = async () => {
      try {
        const connected = await isConnected();
        setFreighterInstalled(connected !== undefined);
      } catch {
        setFreighterInstalled(false);
      }
    };
    checkFreighter();
    fetchCount();
  }, []);

  // ── Count fetch karo (read-only simulation) ──
  const fetchCount = useCallback(async () => {
    if (CONTRACT_ID === "YOUR_CONTRACT_ID_HERE") return;
    setStatus(STATUS.FETCHING);
    try {
      const contract = new Contract(CONTRACT_ID);
      const account  = await server.getAccount(READ_ACCOUNT);
      const tx = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase: NETWORK,
      })
        .addOperation(contract.call("get_count"))
        .setTimeout(30)
        .build();

      const sim = await server.simulateTransaction(tx);
      if (sim.result?.retval) {
        setCount(Number(sim.result.retval.value()));
      }
      setStatus(STATUS.IDLE);
    } catch (err) {
      console.warn("Count fetch error:", err.message);
      setStatus(STATUS.IDLE);
    }
  }, []);

  // ── Wallet connect ──
  const connectWallet = async () => {
    setStatus(STATUS.CONNECTING);
    try {
      const connected = await isConnected();
      if (!connected) {
        setStatus(STATUS.NO_WALLET);
        return;
      }
      const pubKey = await getPublicKey();
      setWalletAddress(pubKey);
      setStatus(STATUS.IDLE);
    } catch (err) {
      setStatus({ ...STATUS.ERROR, text: "❌ " + err.message });
    }
  };

  // ── Disconnect ──
  const disconnectWallet = () => {
    setWalletAddress("");
    setStatus(STATUS.IDLE);
  };

  // ── Increment transaction ──
  const handleIncrement = async () => {
    if (!walletAddress) { setStatus(STATUS.NO_CONNECT); return; }
    if (CONTRACT_ID === "YOUR_CONTRACT_ID_HERE") {
      setStatus({ ...STATUS.ERROR, text: "❌ CONTRACT_ID set karo pehle (.env file mein)" });
      return;
    }
    setLoading(true);

    try {
      // 1. Transaction banao
      const contract = new Contract(CONTRACT_ID);
      const account  = await server.getAccount(walletAddress);
      const tx = new TransactionBuilder(account, {
        fee: BASE_FEE,
        networkPassphrase: NETWORK,
      })
        .addOperation(contract.call("increment"))
        .setTimeout(30)
        .build();

      // 2. Simulate karo
      const sim = await server.simulateTransaction(tx);
      if (SorobanRpc.Api.isSimulationError(sim)) throw new Error(sim.error);

      // 3. Prepare assembled tx
      const preparedTx = SorobanRpc.assembleTransaction(tx, sim).build();

      // 4. Freighter se sign karo
      setStatus(STATUS.SIGNING);
      const signedXDR = await signTransaction(preparedTx.toXDR(), {
        networkPassphrase: NETWORK,
      });

      // 5. Submit karo
      setStatus(STATUS.SUBMITTING);
      const submitResult = await server.sendTransaction(
        TransactionBuilder.fromXDR(signedXDR, NETWORK)
      );
      if (submitResult.status === "ERROR") throw new Error(submitResult.errorResult);

      // 6. Confirm hone ka wait karo
      setStatus(STATUS.CONFIRMING);
      let txResp = await server.getTransaction(submitResult.hash);
      let attempts = 0;
      while (txResp.status === "NOT_FOUND" && attempts < 15) {
        await new Promise((r) => setTimeout(r, 2000));
        txResp = await server.getTransaction(submitResult.hash);
        attempts++;
      }

      if (txResp.status === "SUCCESS") {
        setStatus(STATUS.SUCCESS);
        setTxHistory((prev) => [
          { hash: submitResult.hash, time: new Date().toLocaleTimeString() },
          ...prev.slice(0, 4),
        ]);
        await fetchCount();
      } else {
        throw new Error("Transaction failed: " + txResp.status);
      }
    } catch (err) {
      setStatus({ ...STATUS.ERROR, icon: "❌", text: "Error: " + err.message });
    }
    setLoading(false);
  };

  // ─── UI ───────────────────────────────────
  const shortAddr = walletAddress
    ? walletAddress.slice(0, 6) + "..." + walletAddress.slice(-4)
    : "";

  const isDemo = CONTRACT_ID === "YOUR_CONTRACT_ID_HERE";

  return (
    <div className="app">
      <header className="header">
        <div className="logo">⛓️</div>
        <h1>Counter dApp</h1>
        <p className="subtitle">Stellar Testnet · Soroban Smart Contract</p>
      </header>

      <main className="main">
        {/* ── Demo Banner ── */}
        {isDemo && (
          <div className="banner warn">
            <b>Demo Mode:</b> .env mein <code>REACT_APP_CONTRACT_ID</code> set karo actual blockchain use ke liye.
          </div>
        )}

        {/* ── Wallet Card ── */}
        <div className="card">
          <div className="card-label">Wallet</div>
          {walletAddress ? (
            <div className="wallet-connected">
              <div className="wallet-dot" />
              <span className="wallet-addr">{shortAddr}</span>
              <button className="btn-ghost" onClick={disconnectWallet}>Disconnect</button>
            </div>
          ) : (
            <button className="btn-primary wide" onClick={connectWallet} disabled={loading}>
              🦋 Connect Freighter Wallet
            </button>
          )}
          {isFreighterInstalled === false && (
            <p className="hint-error">
              Freighter not found →{" "}
              <a href="https://freighter.app" target="_blank" rel="noreferrer">
                freighter.app
              </a>
            </p>
          )}
        </div>

        {/* ── Counter Card ── */}
        <div className="card counter-card">
          <div className="card-label">On-Chain Count</div>
          <div className="count-display">
            {isDemo ? "42" : count !== null ? count : "—"}
          </div>
          {isDemo && <div className="demo-badge">demo value</div>}
          <button
            className={`btn-primary wide increment-btn ${loading ? "loading" : ""}`}
            onClick={handleIncrement}
            disabled={loading || isDemo}
          >
            {loading ? (
              <span className="spinner-row"><span className="spinner" /> Processing…</span>
            ) : (
              "➕ Increment Count"
            )}
          </button>
          <button className="btn-ghost" onClick={fetchCount} disabled={loading || isDemo}>
            🔄 Refresh Count
          </button>
        </div>

        {/* ── Status ── */}
        {status.text && (
          <div className={`status-bar ${status.type}`}>
            {status.icon} {status.text}
          </div>
        )}

        {/* ── Transaction History ── */}
        {txHistory.length > 0 && (
          <div className="card tx-history">
            <div className="card-label">Recent Transactions</div>
            {txHistory.map((tx) => (
              <div key={tx.hash} className="tx-row">
                <span className="tx-time">{tx.time}</span>
                <a
                  className="tx-hash"
                  href={`https://stellar.expert/explorer/testnet/tx/${tx.hash}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tx.hash.slice(0, 12)}…{tx.hash.slice(-6)} ↗
                </a>
              </div>
            ))}
          </div>
        )}

        {/* ── How it works ── */}
        <div className="card how-it-works">
          <div className="card-label">Kaise kaam karta hai?</div>
          <div className="steps">
            <div className="step"><span className="step-num">1</span><span>Freighter wallet connect karo</span></div>
            <div className="step"><span className="step-num">2</span><span>Increment dabao → Freighter popup aayega</span></div>
            <div className="step"><span className="step-num">3</span><span>Transaction approve karo</span></div>
            <div className="step"><span className="step-num">4</span><span>Soroban contract count badhata hai, Stellar par record hota hai</span></div>
          </div>
        </div>
      </main>

      <footer className="footer">
        Built with Soroban · Stellar Testnet · React
      </footer>
    </div>
  );
}
