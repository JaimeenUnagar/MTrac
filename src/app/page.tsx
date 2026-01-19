"use client";

import { Plus, Wallet, PieChart, ArrowUpRight, ExternalLink, Tag, Calendar, Layers, X, Settings, RefreshCw, AlertCircle, Trash2, ChartPie, Edit2, Check } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { PieChart as RePieChart, Pie, Cell, ResponsiveContainer, Tooltip as ReTooltip, Legend } from 'recharts';

interface Transaction {
  id: string;
  title: string;
  amount: number;
  date: string;
  category: string;
  source: string;
  groupName?: string;
  type: string;
  createdBy?: string;
  currency?: string;
  externalId?: string;
  entityId?: string;
  entity?: { name: string };
}

interface Entity {
  id: string;
  name: string;
  description?: string;
}




export default function Dashboard() {
  const [viewCategory, setViewCategory] = useState<'all' | 'groups' | 'personal' | 'others' | 'settlements'>("all");
  const [displayCount, setDisplayCount] = useState(15);
  const [dateFilter, setDateFilter] = useState("all"); // all, this-month, last-month, last-30, custom
  const [customRange, setCustomRange] = useState({ start: "", end: "" });
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [entities, setEntities] = useState<Entity[]>([]);
  const [swGroups, setSwGroups] = useState<any[]>([]);
  const [swFriends, setSwFriends] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showEntityModal, setShowEntityModal] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [splitwiseKey, setSplitwiseKey] = useState("");
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedGroupName, setSelectedGroupName] = useState<string>("All Groups");
  const [selectedEntityId, setSelectedEntityId] = useState<string>("all");
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [showChartModal, setShowChartModal] = useState(false);
  const [editingEntity, setEditingEntity] = useState<{ id: string, name: string } | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingTx, setEditingTx] = useState<any>(null);

  const [newExpense, setNewExpense] = useState({
    title: "",
    amount: "",
    date: new Date().toISOString().split('T')[0],
    category: "General",
    entityId: "",
    postToSplitwise: false,
    groupId: "0",
    friendId: "",
    friendEmail: "",
    friendPhone: "",
    currency: "USD",
    splitStrategy: "split" // 'split' or 'full'
  });

  const [newEntity, setNewEntity] = useState({ name: "", description: "" });

  useEffect(() => {
    fetchData();
    const savedKey = localStorage.getItem('splitwise_api_key');
    if (savedKey) {
      setSplitwiseKey(savedKey);
      fetchGroups(savedKey);
      fetchFriends(savedKey);
      fetchCurrentUser(savedKey);
    }
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [txRes, enRes] = await Promise.all([
        fetch('/api/transactions'),
        fetch('/api/entities')
      ]);
      const txData = await txRes.json();
      const enData = await enRes.json();
      setTransactions(Array.isArray(txData) ? txData : []);
      setEntities(Array.isArray(enData) ? enData : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchGroups = async (key: string) => {
    try {
      const res = await fetch('/api/splitwise/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: key })
      });
      if (res.ok) {
        const data = await res.json();
        setSwGroups(data);
      }
    } catch (e) { }
  };

  const fetchFriends = async (key: string) => {
    try {
      const res = await fetch('/api/splitwise/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: key })
      });
      if (res.ok) {
        const data = await res.json();
        setSwFriends(data);
      }
    } catch (e) { }
  };

  const fetchCurrentUser = async (key: string) => {
    try {
      const res = await fetch('/api/splitwise/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: key })
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data);
      }
    } catch (e) { }
  };

  const handleSyncSplitwise = async () => {
    if (!splitwiseKey) {
      setShowConnectModal(true);
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch('/api/splitwise/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: splitwiseKey })
      });
      if (res.ok) {
        localStorage.setItem('splitwise_api_key', splitwiseKey);
        fetchData();
        fetchGroups(splitwiseKey);
        fetchFriends(splitwiseKey);
        fetchCurrentUser(splitwiseKey);
      } else {
        const errorData = await res.json();
        alert(errorData.error || "Failed to sync. Please check your API key.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newExpense.postToSplitwise && (newExpense.groupId === "0" || newExpense.groupId === "") && !newExpense.friendId && !newExpense.friendEmail && !newExpense.friendPhone) {
      alert("Please select a friend from the list or enter their Email/Mobile number to post to Splitwise.");
      return;
    }

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newExpense,
          source: 'MANUAL',
          splitwiseApiKey: splitwiseKey
        })
      });
      if (res.ok) {
        setShowAddModal(false);
        fetchData();
        setNewExpense({
          title: "",
          amount: "",
          date: new Date().toISOString().split('T')[0],
          category: "General",
          entityId: "",
          postToSplitwise: false,
          groupId: "0",
          friendId: "",
          friendEmail: "",
          friendPhone: "",
          currency: "USD",
          splitStrategy: "split"
        });
      } else {
        const errData = await res.json();
        console.error("Creation Error Details:", errData);
        alert(errData.error || "Failed to create transaction.");
      }
    } catch (err: any) {
      console.error("Fetch Error:", err);
      alert("An unexpected error occurred: " + err.message);
    }
  };

  const handleDeleteEntity = async (id: string) => {
    if (!confirm("Are you sure you want to delete this entity?")) return;
    try {
      const res = await fetch(`/api/entities/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        fetchData();
      } else {
        const errData = await res.json();
        alert(errData.error || "Failed to delete entity");
      }
    } catch (err: any) {
      console.error(err);
      alert("Error: " + err.message);
    }
  };

  const handleCreateEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/entities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newEntity)
      });
      if (res.ok) {
        setShowEntityModal(false);
        fetchData();
        setNewEntity({ name: "", description: "" });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateEntity = async (id: string, newName: string) => {
    try {
      const res = await fetch(`/api/entities/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName })
      });
      if (res.ok) {
        setEditingEntity(null);
        fetchData();
      } else {
        const errData = await res.json();
        alert(errData.error || "Failed to update entity");
      }
    } catch (err: any) {
      console.error(err);
      alert("Error: " + err.message);
    }
  };

  const handleDeleteTransaction = async (id: string, source: string) => {
    const msg = source === 'SPLITWISE'
      ? "Delete this transaction? If it was synced from Splitwise, we'll try to delete it there too."
      : "Are you sure you want to delete this transaction?";

    if (!confirm(msg)) return;

    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ splitwiseApiKey: splitwiseKey })
      });
      if (res.ok) {
        fetchData();
      } else {
        const errData = await res.json();
        alert(errData.error || "Failed to delete transaction");
      }
    } catch (err: any) {
      console.error(err);
      alert("Error: " + err.message);
    }
  };

  const handleUpdateTransaction = async (id: string, entityId: string | null) => {
    try {
      const res = await fetch(`/api/transactions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityId })
      });
      if (res.ok) {
        fetchData();
        // Update selectedTx so the modal reflects the change
        const updatedTx = transactions.find(t => t.id === id);
        if (updatedTx) {
          setSelectedTx({ ...updatedTx, entityId: entityId || undefined });
        }
      } else {
        const errData = await res.json();
        alert(errData.error || "Failed to update transaction");
      }
    } catch (err: any) {
      console.error(err);
      alert("Error: " + err.message);
    }
  };

  const handleUpdateTransactionFull = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/transactions/${editingTx.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...editingTx,
          splitwiseApiKey: splitwiseKey
        })
      });
      if (res.ok) {
        setShowEditModal(false);
        fetchData();
      } else {
        const errData = await res.json();
        alert(errData.error || "Failed to update transaction");
      }
    } catch (err: any) {
      console.error(err);
      alert("Error: " + err.message);
    }
  };

  const filteredTransactions = transactions.filter(tx => {
    // 1. Transaction Type/Source Filtering
    if (viewCategory === 'groups') {
      if (tx.source !== 'SPLITWISE' || !tx.groupName || tx.groupName === 'Individual' || tx.type === 'SETTLEMENT') return false;
      if (selectedGroupName !== "All Groups" && tx.groupName !== selectedGroupName) return false;
    } else if (viewCategory === 'personal') {
      if (tx.source !== 'MANUAL' || tx.type === 'SETTLEMENT') return false;
    } else if (viewCategory === 'others') {
      if (tx.source !== 'SPLITWISE' || tx.groupName !== 'Individual' || tx.type === 'SETTLEMENT') return false;
    } else if (viewCategory === 'settlements') {
      if (tx.type !== 'SETTLEMENT') return false;
    } else { // 'all'
      if (tx.type === 'SETTLEMENT') return false;
    }

    // 1.5 Entity Filter
    if (selectedEntityId !== 'all' && tx.entityId !== selectedEntityId) {
      return false;
    }

    // 2. Date filter
    const txDate = new Date(tx.date);
    const now = new Date();

    if (dateFilter === 'this-month') {
      return txDate.getMonth() === now.getMonth() && txDate.getFullYear() === now.getFullYear();
    }
    if (dateFilter === 'last-month') {
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return txDate.getMonth() === lastMonth.getMonth() && txDate.getFullYear() === lastMonth.getFullYear();
    }
    if (dateFilter === 'last-30') {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(now.getDate() - 30);
      return txDate >= thirtyDaysAgo;
    }
    if (dateFilter === 'custom' && customRange.start && customRange.end) {
      const start = new Date(customRange.start);
      const end = new Date(customRange.end);
      end.setHours(23, 59, 59, 999);
      return txDate >= start && txDate <= end;
    }

    return true; // 'all'
  }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const displayedTransactions = filteredTransactions.slice(0, displayCount);

  const now = new Date();
  const monthlyTotal = transactions
    .filter(tx => {
      const d = new Date(tx.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() && tx.type === 'EXPENSE';
    })
    .reduce((acc, tx) => acc + tx.amount, 0);

  const chartData = useMemo(() => {
    const monthTx = transactions.filter(tx => {
      const d = new Date(tx.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() && tx.type === 'EXPENSE';
    });

    const categories: Record<string, number> = {};
    monthTx.forEach(tx => {
      const cat = tx.category || 'Other';
      categories[cat] = (categories[cat] || 0) + tx.amount;
    });

    return Object.entries(categories)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [transactions]);

  const CHART_COLORS = ['#f43f5e', '#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];



  return (
    <main className="dashboard-container">
      {/* Header Section */}
      <header style={{ marginBottom: '3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 className="gradient-text" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>MTrac</h1>
          <p style={{ color: 'var(--muted)' }}>Tracking Splitwise & Personal Expenses</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button
            className="btn-secondary"
            onClick={handleSyncSplitwise}
            disabled={syncing}
          >
            {syncing ? <RefreshCw size={18} className="spin" /> : <Wallet size={18} />}
            {syncing ? 'Syncing...' : 'Sync Splitwise'}
          </button>
          <button className="btn-primary" onClick={() => setShowAddModal(true)}>
            <Plus size={18} /> Add Transaction
          </button>
        </div>
      </header>

      {/* Stats Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: '1.5rem',
        marginBottom: '3rem'
      }}>
        <div
          className="glass-card"
          onClick={() => {
            setViewCategory('all');
            setDateFilter('this-month');
            setShowChartModal(true);
          }}
          style={{ cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>Monthly Spending</span>
            <div style={{ padding: '8px', background: 'rgba(99, 102, 241, 0.1)', borderRadius: '10px', color: '#6366f1' }}>
              <Calendar size={20} />
            </div>
          </div>
          <h2 style={{ fontSize: '2rem' }}>${monthlyTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h2>
          <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            Current Month (All Categories)
          </div>
        </div>



        <div className="glass-card" onClick={() => setShowConnectModal(true)} style={{ cursor: 'pointer' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>Splitwise Config</span>
            <div style={{ padding: '8px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '10px', color: 'white' }}>
              <Settings size={20} />
            </div>
          </div>
          <h2 style={{ fontSize: '1.2rem', color: splitwiseKey ? 'var(--success)' : 'var(--accent)' }}>
            {splitwiseKey ? 'Connected' : 'Not Connected'}
          </h2>
          <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--muted)' }}>
            {splitwiseKey ? 'Click to change key' : 'Click to setup API'}
          </p>
        </div>

        <div className="glass-card" onClick={() => setShowEntityModal(true)} style={{ cursor: 'pointer' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>Entities</span>
            <div style={{ padding: '8px', background: 'rgba(244, 63, 94, 0.1)', borderRadius: '10px', color: 'var(--accent)' }}>
              <Layers size={20} />
            </div>
          </div>
          <h2 style={{ fontSize: '2rem' }}>{entities.length}</h2>
          <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--muted)' }}>Manage separate buckets</p>
        </div>
      </div>

      {/* Filters Section */}
      <section style={{ marginBottom: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Source Filter (Left) */}
        <div style={{ display: 'flex', background: '#111', padding: '4px', borderRadius: '14px', border: '1px solid #222' }}>
          {['all', 'groups', 'personal', 'others', 'settlements'].map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setViewCategory(tab as any);
                setDisplayCount(15);
              }}
              style={{
                padding: '6px 16px',
                borderRadius: '10px',
                border: 'none',
                background: viewCategory === tab ? 'white' : 'transparent',
                color: viewCategory === tab ? 'black' : 'var(--muted)',
                fontWeight: '600',
                fontSize: '0.85rem',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div style={{ display: 'flex', background: 'var(--glass-bg)', padding: '4px', borderRadius: '14px', border: '1px solid var(--glass-border)' }}>
            {[
              { id: 'all', label: 'All Time' },
              { id: 'this-month', label: 'Month' },
              { id: 'last-30', label: '30 Days' },
              { id: 'custom', label: 'Custom' }
            ].map((option) => (
              <button
                key={option.id}
                onClick={() => setDateFilter(option.id)}
                style={{
                  padding: '6px 16px',
                  borderRadius: '10px',
                  border: 'none',
                  background: dateFilter === option.id ? 'white' : 'transparent',
                  color: dateFilter === option.id ? 'black' : 'var(--muted)',
                  fontWeight: '600',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                {option.label}
              </button>
            ))}
          </div>

          {dateFilter === 'custom' && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}
            >
              <input
                type="date"
                className="input-field"
                style={{ width: 'auto', fontSize: '0.85rem', padding: '6px 12px', borderRadius: '10px' }}
                value={customRange.start}
                onChange={e => setCustomRange({ ...customRange, start: e.target.value })}
              />
              <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>to</span>
              <input
                type="date"
                className="input-field"
                style={{ width: 'auto', fontSize: '0.85rem', padding: '6px 12px', borderRadius: '10px' }}
                value={customRange.end}
                onChange={e => setCustomRange({ ...customRange, end: e.target.value })}
              />
            </motion.div>
          )}

          {/* Entity Filter Dropdown */}
          {entities.length > 0 && (
            <div style={{ position: 'relative' }}>
              <select
                className="input-field"
                value={selectedEntityId}
                onChange={e => setSelectedEntityId(e.target.value)}
                style={{
                  background: 'var(--glass-bg)',
                  border: '1px solid var(--glass-border)',
                  borderRadius: '14px',
                  padding: '10px 16px',
                  fontSize: '0.85rem',
                  fontWeight: '600',
                  color: 'white',
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  appearance: 'none',
                  minWidth: '160px',
                  marginBottom: 0
                }}
              >
                <option value="all">All Entities</option>
                {entities.map(en => (
                  <option key={en.id} value={en.id}>{en.name}</option>
                ))}
              </select>
              <Layers size={14} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', pointerEvents: 'none' }} />
            </div>
          )}
        </div>
      </section>

      {/* Group Sub-Filter & Balances */}
      <AnimatePresence>
        {viewCategory === 'groups' && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            style={{ marginBottom: '2.5rem' }}
          >
            <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '1rem' }}>
              {["All Groups", ...Array.from(new Set(transactions.filter(tx => tx.source === 'SPLITWISE' && tx.groupName && tx.groupName !== 'Individual').map(tx => tx.groupName as string)))].map(name => (
                <button
                  key={name}
                  onClick={() => setSelectedGroupName(name)}
                  style={{
                    whiteSpace: 'nowrap',
                    padding: '8px 16px',
                    borderRadius: '12px',
                    border: '1px solid #222',
                    background: selectedGroupName === name ? 'white' : '#0a0a0a',
                    color: selectedGroupName === name ? 'black' : 'var(--muted)',
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  {name.toUpperCase()}
                </button>
              ))}
            </div>

            {/* Balances Section */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
              gap: '1rem',
              marginTop: '0.5rem'
            }}>
              {swGroups
                .filter(g => g.name !== "Individual")
                .filter(group => {
                  if (!currentUser?.id) return false;
                  // Source of Truth: Check the member list for the current user's net balance
                  const me = group.members.find((m: any) => (m.id == currentUser.id || m.user_id == currentUser.id));
                  if (!me || !me.balance) return false;
                  // Group is active ONLY if net balance in any currency is non-zero
                  return me.balance.some((b: any) => Math.abs(parseFloat(b.amount)) >= 0.01);
                })
                .filter(g => selectedGroupName === "All Groups" ? true : g.name === selectedGroupName)
                .map(group => {
                  const isSelected = selectedGroupName === group.name;
                  const me = group.members.find((m: any) => (m.id == currentUser.id || m.user_id == currentUser.id));
                  const netBalance = me?.balance?.reduce((acc: number, b: any) => acc + parseFloat(b.amount), 0) || 0;
                  const isOwed = netBalance > 0.01;
                  const themeColor = isOwed ? 'var(--success)' : 'var(--accent)';
                  const glowColor = isOwed ? 'rgba(16, 185, 129, 0.15)' : 'rgba(244, 63, 94, 0.15)';

                  const allDebts = (group.simplified_debts && group.simplified_debts.length > 0)
                    ? group.simplified_debts
                    : (group.original_debts || []);

                  // Only show debts related to Me AND with a positive amount
                  const myDebts = allDebts.filter((debt: any) => {
                    const fromUser = group.members.find((m: any) => (m.id == debt.from || m.user_id == debt.from));
                    const toUser = group.members.find((m: any) => (m.id == debt.to || m.user_id == debt.to));

                    const isRelated = fromUser?.id == currentUser?.id || fromUser?.user_id == currentUser?.id ||
                      toUser?.id == currentUser?.id || toUser?.user_id == currentUser?.id;

                    return isRelated && Math.abs(parseFloat(debt.amount)) >= 0.01;
                  });

                  return (
                    <motion.div
                      key={group.id}
                      layout
                      onClick={() => setSelectedGroupName(group.name)}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="glass-card"
                      style={{
                        padding: '1.25rem',
                        cursor: 'pointer',
                        borderColor: isSelected ? themeColor : 'var(--glass-border)',
                        boxShadow: isSelected ? `0 0 20px ${glowColor}` : 'none',
                        transition: 'all 0.3s ease'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontWeight: '700', fontSize: '0.9rem', color: isSelected ? themeColor : 'var(--primary)' }}>{group.name.toUpperCase()}</span>
                          {isSelected && <motion.div layoutId="active-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: themeColor }} />}
                        </div>
                        <span style={{ fontSize: '0.75rem', color: isSelected ? themeColor : 'var(--muted)', fontWeight: '600' }}>
                          {myDebts.length} {isOwed ? 'OWED TO YOU' : 'YOU OWE'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {myDebts.map((debt: any, idx: number) => {
                          const findUser = (id: any) => {
                            const inGroup = group.members?.find((m: any) => m.id == id || m.user_id == id);
                            if (inGroup) return inGroup;
                            return swFriends?.find((f: any) => f.id == id || f.user_id == id);
                          };

                          const fromUser = findUser(debt.from);
                          const toUser = findUser(debt.to);

                          const isFromMe = (fromUser?.id == currentUser?.id || fromUser?.user_id == currentUser?.id) && currentUser?.id;
                          const isToMe = (toUser?.id == currentUser?.id || toUser?.user_id == currentUser?.id) && currentUser?.id;

                          const getName = (u: any) => {
                            if (!u) return "Someone";
                            return u.first_name || u.name || "Member";
                          };

                          const fromName = isFromMe ? "You" : getName(fromUser);
                          const toName = isToMe ? "You" : getName(toUser);

                          return (
                            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ fontWeight: '600' }}>{fromName}</span>
                                <span style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>{isFromMe ? 'owe' : 'owes'}</span>
                                <span style={{ fontWeight: '600' }}>{toName}</span>
                              </div>
                              <span style={{ fontWeight: '700', color: isToMe ? 'var(--success)' : 'var(--accent)' }}>
                                {parseFloat(debt.amount).toLocaleString(undefined, { style: 'currency', currency: debt.currency_code })}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      {isSelected && (
                        <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(244, 63, 94, 0.2)', fontSize: '0.75rem', color: 'var(--accent)', fontWeight: '600', textAlign: 'center' }}>
                          MY DEBTS & GROUP ACTIVITY SHOWN BELOW
                        </div>
                      )}
                    </motion.div>
                  );
                })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Transactions Section */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1.5rem' }}>Transactions</h3>
          <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Showing {displayedTransactions.length} of {filteredTransactions.length}</span>
        </div>

        <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--muted)' }}>Loading...</div>
          ) : displayedTransactions.length === 0 ? (
            <div style={{ padding: '4rem', textAlign: 'center', color: 'var(--muted)' }}>
              <Wallet size={48} style={{ marginBottom: '1rem', opacity: 0.2 }} />
              <p>No transactions found yet.</p>
              <p style={{ fontSize: '0.9rem' }}>Connect Splitwise or add a manual entry to get started.</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--glass-border)', textAlign: 'left', color: 'var(--muted)', fontSize: '0.85rem' }}>
                    <th style={{ padding: '1rem 1.5rem' }}>DATE</th>
                    <th style={{ padding: '1rem 1.5rem' }}>DESCRIPTION</th>
                    <th style={{ padding: '1rem 1.5rem' }}>CATEGORY</th>
                    <th style={{ padding: '1rem 1.5rem' }}>GROUP</th>
                    <th style={{ padding: '1rem 1.5rem', textAlign: 'right' }}>AMOUNT</th>
                    <th style={{ padding: '1rem 1.5rem', textAlign: 'center' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      onClick={() => {
                        setSelectedTx(tx);
                        setShowDetailModal(true);
                      }}
                      style={{ borderBottom: '1px solid var(--glass-border)', transition: 'background 0.2s', cursor: 'pointer' }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#ffffff05'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                    >
                      <td style={{ padding: '1rem 1.5rem', color: 'var(--muted)', fontSize: '0.9rem' }}>
                        {format(new Date(tx.date), "MMM d, yyyy")}
                      </td>
                      <td style={{ padding: '1rem 1.5rem', fontWeight: '500' }}>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span>{tx.title}</span>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '4px' }}>
                            {tx.createdBy && (
                              <span style={{ fontSize: '0.7rem', color: 'var(--muted)', background: '#111', padding: '2px 6px', borderRadius: '4px', textTransform: 'uppercase' }}>
                                BY {tx.createdBy}
                              </span>
                            )}
                            {tx.entity && (
                              <span style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: '600' }}>
                                VIA {tx.entity.name.toUpperCase()}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '1rem 1.5rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
                          <Tag size={12} /> {tx.category}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.5rem' }}>
                        <span className={`badge ${tx.source === 'SPLITWISE' ? 'badge-splitwise' : 'badge-manual'}`}>
                          {tx.source === 'MANUAL' ? 'PERSONAL' : (tx.groupName || 'INDIVIDUAL')}
                        </span>
                      </td>
                      <td style={{ padding: '1rem 1.5rem', textAlign: 'right', fontWeight: '700' }}>
                        ${tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td style={{ padding: '1rem 1.5rem', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTx({
                                id: tx.id,
                                title: tx.title,
                                amount: tx.amount,
                                date: new Date(tx.date).toISOString().split('T')[0],
                                category: tx.category,
                                entityId: tx.entityId,
                                source: tx.source
                              });
                              setShowEditModal(true);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--muted)',
                              cursor: 'pointer',
                              padding: '4px',
                              borderRadius: '4px',
                              transition: 'all 0.2s',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'}
                            onMouseLeave={(e) => e.currentTarget.style.color = 'var(--muted)'}
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTransaction(tx.id, tx.source);
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#ff4444',
                              cursor: 'pointer',
                              padding: '4px',
                              borderRadius: '4px',
                              transition: 'all 0.2s',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = '#ff444422'}
                            onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredTransactions.length > displayCount && (
                <div style={{ padding: '1.5rem', textAlign: 'center', borderTop: '1px solid var(--glass-border)' }}>
                  <button
                    className="btn-secondary"
                    onClick={() => setDisplayCount(prev => prev + 15)}
                    style={{ fontSize: '0.85rem', padding: '8px 24px' }}
                  >
                    Load More
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Add Transaction Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Transaction">
        <form onSubmit={handleCreateTransaction}>
          <div style={{ marginBottom: '1.25rem' }}>
            <label className="label">Description</label>
            <input
              className="input-field"
              placeholder="E.g. Testing"
              required
              value={newExpense.title}
              onChange={e => setNewExpense({ ...newExpense, title: e.target.value })}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <label className="label">Amount</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="number" step="0.01" className="input-field" placeholder="0.00" required
                  value={newExpense.amount}
                  onChange={e => setNewExpense({ ...newExpense, amount: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="label">Date</label>
              <input
                type="date" className="input-field" required
                value={newExpense.date}
                onChange={e => setNewExpense({ ...newExpense, date: e.target.value })}
              />
            </div>
          </div>

          <div style={{ marginBottom: '1.25rem' }}>
            <label className="label">Currency</label>
            <select
              className="input-field"
              value={newExpense.currency}
              onChange={e => setNewExpense({ ...newExpense, currency: e.target.value })}
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="INR">INR (₹)</option>
              <option value="CAD">CAD ($)</option>
              <option value="AUD">AUD ($)</option>
            </select>
          </div>

          <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '10px', background: '#111', padding: '12px', borderRadius: '12px', border: '1px solid #222' }}>
            <input
              type="checkbox"
              id="postToSplitwise"
              checked={newExpense.postToSplitwise}
              onChange={e => setNewExpense({ ...newExpense, postToSplitwise: e.target.checked })}
              style={{ width: '22px', height: '22px', cursor: 'pointer', accentColor: '#3b82f6' }}
            />
            <label htmlFor="postToSplitwise" style={{ fontSize: '0.95rem', cursor: 'pointer', fontWeight: '500' }}>
              Post to Splitwise
            </label>
          </div>

          <AnimatePresence>
            {newExpense.postToSplitwise && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                style={{ marginBottom: '1.25rem' }}
              >
                <div style={{ marginBottom: '1rem' }}>
                  <label className="label">Splitwise Group</label>
                  <select
                    className="input-field"
                    required={newExpense.postToSplitwise}
                    value={newExpense.groupId}
                    onChange={e => setNewExpense({ ...newExpense, groupId: e.target.value })}
                    style={{ marginBottom: 0 }}
                  >
                    <option value="0">Non-group expenses</option>
                    {swGroups.map(g => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>

                {(newExpense.groupId === "0" || newExpense.groupId === "") && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                  >
                    <label className="label">Select Friend to Split With</label>
                    <select
                      className="input-field"
                      value={newExpense.friendId}
                      onChange={e => setNewExpense({ ...newExpense, friendId: e.target.value })}
                      style={{ marginBottom: '1rem' }}
                    >
                      <option value="">Select a Friend</option>
                      {swFriends.map(f => (
                        <option key={f.id} value={f.id}>{f.first_name} {f.last_name}</option>
                      ))}
                    </select>

                    {!newExpense.friendId && (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <div style={{ flex: 1, height: '1px', background: '#222' }} />
                          <span style={{ fontSize: '0.7rem', color: 'var(--muted)', fontWeight: '700' }}>OR ADD MANUALLY</span>
                          <div style={{ flex: 1, height: '1px', background: '#222' }} />
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                          <div>
                            <label className="label" style={{ fontSize: '0.7rem' }}>Email Address</label>
                            <input
                              type="email"
                              className="input-field"
                              placeholder="friend@example.com"
                              value={newExpense.friendEmail}
                              onChange={e => setNewExpense({ ...newExpense, friendEmail: e.target.value })}
                              style={{ marginBottom: 0 }}
                            />
                          </div>
                          <div>
                            <label className="label" style={{ fontSize: '0.7rem' }}>Mobile Number</label>
                            <input
                              type="tel"
                              className="input-field"
                              placeholder="+1 234..."
                              value={newExpense.friendPhone}
                              onChange={e => setNewExpense({ ...newExpense, friendPhone: e.target.value })}
                              style={{ marginBottom: 0 }}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                )}

                <div style={{ marginTop: '1.25rem' }}>
                  <label className="label">Splitting Option</label>
                  <div style={{ display: 'flex', gap: '0.5rem', background: '#0a0a0a', padding: '4px', borderRadius: '10px', border: '1px solid #222' }}>
                    {[
                      { id: 'split', label: 'Split 50/50' },
                      { id: 'full', label: 'Friend Owes Full' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNewExpense({ ...newExpense, splitStrategy: opt.id as any })}
                        style={{
                          flex: 1,
                          padding: '8px',
                          borderRadius: '8px',
                          border: 'none',
                          background: newExpense.splitStrategy === opt.id ? 'white' : 'transparent',
                          color: newExpense.splitStrategy === opt.id ? 'black' : 'var(--muted)',
                          fontSize: '0.8rem',
                          fontWeight: '700',
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                      >
                        {opt.label.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <p style={{ fontSize: '0.7rem', color: 'var(--muted)', marginTop: '8px', padding: '0 4px' }}>
                    {newExpense.splitStrategy === 'split'
                      ? "You paid the total. Both of you will owe half."
                      : "You paid the total. Your friend will owe you the full amount."}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div style={{ marginBottom: '1rem' }}>
            <label className="label">Internal Entity Bucket (Optional)</label>
            <select
              className="input-field"
              value={newExpense.entityId}
              onChange={e => setNewExpense({ ...newExpense, entityId: e.target.value })}
              style={{ marginBottom: 0 }}
            >
              <option value="">None</option>
              {entities.map(e => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn-primary" style={{ width: '100%', height: '52px', justifyContent: 'center', fontSize: '1rem' }}>
            Save Transaction
          </button>
        </form>
      </Modal>

      {/* Connect Splitwise Modal */}
      <Modal isOpen={showConnectModal} onClose={() => setShowConnectModal(false)} title="Connect Splitwise">
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ background: '#1a1a00', padding: '1rem', borderRadius: '12px', border: '1px solid #330', color: '#f59e0b', fontSize: '0.85rem', marginBottom: '1.5rem', display: 'flex', gap: '10px' }}>
            <AlertCircle size={20} style={{ flexShrink: 0 }} />
            <p>Go to Splitwise Apps, register an app, and copy your <b>API Key</b> (OAuth Token).</p>
          </div>
          <label className="label">API Key</label>
          <input
            type="password"
            className="input-field"
            placeholder="Paste your Splitwise API Key here"
            value={splitwiseKey}
            onChange={e => setSplitwiseKey(e.target.value)}
          />
        </div>
        <button
          className="btn-primary"
          style={{ width: '100%', justifyContent: 'center' }}
          onClick={() => {
            localStorage.setItem('splitwise_api_key', splitwiseKey);
            setShowConnectModal(false);
            handleSyncSplitwise();
          }}
        >
          Save and Sync
        </button>
      </Modal>

      {/* Monthly Chart Modal */}
      <Modal isOpen={showChartModal} onClose={() => setShowChartModal(false)} title="Monthly Spending Breakdown">
        <div style={{ height: '450px', width: '100%', minWidth: '350px', display: 'flex', flexDirection: 'column' }}>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <RePieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="42%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={8}
                  dataKey="value"
                  animationBegin={0}
                  animationDuration={1200}
                >
                  {chartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={CHART_COLORS[index % CHART_COLORS.length]}
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth={2}
                      style={{ outline: 'none' }}
                    />
                  ))}
                </Pie>
                <ReTooltip
                  contentStyle={{
                    background: 'rgba(15, 15, 15, 0.95)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '12px',
                    boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                    backdropFilter: 'blur(10px)',
                    padding: '10px 14px'
                  }}
                  itemStyle={{ color: 'white', fontWeight: 'bold' }}
                />
                <Legend
                  verticalAlign="bottom"
                  align="center"
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ paddingTop: '20px' }}
                  formatter={(value, entry: any) => (
                    <span style={{ color: 'var(--muted)', fontSize: '0.8rem', fontWeight: '500', marginLeft: '6px' }}>
                      {value} ({((entry.payload.value / monthlyTotal) * 100).toFixed(1)}%)
                    </span>
                  )}
                />
              </RePieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)' }}>
              <ChartPie size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
              <p>No expense data for this month.</p>
            </div>
          )}
        </div>
        <div style={{ marginTop: '1rem', textAlign: 'center' }}>
          <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '0.25rem' }}>TOTAL SPENDING</div>
          <div style={{ fontSize: '2rem', fontWeight: '800', color: 'white' }}>
            ${monthlyTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
        </div>
      </Modal>

      {/* Edit Transaction Modal */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Transaction">
        {editingTx && (
          <form onSubmit={handleUpdateTransactionFull} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label className="label">Description</label>
              <input
                className="input-field"
                value={editingTx.title}
                required
                onChange={e => setEditingTx({ ...editingTx, title: e.target.value })}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label className="label">Amount</label>
                <input
                  type="number"
                  step="0.01"
                  className="input-field"
                  value={editingTx.amount}
                  required
                  onChange={e => setEditingTx({ ...editingTx, amount: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Date</label>
                <input
                  type="date"
                  className="input-field"
                  value={editingTx.date}
                  required
                  onChange={e => setEditingTx({ ...editingTx, date: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="label">Category</label>
              <input
                className="input-field"
                value={editingTx.category}
                required
                onChange={e => setEditingTx({ ...editingTx, category: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Entity (Optional)</label>
              <select
                className="input-field"
                value={editingTx.entityId || ""}
                onChange={e => setEditingTx({ ...editingTx, entityId: e.target.value || null })}
              >
                <option value="">No Entity</option>
                {entities.map(en => (
                  <option key={en.id} value={en.id}>{en.name}</option>
                ))}
              </select>
            </div>
            <div style={{ marginTop: '1rem', display: 'flex', gap: '1rem' }}>
              <button type="button" className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setShowEditModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Entity Modal */}
      <Modal isOpen={showEntityModal} onClose={() => setShowEntityModal(false)} title="Manage Entities">
        <form onSubmit={handleCreateEntity} style={{ marginBottom: '2rem' }}>
          <div style={{ marginBottom: '1rem' }}>
            <label className="label">Entity Name</label>
            <input
              className="input-field"
              placeholder="E.g. Personal Savings, Cash"
              required
              value={newEntity.name}
              onChange={e => setNewEntity({ ...newEntity, name: e.target.value })}
            />
          </div>
          <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            Add Entity
          </button>
        </form>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <label className="label">Existing Entities</label>
          {entities.length === 0 && <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>No entities yet.</p>}
          {entities.map(e => (
            <div key={e.id} style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              {editingEntity?.id === e.id ? (
                <div style={{ display: 'flex', gap: '0.5rem', flex: 1 }}>
                  <input
                    className="input-field"
                    style={{ padding: '4px 8px', marginBottom: 0 }}
                    value={editingEntity.name}
                    onChange={ev => setEditingEntity({ ...editingEntity, name: ev.target.value })}
                    onKeyDown={ev => {
                      if (ev.key === 'Enter') handleUpdateEntity(e.id, editingEntity.name);
                      if (ev.key === 'Escape') setEditingEntity(null);
                    }}
                    autoFocus
                  />
                  <button
                    onClick={() => handleUpdateEntity(e.id, editingEntity.name)}
                    style={{ background: 'var(--success)', border: 'none', color: 'white', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  >
                    <Check size={14} />
                  </button>
                  <button
                    onClick={() => setEditingEntity(null)}
                    style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <span style={{ fontWeight: '600', flex: 1 }}>{e.name}</span>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => setEditingEntity({ id: e.id, name: e.name })}
                      style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', padding: '4px', borderRadius: '6px', display: 'flex', alignItems: 'center', transition: 'all 0.2s ease' }}
                      onMouseEnter={(ev) => { ev.currentTarget.style.color = 'var(--accent)'; ev.currentTarget.style.background = 'rgba(244, 63, 94, 0.1)'; }}
                      onMouseLeave={(ev) => { ev.currentTarget.style.color = '#666'; ev.currentTarget.style.background = 'none'; }}
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => handleDeleteEntity(e.id)}
                      style={{ background: 'none', border: 'none', color: '#666', cursor: 'pointer', padding: '4px', borderRadius: '6px', display: 'flex', alignItems: 'center', transition: 'all 0.2s ease' }}
                      onMouseEnter={(ev) => { ev.currentTarget.style.color = 'var(--accent)'; ev.currentTarget.style.background = 'rgba(244, 63, 94, 0.1)'; }}
                      onMouseLeave={(ev) => { ev.currentTarget.style.color = '#666'; ev.currentTarget.style.background = 'none'; }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </Modal>

      {/* Transaction Detail Modal */}
      <Modal isOpen={showDetailModal} onClose={() => setShowDetailModal(false)} title="Transaction Details">
        {selectedTx && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ padding: '1.5rem', background: '#0a0a0a', borderRadius: '16px', border: '1px solid #222' }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>AMOUNT</div>
              <div style={{ fontSize: '2.5rem', fontWeight: '800', color: 'white' }}>
                {selectedTx.amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })} <span style={{ fontSize: '1rem', color: 'var(--muted)' }}>{selectedTx.currency || 'USD'}</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div>
                <label className="label">Date</label>
                <div style={{ fontWeight: '600' }}>{selectedTx.date ? format(new Date(selectedTx.date), "MMMM d, yyyy") : 'N/A'}</div>
              </div>
              <div>
                <label className="label">Category</label>
                <div style={{ fontWeight: '600' }}>{selectedTx.category}</div>
              </div>
              <div>
                <label className="label">Source</label>
                <div style={{ fontWeight: '600' }}>{selectedTx.source}</div>
              </div>
              <div>
                <label className="label">Type</label>
                <div style={{ fontWeight: '600' }}>{selectedTx.type}</div>
              </div>
            </div>

            {(selectedTx.groupName || selectedTx.createdBy) && (
              <div style={{ padding: '1rem', background: '#111', borderRadius: '12px' }}>
                {selectedTx.groupName && (
                  <div style={{ marginBottom: '0.5rem' }}>
                    <label className="label" style={{ fontSize: '0.7rem' }}>Splitwise Group</label>
                    <div style={{ fontWeight: '600' }}>{selectedTx.groupName}</div>
                  </div>
                )}
                {selectedTx.createdBy && (
                  <div>
                    <label className="label" style={{ fontSize: '0.7rem' }}>Created By</label>
                    <div style={{ fontWeight: '600' }}>{selectedTx.createdBy}</div>
                  </div>
                )}
              </div>
            )}

            {/* Entity Assignment */}
            <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
              <label className="label" style={{ fontSize: '0.7rem' }}>Linked Entity</label>
              <select
                className="input-field"
                style={{ padding: '8px 12px', marginBottom: 0, fontSize: '0.9rem' }}
                value={selectedTx.entityId || ""}
                onChange={(e) => handleUpdateTransaction(selectedTx.id, e.target.value || null)}
              >
                <option value="">No Entity</option>
                {entities.map(en => (
                  <option key={en.id} value={en.id}>{en.name}</option>
                ))}
              </select>
            </div>

            {selectedTx.externalId && (
              <div>
                <label className="label">Splitwise ID</label>
                <code style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>{selectedTx.externalId}</code>
              </div>
            )}

            <button
              className="btn-secondary"
              style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }}
              onClick={() => setShowDetailModal(false)}
            >
              Close
            </button>
          </div>
        )}
      </Modal>

      <style jsx>{`
        .label {
          display: block;
          font-size: 0.85rem;
          color: var(--muted);
          margin-bottom: 0.5rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          font-weight: 500;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </main>
  );
}

function Modal({ isOpen, onClose, title, children }: { isOpen: boolean, onClose: () => void, title: string, children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: '1rem', backdropFilter: 'blur(4px)'
        }}>
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            style={{
              width: '100%',
              maxWidth: '480px',
              maxHeight: '90vh',
              position: 'relative',
              background: 'rgba(10, 10, 10, 0.7)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '24px',
              padding: '2rem',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <button
              onClick={onClose}
              style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', zIndex: 10 }}
            >
              <X size={24} />
            </button>
            <h3 style={{ marginBottom: '1.5rem', fontSize: '1.5rem', fontWeight: '700', flexShrink: 0 }}>{title}</h3>
            <div style={{ overflowY: 'auto', paddingRight: '4px' }}>
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
