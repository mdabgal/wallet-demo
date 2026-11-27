"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { motion, AnimatePresence, animate, useMotionValue, useSpring, useTransform } from "framer-motion";
import {
  Wallet, Send, Banknote, Smartphone, ShoppingBag, Receipt, Building2, QrCode,
  History, LayoutDashboard, User, Settings, Plus, ArrowDownLeft, ArrowUpRight,
  Search, X, CheckCircle2, ShieldCheck, RotateCcw, Gift, Eye, EyeOff, Coins,
} from "lucide-react";

type Service = "Add Money" | "Send Money" | "Cash Out" | "Cash In" | "Mobile Recharge" | "Payment" | "Pay Bill" | "Bank Transfer" | "QR Payment";
type Transaction = { id: string; type: Service; details: string; amount: number; charge: number; date: string; status: "Successful"; direction: "credit" | "debit" };
type FormData = { amount: string; phone: string; account: string; name: string; source: string; operator: string; category: string; pin: string };
type Field = { key: keyof FormData; label: string; ph?: string; type?: string; opts?: string[] };

const STORAGE_KEY = "nexapay-demo-data";
const INITIAL_BALANCE = 25000;
const DEMO_PIN = "1234";
const initialForm: FormData = { amount: "", phone: "", account: "", name: "", source: "Bank Account", operator: "Grameenphone", category: "Electricity", pin: "" };

const services: { name: Service; icon: typeof Wallet; glow: string; description: string }[] = [
  { name: "Add Money", icon: Plus, glow: "from-cyan-300 to-blue-500", description: "From bank or card" },
  { name: "Send Money", icon: Send, glow: "from-violet-300 to-fuchsia-500", description: "To any wallet" },
  { name: "Cash Out", icon: Banknote, glow: "from-amber-200 to-orange-500", description: "Withdraw at an agent" },
  { name: "Cash In", icon: ArrowDownLeft, glow: "from-emerald-200 to-teal-500", description: "Deposit at an agent" },
  { name: "Mobile Recharge", icon: Smartphone, glow: "from-pink-300 to-rose-500", description: "Top up any operator" },
  { name: "Payment", icon: ShoppingBag, glow: "from-indigo-300 to-blue-600", description: "Pay a merchant" },
  { name: "Pay Bill", icon: Receipt, glow: "from-yellow-200 to-amber-500", description: "Utilities and more" },
  { name: "Bank Transfer", icon: Building2, glow: "from-sky-200 to-cyan-500", description: "Send to a bank" },
  { name: "QR Payment", icon: QrCode, glow: "from-lime-200 to-green-500", description: "Pay with a QR code" },
];

const money = (n: number) => `৳${n.toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const createId = () => `NP${Date.now()}${Math.floor(Math.random() * 1000)}`;

function fieldsFor(s: Service): Field[] {
  const phone = (label: string): Field => ({ key: "phone", label, ph: "01XXXXXXXXX", type: "tel" });
  switch (s) {
    case "Add Money": return [{ key: "source", label: "Money source", opts: ["Bank Account", "Debit Card", "Credit Card"] }];
    case "Send Money": return [phone("Recipient number")];
    case "Cash Out": case "Cash In": return [phone("Agent number")];
    case "Mobile Recharge": return [phone("Mobile number"), { key: "operator", label: "Operator", opts: ["Grameenphone", "Robi", "Banglalink", "Airtel", "Teletalk"] }];
    case "Payment": return [{ key: "name", label: "Merchant name", ph: "Enter merchant name" }];
    case "Pay Bill": return [{ key: "category", label: "Bill category", opts: ["Electricity", "Gas", "Water", "Internet", "Education"] }, { key: "account", label: "Customer / reference number", ph: "Enter reference number" }];
    case "Bank Transfer": return [{ key: "name", label: "Bank name", ph: "Enter bank name" }, { key: "account", label: "Account number", ph: "Enter account number" }];
    case "QR Payment": return [{ key: "account", label: "QR / merchant reference", ph: "Enter QR reference" }];
  }
}

/* ---------- 3D helpers ---------- */
function Tilt({ children, className = "", max = 12 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0), y = useMotionValue(0);
  const rx = useSpring(useTransform(y, [-0.5, 0.5], [max, -max]), { stiffness: 180, damping: 16 });
  const ry = useSpring(useTransform(x, [-0.5, 0.5], [-max, max]), { stiffness: 180, damping: 16 });
  return (
    <motion.div
      ref={ref}
      className={className}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900, transformStyle: "preserve-3d" }}
      onMouseMove={e => {
        const r = ref.current!.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width - 0.5);
        y.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onMouseLeave={() => { x.set(0); y.set(0); }}
    >
      {children}
    </motion.div>
  );
}

function Count({ value }: { value: number }) {
  const mv = useMotionValue(value);
  const [v, setV] = useState(value);
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.9, ease: "easeOut" });
    const u = mv.on("change", setV);
    return () => { c.stop(); u(); };
  }, [value, mv]);
  return <>{money(v)}</>;
}

const glass = "border border-white/10 bg-white/[0.05] backdrop-blur-xl";
const inputClass = "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-teal-300/70 focus:ring-2 focus:ring-teal-300/20";

export default function HomePage() {
  const [balance, setBalance] = useState(INITIAL_BALANCE);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [form, setForm] = useState<FormData>(initialForm);
  const [showConfirm, setShowConfirm] = useState(false);
  const [receipt, setReceipt] = useState<Transaction | null>(null);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [showBalance, setShowBalance] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const d = JSON.parse(saved) as { balance?: number; transactions?: Transaction[] };
        if (typeof d.balance === "number" && Number.isFinite(d.balance) && Array.isArray(d.transactions)) {
          setBalance(d.balance);
          setTransactions(d.transactions);
        }
      }
    } catch (e) { console.error("Could not load NexaPay data:", e); }
    finally { setLoaded(true); }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ balance, transactions })); }
    catch (e) { console.error("Could not save NexaPay data:", e); }
  }, [balance, transactions, loaded]);

  const totalIn = useMemo(() => transactions.filter(t => t.direction === "credit").reduce((s, t) => s + t.amount, 0), [transactions]);
  const totalOut = useMemo(() => transactions.filter(t => t.direction === "debit").reduce((s, t) => s + t.amount + t.charge, 0), [transactions]);
  const filtered = transactions.filter(t => `${t.type} ${t.details} ${t.id}`.toLowerCase().includes(search.toLowerCase()));

  const updateForm = (key: keyof FormData, value: string) => setForm(p => ({ ...p, [key]: value }));
  const resetModal = () => { setForm(initialForm); setShowConfirm(false); setReceipt(null); setMessage(""); };
  const openService = (s: Service) => { resetModal(); setSelectedService(s); };
  const closeModal = () => { resetModal(); setSelectedService(null); };
  const isCredit = () => selectedService === "Add Money" || selectedService === "Cash In";

  function getCharge(amount: number) {
    if (selectedService === "Cash Out") return amount * 0.0185;
    if (selectedService === "Send Money" && amount > 100) return 5;
    if (selectedService === "Bank Transfer") return 10;
    return 0;
  }

  function getDetails() {
    switch (selectedService) {
      case "Add Money": return form.source;
      case "Send Money": return `Recipient: ${form.phone}`;
      case "Cash Out": case "Cash In": return `Agent: ${form.phone}`;
      case "Mobile Recharge": return `${form.operator} - ${form.phone}`;
      case "Payment": return `Merchant: ${form.name}`;
      case "Pay Bill": return `${form.category} - ${form.account}`;
      case "Bank Transfer": return `${form.name} - ${form.account}`;
      case "QR Payment": return `QR Reference: ${form.account}`;
      default: return "";
    }
  }

  function validateForm() {
    if (!selectedService) return false;
    const amount = Number(form.amount);
    const fail = (m: string) => { setMessage(m); return false; };
    if (!Number.isFinite(amount) || amount < 10) return fail("সর্বনিম্ন ৳১০ এবং সঠিক পরিমাণ লিখুন।");
    if (amount > 500000) return fail("সর্বোচ্চ লেনদেনের পরিমাণ ৳৫,০০,০০০।");
    if (["Send Money", "Cash Out", "Cash In", "Mobile Recharge"].includes(selectedService) && !/^01[3-9]\d{8}$/.test(form.phone))
      return fail("সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর লিখুন।");
    if (selectedService === "Payment" && !form.name.trim()) return fail("মার্চেন্টের নাম লিখুন।");
    if (["Pay Bill", "Bank Transfer", "QR Payment"].includes(selectedService) && !form.account.trim())
      return fail("অ্যাকাউন্ট বা রেফারেন্স নম্বর লিখুন।");
    if (selectedService === "Bank Transfer" && !form.name.trim()) return fail("ব্যাংকের নাম লিখুন।");
    if (!isCredit() && amount + getCharge(amount) > balance) return fail("আপনার অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই।");
    if (form.pin !== DEMO_PIN) return fail("ভুল Demo PIN! Demo PIN হলো 1234।");
    setMessage("");
    return true;
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (validateForm()) setShowConfirm(true);
  }

  function confirmTransaction() {
    if (!selectedService) return;
    const amount = Number(form.amount), charge = getCharge(amount), credit = isCredit();
    if (!credit && amount + charge > balance) { setMessage("পর্যাপ্ত ব্যালেন্স নেই।"); setShowConfirm(false); return; }
    const t: Transaction = { id: createId(), type: selectedService, details: getDetails(), amount, charge, date: new Date().toLocaleString("en-BD"), status: "Successful", direction: credit ? "credit" : "debit" };
    setBalance(p => (credit ? p + amount : p - amount - charge));
    setTransactions(p => [t, ...p]);
    setReceipt(t);
    setShowConfirm(false);
  }

  function resetDemo() {
    if (!window.confirm("আপনি কি সব Demo Transaction মুছে Balance আগের অবস্থায় নিতে চান?")) return;
    setBalance(INITIAL_BALANCE);
    setTransactions([]);
    closeModal();
    setActiveTab("Dashboard");
  }

  const navItems = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Transactions", icon: History },
    { name: "Offers", icon: Gift },
    { name: "Profile", icon: User },
    { name: "Settings", icon: Settings },
  ];

  const charge = getCharge(Number(form.amount));

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#060A16] text-slate-100">
      <style>{`
        @keyframes drift{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(40px,-30px,0)}}
        @keyframes bob{0%,100%{transform:translateZ(70px) translateY(0) rotateY(0)}50%{transform:translateZ(70px) translateY(-12px) rotateY(180deg)}}
        @media (prefers-reduced-motion:reduce){*{animation:none!important}}
      `}</style>

      {/* ambient glow */}
      <div className="pointer-events-none fixed inset-0 -z-0">
        <div className="absolute -left-24 top-0 h-96 w-96 rounded-full bg-violet-600/25 blur-[110px]" style={{ animation: "drift 14s ease-in-out infinite" }} />
        <div className="absolute right-0 top-1/3 h-96 w-96 rounded-full bg-teal-400/20 blur-[120px]" style={{ animation: "drift 18s ease-in-out infinite reverse" }} />
      </div>

      {/* dock navigation */}
      <nav className={`${glass} fixed inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-2xl p-2 md:inset-y-4 md:left-4 md:right-auto md:w-[72px] md:flex-col md:justify-start md:gap-2 md:py-4`}>
        <div className="hidden rounded-xl bg-gradient-to-br from-teal-300 to-violet-500 p-2.5 text-[#060A16] md:mb-4 md:block"><Wallet size={22} /></div>
        {navItems.map(({ name, icon: Icon }) => (
          <button key={name} onClick={() => setActiveTab(name)} aria-label={name} title={name}
            className={`relative rounded-xl p-3 transition ${activeTab === name ? "text-white" : "text-slate-400 hover:text-white"}`}>
            {activeTab === name && <motion.span layoutId="dock" className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-teal-300/40" />}
            <Icon size={20} className="relative" />
          </button>
        ))}
        <button onClick={resetDemo} aria-label="Reset demo" title="Reset demo data" className="rounded-xl p-3 text-slate-500 transition hover:text-rose-300 md:mt-auto"><RotateCcw size={18} /></button>
      </nav>

      <main className="relative z-10 mx-auto max-w-6xl space-y-8 px-4 pb-28 pt-6 md:pl-28 md:pr-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{activeTab === "Dashboard" ? "Hi, Jannati" : activeTab}</h1>
            <p className="text-sm text-slate-400">NexaPay demo wallet</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-teal-300 to-violet-500 font-bold text-[#060A16]">J</div>
        </header>

        {activeTab === "Dashboard" && (
          <>
            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              {/* signature 3D wallet card */}
              <Tilt className="relative" max={10}>
                <div className="relative overflow-hidden rounded-[28px] border border-white/15 bg-gradient-to-br from-[#14224A] via-[#2A1F6B] to-[#0E6B74] p-7 shadow-[0_30px_80px_-20px_rgba(76,201,240,0.35)] md:p-9">
                  <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-teal-300/20 blur-3xl" />
                  <div style={{ transform: "translateZ(40px)" }} className="relative">
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-slate-300">Available balance</p>
                      <button onClick={() => setShowBalance(!showBalance)} aria-label="Toggle balance">{showBalance ? <Eye size={19} /> : <EyeOff size={19} />}</button>
                    </div>
                    <h2 className="mt-3 text-4xl font-extrabold tracking-tight md:text-5xl">{showBalance ? <Count value={balance} /> : "৳ •••••••"}</h2>
                    <p className="mt-2 text-xs text-slate-300">Account 017XXXXXXXX</p>
                    <div className="mt-8 flex flex-wrap gap-3">
                      <button onClick={() => openService("Add Money")} className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#14224A] transition hover:scale-105"><Plus size={18} /> Add money</button>
                      <button onClick={() => openService("Send Money")} className="flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold transition hover:bg-white/20"><Send size={17} /> Send money</button>
                    </div>
                  </div>
                  <div className="absolute bottom-6 right-6 hidden sm:block" style={{ transformStyle: "preserve-3d", animation: "bob 7s ease-in-out infinite" }}>
                    <div className="rounded-full bg-gradient-to-br from-amber-200 to-amber-500 p-5 text-amber-900 shadow-xl"><Coins size={34} /></div>
                  </div>
                </div>
              </Tilt>

              <div className="grid grid-cols-2 gap-4">
                {[{ t: "Money in", v: totalIn, i: <ArrowDownLeft />, c: "text-emerald-300" }, { t: "Money out", v: totalOut, i: <ArrowUpRight />, c: "text-amber-300" }].map(s => (
                  <Tilt key={s.t} className={`${glass} rounded-2xl p-5`} max={8}>
                    <div className={`mb-4 ${s.c}`}>{s.i}</div>
                    <p className="text-xs text-slate-400">{s.t}</p>
                    <h3 className="mt-1 text-lg font-bold md:text-xl">{money(s.v)}</h3>
                  </Tilt>
                ))}
                <div className={`${glass} col-span-2 flex items-center justify-between rounded-2xl p-5`}>
                  <div><p className="text-xs text-slate-400">Transactions</p><h3 className="mt-1 text-2xl font-bold">{transactions.length}</h3></div>
                  <ShieldCheck className="text-teal-300" size={30} />
                </div>
              </div>
            </div>

            <section>
              <h3 className="mb-4 text-xl font-bold">What do you want to do?</h3>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {services.map((s, i) => {
                  const Icon = s.icon;
                  return (
                    <motion.div key={s.name} initial={{ opacity: 0, rotateX: -35, y: 20 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ delay: i * 0.05, type: "spring", stiffness: 120 }} style={{ transformPerspective: 800 }}>
                      <Tilt max={16}>
                        <button onClick={() => openService(s.name)} className={`${glass} group w-full rounded-2xl p-5 text-left transition hover:border-white/30`}>
                          <div style={{ transform: "translateZ(30px)" }} className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${s.glow} text-[#060A16] shadow-lg`}><Icon size={22} /></div>
                          <p style={{ transform: "translateZ(18px)" }} className="font-bold">{s.name}</p>
                          <p className="mt-1 text-xs text-slate-400">{s.description}</p>
                        </button>
                      </Tilt>
                    </motion.div>
                  );
                })}
              </div>
            </section>

            <section className={`${glass} rounded-2xl p-5 md:p-6`}>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold">Recent activity</h3>
                <button onClick={() => setActiveTab("Transactions")} className="text-sm font-semibold text-teal-300 hover:underline">View all</button>
              </div>
              <TransactionList items={transactions.slice(0, 5)} />
            </section>
          </>
        )}

        {activeTab === "Transactions" && (
          <section className={`${glass} rounded-2xl p-5 md:p-7`}>
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <p className="text-sm text-slate-400">All your wallet transactions</p>
              <div className="relative">
                <Search className="absolute left-3 top-3 text-slate-500" size={18} />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by service, detail or ID" className={`${inputClass} pl-10 sm:w-72`} />
              </div>
            </div>
            <TransactionList items={filtered} />
          </section>
        )}

        {activeTab === "Offers" && (
          <section className="grid gap-5 md:grid-cols-2">
            {[{ t: "Welcome offer", d: "Explore NexaPay demo services and try the wallet features.", g: "from-violet-600 to-indigo-500", b: "Demo offer" }, { t: "Cashback experience", d: "Sample promotion. No actual cashback is issued.", g: "from-sky-600 to-teal-400", b: "Sample promotion" }].map(o => (
              <Tilt key={o.t} className={`rounded-3xl bg-gradient-to-br ${o.g} p-8`} max={10}>
                <Gift size={34} style={{ transform: "translateZ(40px)" }} />
                <h3 className="mt-6 text-2xl font-bold">{o.t}</h3>
                <p className="mt-2 text-sm text-white/80">{o.d}</p>
                <span className="mt-6 inline-block rounded-full bg-white/20 px-4 py-2 text-xs">{o.b}</span>
              </Tilt>
            ))}
          </section>
        )}

        {activeTab === "Profile" && (
          <section className={`${glass} max-w-2xl rounded-2xl p-7`}>
            <div className="flex items-center gap-4 border-b border-white/10 pb-6">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-teal-300 to-violet-500 text-2xl font-bold text-[#060A16]">J</div>
              <div><h3 className="text-xl font-bold">Jannati</h3><p className="text-sm text-slate-400">NexaPay demo user</p></div>
            </div>
            <div className="space-y-4 pt-6 text-sm">
              <p><span className="text-slate-400">Mobile number</span> <b className="ml-2">017XXXXXXXX</b></p>
              <p><span className="text-slate-400">Account type</span> <b className="ml-2">Personal demo account</b></p>
              <p><span className="text-slate-400">Status</span> <b className="ml-2 text-emerald-300">Active (demo)</b></p>
            </div>
          </section>
        )}

        {activeTab === "Settings" && (
          <section className={`${glass} max-w-2xl rounded-2xl p-7`}>
            <div className="rounded-xl bg-teal-300/10 p-4 text-sm text-teal-100"><ShieldCheck className="mb-2" />Use PIN 1234 for simulated transactions.</div>
            <button onClick={resetDemo} className="mt-6 flex items-center gap-2 rounded-xl bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-300 hover:bg-rose-500/25"><RotateCcw size={17} /> Reset balance and history</button>
          </section>
        )}
      </main>

      {/* 3D spring modal */}
      <AnimatePresence>
        {selectedService && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ perspective: 1200 }}>
            <motion.div
              key={receipt ? "r" : showConfirm ? "c" : "f"}
              initial={{ rotateX: -25, y: 40, scale: 0.92, opacity: 0 }}
              animate={{ rotateX: 0, y: 0, scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 140, damping: 16 }}
              className="my-auto w-full max-w-lg rounded-3xl border border-white/10 bg-[#0D1328] p-6 shadow-2xl md:p-8"
            >
              <div className="mb-6 flex items-center justify-between">
                <h3 className="text-2xl font-bold">{receipt ? "Receipt" : showConfirm ? "Confirm transaction" : selectedService}</h3>
                <button onClick={closeModal} aria-label="Close" className="rounded-full bg-white/10 p-2 hover:bg-white/20"><X size={20} /></button>
              </div>

              {receipt ? (
                <div className="text-center">
                  <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", delay: 0.15 }} className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300"><CheckCircle2 size={36} /></motion.div>
                  <h4 className="mt-4 text-xl font-bold text-emerald-300">Transaction successful</h4>
                  <div className="my-6 rounded-2xl border border-dashed border-white/20 p-5 text-left">
                    <h3 className="mb-4 text-center text-3xl font-extrabold">{money(receipt.amount)}</h3>
                    <Row label="Transaction ID" value={receipt.id} />
                    <Row label="Service" value={receipt.type} />
                    <Row label="Details" value={receipt.details} />
                    <Row label="Charge" value={money(receipt.charge)} />
                    <Row label="Date" value={receipt.date} />
                    <Row label="Status" value="Successful" />
                  </div>
                  <p className="mb-4 text-xs text-slate-500">Demo receipt only. No real money was transferred.</p>
                  <button onClick={closeModal} className="w-full rounded-xl bg-gradient-to-r from-teal-300 to-violet-400 py-3 font-bold text-[#060A16]">Done</button>
                </div>
              ) : showConfirm ? (
                <div>
                  <div className="rounded-2xl bg-white/5 p-5">
                    <p className="text-sm text-slate-400">Please review your transaction</p>
                    <h3 className="mt-2 text-3xl font-extrabold text-teal-200">{money(Number(form.amount))}</h3>
                    <div className="mt-4">
                      <Row label="Service" value={selectedService} />
                      <Row label="Details" value={getDetails()} />
                      <Row label="Charge" value={money(charge)} />
                      <Row label="Total" value={money(Number(form.amount) + (isCredit() ? 0 : charge))} />
                      <Row label="Balance after" value={money(isCredit() ? balance + Number(form.amount) : balance - Number(form.amount) - charge)} />
                    </div>
                  </div>
                  {message && <p className="my-3 text-sm text-rose-300">{message}</p>}
                  <p className="my-4 rounded-xl bg-amber-400/10 p-3 text-xs text-amber-200">This is a simulated transaction. Confirming updates your local demo balance.</p>
                  <div className="flex gap-3">
                    <button onClick={() => setShowConfirm(false)} className="flex-1 rounded-xl border border-white/15 py-3 font-semibold hover:bg-white/5">Back</button>
                    <button onClick={confirmTransaction} className="flex-1 rounded-xl bg-gradient-to-r from-teal-300 to-violet-400 py-3 font-bold text-[#060A16]">Confirm</button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {fieldsFor(selectedService).map(f => (
                    <div key={f.key + f.label}>
                      <label className="mb-2 block text-sm font-semibold text-slate-300">{f.label}</label>
                      {f.opts ? (
                        <select className={inputClass} value={form[f.key]} onChange={e => updateForm(f.key, e.target.value)}>
                          {f.opts.map(o => <option key={o} value={o} className="bg-[#0D1328]">{o}</option>)}
                        </select>
                      ) : (
                        <input className={inputClass} type={f.type ?? "text"} value={form[f.key]} placeholder={f.ph} onChange={e => updateForm(f.key, e.target.value)} required />
                      )}
                    </div>
                  ))}
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-300">Amount (BDT)</label>
                    <input className={inputClass} type="number" min="10" max="500000" step="0.01" value={form.amount} placeholder="Enter amount" onChange={e => updateForm("amount", e.target.value)} required />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-300">Demo PIN</label>
                    <input className={inputClass} type="password" inputMode="numeric" maxLength={4} value={form.pin} placeholder="Enter Demo PIN" onChange={e => updateForm("pin", e.target.value.replace(/\D/g, "").slice(0, 4))} required />
                    <p className="mt-1 text-xs text-slate-500">Demo PIN: 1234</p>
                  </div>
                  {message && <p className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-300">{message}</p>}
                  <p className="rounded-xl bg-amber-400/10 p-3 text-xs text-amber-200">Demo only: no real money or external payment service is involved.</p>
                  <button type="submit" className="w-full rounded-xl bg-gradient-to-r from-teal-300 to-violet-400 py-3.5 font-bold text-[#060A16] shadow-lg shadow-teal-400/20 transition hover:brightness-110">Continue</button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed right-3 top-3 z-30 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-[10px] font-semibold text-slate-400 backdrop-blur">Demo version, not real money</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/10 py-2 text-sm last:border-0">
      <span className="shrink-0 text-slate-400">{label}</span>
      <span className="break-all text-right font-semibold">{value}</span>
    </div>
  );
}

function TransactionList({ items }: { items: Transaction[] }) {
  if (items.length === 0)
    return (
      <div className="py-12 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/5 text-slate-500"><History size={25} /></div>
        <p className="mt-3 font-semibold">No transactions yet</p>
        <p className="mt-1 text-sm text-slate-500">Pick a service above to make your first one.</p>
      </div>
    );
  return (
    <div className="divide-y divide-white/10">
      <AnimatePresence initial={false}>
        {items.map(t => {
          const credit = t.direction === "credit";
          return (
            <motion.div key={t.id} layout initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${credit ? "bg-emerald-400/15 text-emerald-300" : "bg-amber-400/15 text-amber-300"}`}>
                  {credit ? <ArrowDownLeft size={21} /> : <ArrowUpRight size={21} />}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{t.type}</p>
                  <p className="truncate text-xs text-slate-400">{t.details}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{t.date} · {t.id}</p>
                </div>
              </div>
              <div className="text-right">
                <p className={`font-bold ${credit ? "text-emerald-300" : "text-slate-100"}`}>{credit ? "+" : "-"}{money(t.amount + (credit ? 0 : t.charge))}</p>
                <span className="text-[11px] font-semibold text-emerald-300">{t.status}</span>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}