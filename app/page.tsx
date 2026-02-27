"use client";

import Script from "next/script";
import { useEffect } from "react";

// The entire app logic is in vanilla JS for maximum compatibility with the original
const APP_SCRIPT = `
(function() {
  // State
  let selectedCompany = null;
  let analysisResults = {};
  let agentInfo = {};
  let searchTimeout = null;
  let includeMna = false;
  let currentMode = 'company';
  let runningAgents = new Set();

  const agentColors = {
    financial: 'emerald', technology: 'cyan', management: 'amber', market: 'violet',
    mna: 'rose', supply: 'orange',
    background: 'sky', institution: 'teal', procurement: 'amber', network: 'purple',
  };

  // Init
  document.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();

  function init() {
    fetchAgentInfo();
    setupSearch();
  }

  async function fetchAgentInfo() {
    try {
      const resp = await fetch('/api/agents');
      agentInfo = await resp.json();
    } catch(e) { console.warn('Failed to fetch agent info', e); }
  }

  // --- Mode Switch ---
  window.switchMode = function(mode) {
    currentMode = mode;
    document.getElementById('mode-tab-company').className = 'mode-tab ' + (mode === 'company' ? 'mode-tab-active' : 'mode-tab-inactive');
    document.getElementById('mode-tab-person').className = 'mode-tab ' + (mode === 'person' ? 'mode-tab-active' : 'mode-tab-inactive');
    ['search-section','selected-section','person-search-section','progress-section','results-section','history-section'].forEach(id => {
      document.getElementById(id)?.classList.add('hidden');
    });
    if (mode === 'company') document.getElementById('search-section')?.classList.remove('hidden');
    else document.getElementById('person-search-section')?.classList.remove('hidden');
  };

  window.updatePersonButton = function() {
    const name = document.getElementById('person-name-input')?.value.trim();
    const btn = document.getElementById('person-analyze-btn');
    if (btn) btn.disabled = !name;
  };

  // --- Search ---
  function setupSearch() {
    const input = document.getElementById('search-input');
    const dropdown = document.getElementById('search-dropdown');
    if (!input || !dropdown) return;

    input.addEventListener('input', (e) => {
      const q = e.target.value.trim();
      if (searchTimeout) clearTimeout(searchTimeout);
      if (q.length < 1) { dropdown.classList.add('hidden'); return; }
      document.getElementById('search-spinner')?.classList.remove('hidden');
      searchTimeout = setTimeout(() => searchCompanies(q), 300);
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') dropdown.classList.add('hidden'); });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#search-input') && !e.target.closest('#search-dropdown')) dropdown.classList.add('hidden');
    });
  }

  async function searchCompanies(query) {
    const spinner = document.getElementById('search-spinner');
    const dropdown = document.getElementById('search-dropdown');
    try {
      const resp = await fetch('/api/search?q=' + encodeURIComponent(query));
      const results = await resp.json();
      spinner?.classList.add('hidden');
      if (results.length === 0) {
        dropdown.innerHTML = '<div class="px-5 py-4 text-sm text-slate-500">該当する企業が見つかりません</div>';
        dropdown.classList.remove('hidden');
        return;
      }
      dropdown.innerHTML = results.map(c => {
        const cJson = JSON.stringify(c).replace(/'/g, "\\\\'").replace(/"/g, '&quot;');
        return '<button onclick=\\'selectCompany(' + JSON.stringify(c).replace(/'/g, "\\\\\\\\'") + ')\\' class="w-full text-left px-5 py-3.5 hover:bg-slate-800/50 transition flex items-center justify-between group border-b border-slate-800/30 last:border-0"><div><span class="text-sm text-slate-200 font-medium group-hover:text-blue-300 transition">' + escapeHtml(c.name) + '</span>' + (c.secCode ? '<span class="ml-2 text-xs text-slate-600">' + escapeHtml(c.secCode) + '</span>' : '') + '</div><span class="text-[10px] text-slate-600 font-mono">' + escapeHtml(c.edinetCode) + '</span></button>';
      }).join('');
      dropdown.classList.remove('hidden');
    } catch(e) {
      spinner?.classList.add('hidden');
      dropdown.innerHTML = '<div class="px-5 py-4 text-sm text-red-400/80">検索エラー</div>';
      dropdown.classList.remove('hidden');
    }
  }

  window.selectCompany = function(company) {
    selectedCompany = company;
    document.getElementById('search-dropdown')?.classList.add('hidden');
    const input = document.getElementById('search-input');
    if (input) input.value = '';
    const nameEl = document.getElementById('selected-name');
    const codeEl = document.getElementById('selected-code');
    if (nameEl) nameEl.textContent = company.name;
    if (codeEl) codeEl.textContent = (company.secCode ? 'コード: ' + company.secCode + '  /  ' : '') + 'EDINET: ' + company.edinetCode;
    document.getElementById('selected-section')?.classList.remove('hidden');
  };

  window.clearSelection = function() {
    selectedCompany = null;
    document.getElementById('selected-section')?.classList.add('hidden');
    document.getElementById('search-input')?.focus();
  };

  // --- Company Analysis (Client-orchestrated) ---
  window.startAnalysis = async function() {
    if (!selectedCompany) return;
    analysisResults = {};
    runningAgents.clear();
    includeMna = document.getElementById('mna-toggle')?.checked || false;

    ['search-section','selected-section','results-section','history-section'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
    document.getElementById('progress-section')?.classList.remove('hidden');

    const baseAgents = ['financial', 'technology', 'management', 'market'];
    const mnaAgents = includeMna ? ['mna', 'supply'] : [];
    const allAgents = [...baseAgents, ...mnaAgents];

    buildProgressCards(allAgents);

    // Phase 0: EDINET
    let edinetSections = null;
    if (selectedCompany.edinetCode) {
      updateAgent('edinet', 'running');
      try {
        const resp = await fetch('/api/edinet', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({ edinet_code: selectedCompany.edinetCode }),
        });
        const data = await resp.json();
        edinetSections = data.sections;
        if (data.doc) {
          updateAgent('edinet', 'completed', data.doc.docDescription + ' (' + (data.sectionNames?.length || 0) + 'セクション)');
        } else {
          updateAgent('edinet', 'completed', data.note || '有報なし', true);
        }
      } catch(e) {
        updateAgent('edinet', 'completed', 'EDINET取得エラー', true);
      }
    } else {
      document.getElementById('edinet-card-wrapper')?.classList.add('hidden');
    }

    // Phase 1: Parallel agent analysis
    const promises = allAgents.map(agentId => runAgent(agentId, {
      company_name: selectedCompany.name,
      sec_code: selectedCompany.secCode || '',
      edinet_sections: edinetSections,
    }));

    await Promise.all(promises);

    // Phase 2: Cross analysis
    document.getElementById('cross-card-wrapper')?.classList.remove('hidden');
    await runAgent('cross', {
      company_name: selectedCompany.name,
      results: {
        financial: analysisResults.financial || '',
        technology: analysisResults.technology || '',
        management: analysisResults.management || '',
        market: analysisResults.market || '',
      },
    });

    // Phase 3: Startup advisory (if MNA)
    if (includeMna) {
      document.getElementById('startup-card-wrapper')?.classList.remove('hidden');
      await runAgent('startup', {
        company_name: selectedCompany.name,
        results: {
          financial: analysisResults.financial || '',
          technology: analysisResults.technology || '',
          management: analysisResults.management || '',
          market: analysisResults.market || '',
          mna: analysisResults.mna || '',
          supply: analysisResults.supply || '',
        },
      });
    }

    // Save to localStorage
    saveResult({
      type: 'company',
      company_name: selectedCompany.name,
      sec_code: selectedCompany.secCode || '',
      results: analysisResults,
    });

    showResults();
  };

  // --- Person Analysis ---
  window.startPersonAnalysis = async function() {
    const personName = document.getElementById('person-name-input')?.value.trim();
    if (!personName) return;
    const institutionName = document.getElementById('institution-name-input')?.value.trim() || '';

    analysisResults = {};
    runningAgents.clear();

    ['person-search-section','search-section','selected-section','results-section','history-section'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
    document.getElementById('progress-section')?.classList.remove('hidden');

    const agents = ['background', 'institution', 'procurement', 'network'];
    buildProgressCards(agents, true);

    // Phase 1: Parallel
    const promises = agents.map(agentId => runAgent(agentId, {
      person_name: personName,
      institution_name: institutionName,
    }));
    await Promise.all(promises);

    // Phase 2: Approach
    document.getElementById('approach-card-wrapper')?.classList.remove('hidden');
    await runAgent('approach', {
      person_name: personName,
      institution_name: institutionName,
      results: {
        background: analysisResults.background || '',
        institution: analysisResults.institution || '',
        procurement: analysisResults.procurement || '',
        network: analysisResults.network || '',
      },
    });

    saveResult({
      type: 'person',
      person_name: personName,
      institution_name: institutionName,
      results: analysisResults,
    });

    showResults();
  };

  // --- Run single agent with streaming ---
  async function runAgent(agentId, params) {
    updateAgent(agentId, 'running');
    runningAgents.add(agentId);

    try {
      const resp = await fetch('/api/analyze', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ agent: agentId, ...params }),
      });

      if (!resp.ok) {
        const err = await resp.text();
        analysisResults[agentId] = 'エラー: ' + err;
        updateAgent(agentId, 'error');
        return;
      }

      // Stream the response
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let text = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
      }

      analysisResults[agentId] = text;
      updateAgent(agentId, 'completed');
    } catch(e) {
      analysisResults[agentId] = 'エラー: ' + e.message;
      updateAgent(agentId, 'error');
    } finally {
      runningAgents.delete(agentId);
    }
  }

  // --- Progress UI ---
  function buildProgressCards(agents, isPerson) {
    const container = document.getElementById('progress-cards');
    container.innerHTML = agents.map(id => buildCard(id)).join('');
    container.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-' + Math.min(agents.length, 4) + ' gap-4';

    // EDINET card
    const ew = document.getElementById('edinet-card-wrapper');
    if (isPerson) { ew?.classList.add('hidden'); } else { ew?.classList.remove('hidden'); }

    // Reset EDINET
    const se = document.getElementById('status-edinet');
    if (se) se.textContent = '取得中...';
    const ie = document.getElementById('indicator-edinet');
    if (ie) ie.className = 'w-2.5 h-2.5 rounded-full bg-blue-400 pulse-dot';
    const be = document.getElementById('bar-edinet');
    if (be) { be.style.width = '60%'; be.className = 'h-full bar-running rounded-full transition-all duration-700'; }
    document.getElementById('edinet-detail')?.classList.add('hidden');

    // Hide special cards
    ['cross-card-wrapper','startup-card-wrapper','approach-card-wrapper'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
  }

  function buildCard(id) {
    const info = agentInfo[id] || { label: id, icon: '📋' };
    const color = agentColors[id] || 'slate';
    return '<div id="progress-card-'+id+'" class="glass-card rounded-xl p-5 transition-all duration-300 fade-in-scale"><div class="flex items-center gap-3.5"><div class="w-10 h-10 rounded-lg bg-'+color+'-500/10 border border-'+color+'-500/15 flex items-center justify-center text-xl shrink-0">'+info.icon+'</div><div class="flex-1 min-w-0"><h4 class="text-sm font-semibold text-white">'+info.label+'</h4><p id="status-'+id+'" class="text-xs text-slate-500 mt-0.5">待機中...</p></div><div id="indicator-'+id+'" class="w-2.5 h-2.5 rounded-full bg-slate-700 shrink-0"></div></div><div class="mt-3.5 h-1 bg-slate-800 rounded-full overflow-hidden"><div id="bar-'+id+'" class="h-full bg-slate-700 rounded-full transition-all duration-700" style="width:0%"></div></div></div>';
  }

  function updateAgent(agentId, status, detail, isWarning) {
    const statusEl = document.getElementById('status-' + agentId);
    const indicator = document.getElementById('indicator-' + agentId);
    const bar = document.getElementById('bar-' + agentId);

    if (status === 'running') {
      if (statusEl) statusEl.textContent = agentId === 'edinet' ? '有価証券報告書を検索中...' : '分析中...';
      if (indicator) indicator.className = 'w-2.5 h-2.5 rounded-full bg-blue-400 pulse-dot';
      if (bar) { bar.style.width = '60%'; bar.className = 'h-full bar-running rounded-full transition-all duration-700'; }
    } else if (status === 'completed') {
      if (statusEl) statusEl.textContent = detail || '完了';
      if (indicator) indicator.className = 'w-2.5 h-2.5 rounded-full ' + (isWarning ? 'bg-amber-400' : 'bg-emerald-400');
      if (bar) { bar.style.width = '100%'; bar.className = 'h-full bar-done rounded-full transition-all duration-700'; }
      if (agentId === 'edinet' && detail) {
        const detailEl = document.getElementById('edinet-detail');
        if (detailEl) { detailEl.textContent = detail; detailEl.classList.remove('hidden'); }
      }
    } else if (status === 'error') {
      if (statusEl) statusEl.textContent = 'エラー';
      if (indicator) indicator.className = 'w-2.5 h-2.5 rounded-full bg-red-400';
      if (bar) { bar.style.width = '100%'; bar.className = 'h-full bg-red-500/50 rounded-full transition-all duration-700'; }
    }
  }

  // --- Results ---
  function showResults() {
    document.getElementById('progress-section')?.classList.add('hidden');
    document.getElementById('results-section')?.classList.remove('hidden');

    const tabs = currentMode === 'person'
      ? ['background','institution','procurement','network','approach']
      : ['financial','technology','management','market','mna','supply','cross','startup'];

    const tabContainer = document.getElementById('result-tabs');
    tabContainer.innerHTML = tabs.filter(t => analysisResults[t]).map((id, i) => {
      const info = agentInfo[id] || { label: id, icon: '📋' };
      return '<button onclick="window.switchTab(\\''+id+'\\')" id="tab-'+id+'" class="result-tab '+(i===0?'result-tab-active':'')+'">' + info.icon + ' ' + info.label + '</button>';
    }).join('') + '<div class="flex-1"></div><button onclick="window.resetUI()" class="result-tab text-slate-600 hover:text-slate-300">+ 新規分析</button>';

    const firstTab = tabs.find(t => analysisResults[t]);
    if (firstTab) window.switchTab(firstTab);
  }

  window.switchTab = function(tabId) {
    document.querySelectorAll('#result-tabs button[id^="tab-"]').forEach(btn => {
      btn.className = btn.id === 'tab-'+tabId ? 'result-tab result-tab-active' : 'result-tab';
    });
    const content = document.getElementById('result-content');
    const md = analysisResults[tabId] || '結果がありません';
    if (typeof marked !== 'undefined') {
      content.innerHTML = '<div class="fade-in">' + marked.parse(md) + '</div>';
    } else {
      content.innerHTML = '<pre class="whitespace-pre-wrap text-sm">' + escapeHtml(md) + '</pre>';
    }
  };

  // --- History (localStorage) ---
  window.showHistory = async function() {
    ['search-section','selected-section','person-search-section','progress-section','results-section'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
    document.getElementById('history-section')?.classList.remove('hidden');

    const history = getHistory();
    const container = document.getElementById('history-list');
    if (history.length === 0) {
      container.innerHTML = '<div class="text-center py-16"><p class="text-slate-600 text-sm">分析履歴がありません</p></div>';
      return;
    }
    container.innerHTML = history.map((r, i) => {
      const isPerson = r.type === 'person';
      const icon = isPerson ? '👤' : '🏢';
      const title = isPerson ? (r.person_name || '不明') : (r.company_name || '不明');
      const badge = isPerson ? '個人分析' : '企業分析';
      const badgeColor = isPerson ? 'purple' : 'blue';
      const sub = isPerson ? (r.institution_name || '') : (r.sec_code || '');
      const ts = r.timestamp ? new Date(r.timestamp).toLocaleDateString('ja-JP', {year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}) : '';
      return '<button onclick="window.loadHistoryResult('+i+')" class="w-full glass-card rounded-xl p-5 text-left group"><div class="flex items-center justify-between"><div class="flex items-center gap-4"><div class="w-10 h-10 rounded-lg bg-'+badgeColor+'-500/10 border border-'+badgeColor+'-500/15 flex items-center justify-center text-lg">'+icon+'</div><div><div class="flex items-center gap-2.5"><h4 class="text-sm text-white font-semibold group-hover:text-blue-300 transition">'+escapeHtml(title)+'</h4><span class="text-[10px] px-1.5 py-0.5 rounded bg-'+badgeColor+'-500/10 text-'+badgeColor+'-400/70 font-medium">'+badge+'</span></div><p class="text-xs text-slate-600 mt-1">'+escapeHtml(sub+(sub&&ts?' / ':'')+ts)+'</p></div></div><svg class="w-4 h-4 text-slate-700 group-hover:text-blue-400 transition" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/></svg></div></button>';
    }).join('');
  };

  window.hideHistory = function() {
    document.getElementById('history-section')?.classList.add('hidden');
    if (currentMode === 'person') document.getElementById('person-search-section')?.classList.remove('hidden');
    else document.getElementById('search-section')?.classList.remove('hidden');
  };

  window.loadHistoryResult = function(index) {
    const history = getHistory();
    const r = history[index];
    if (!r) return;
    analysisResults = r.results || {};
    currentMode = r.type === 'person' ? 'person' : 'company';
    document.getElementById('mode-tab-company').className = 'mode-tab ' + (currentMode === 'company' ? 'mode-tab-active' : 'mode-tab-inactive');
    document.getElementById('mode-tab-person').className = 'mode-tab ' + (currentMode === 'person' ? 'mode-tab-active' : 'mode-tab-inactive');
    document.getElementById('history-section')?.classList.add('hidden');
    showResults();
  };

  function saveResult(data) {
    try {
      const history = getHistory();
      history.unshift({ ...data, timestamp: new Date().toISOString() });
      if (history.length > 50) history.length = 50;
      localStorage.setItem('mosaic_history', JSON.stringify(history));
    } catch(e) { console.warn('Failed to save history', e); }
  }

  function getHistory() {
    try {
      return JSON.parse(localStorage.getItem('mosaic_history') || '[]');
    } catch { return []; }
  }

  // --- Utility ---
  window.resetUI = function() {
    selectedCompany = null;
    analysisResults = {};
    ['selected-section','progress-section','results-section','history-section'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
    if (currentMode === 'person') {
      document.getElementById('search-section')?.classList.add('hidden');
      document.getElementById('person-search-section')?.classList.remove('hidden');
    } else {
      document.getElementById('person-search-section')?.classList.add('hidden');
      document.getElementById('search-section')?.classList.remove('hidden');
      document.getElementById('search-input')?.focus();
    }
  };

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
})();
`;

export default function Home() {
  return (
    <>
      <Script
        src="https://cdn.tailwindcss.com"
        strategy="beforeInteractive"
      />
      <Script
        src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"
        strategy="beforeInteractive"
      />
      <Script id="tailwind-config" strategy="beforeInteractive">{`
        tailwind.config = {
          darkMode: 'class',
          theme: { extend: { fontFamily: { sans: ['Inter','Noto Sans JP','system-ui','sans-serif'] } } }
        }
      `}</Script>

      <style jsx global>{`
        *, *::before, *::after { font-family: 'Inter', 'Noto Sans JP', system-ui, sans-serif; }
        body {
          background: #06080f;
          background-image:
            radial-gradient(ellipse 80% 60% at 10% 20%, rgba(56,89,160,0.08) 0%, transparent 60%),
            radial-gradient(ellipse 60% 50% at 85% 70%, rgba(109,40,217,0.06) 0%, transparent 60%),
            radial-gradient(ellipse 50% 40% at 50% 100%, rgba(14,116,144,0.05) 0%, transparent 50%);
          min-height: 100vh; color: #cbd5e1;
        }
        .glass-header { background: rgba(10,14,26,0.75); backdrop-filter: blur(20px) saturate(1.4); border-bottom: 1px solid rgba(148,163,184,0.08); }
        .glass-card { background: linear-gradient(135deg,rgba(15,23,42,0.7),rgba(15,23,42,0.5)); backdrop-filter: blur(8px); border: 1px solid rgba(148,163,184,0.08); transition: all 0.3s ease; }
        .glass-card:hover { border-color: rgba(148,163,184,0.15); box-shadow: 0 4px 24px rgba(0,0,0,0.2); }
        .glass-panel { background: rgba(15,23,42,0.6); backdrop-filter: blur(12px); border: 1px solid rgba(148,163,184,0.06); }
        .glow-blue { box-shadow: 0 0 30px rgba(59,130,246,0.12); }
        @keyframes pulse-dot { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.4;transform:scale(0.85)} }
        .pulse-dot { animation: pulse-dot 1.8s ease-in-out infinite; }
        @keyframes fadeIn { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        .fade-in { animation: fadeIn 0.4s ease-out; }
        @keyframes fadeInScale { from{opacity:0;transform:scale(0.96) translateY(8px)} to{opacity:1;transform:scale(1) translateY(0)} }
        .fade-in-scale { animation: fadeInScale 0.35s ease-out; }
        .mode-tab { font-size:0.8125rem; padding:0.5rem 1rem; border-radius:0.5rem; transition:all 0.25s ease; border:1px solid transparent; }
        .mode-tab-active { background:rgba(59,130,246,0.12); color:#93c5fd; font-weight:600; border-color:rgba(59,130,246,0.25); }
        .mode-tab-inactive { color:#64748b; }
        .mode-tab-inactive:hover { color:#94a3b8; background:rgba(148,163,184,0.06); }
        .result-tab { padding:0.875rem 1.25rem; font-size:0.8125rem; font-weight:500; white-space:nowrap; border-bottom:2px solid transparent; transition:all 0.25s ease; color:#64748b; }
        .result-tab:hover { color:#94a3b8; background:rgba(148,163,184,0.04); }
        .result-tab-active { color:#93c5fd; border-color:#3b82f6; background:rgba(59,130,246,0.06); }
        .search-dropdown { max-height:360px; overflow-y:auto; }
        .search-dropdown::-webkit-scrollbar { width:5px; }
        .search-dropdown::-webkit-scrollbar-thumb { background:rgba(148,163,184,0.2); border-radius:4px; }
        .bar-running { background:linear-gradient(90deg,#3b82f6,#6366f1); box-shadow:0 0 8px rgba(59,130,246,0.4); }
        .bar-done { background:linear-gradient(90deg,#22c55e,#10b981); box-shadow:0 0 8px rgba(34,197,94,0.3); }
        .input-field { background:rgba(15,23,42,0.6); border:1px solid rgba(148,163,184,0.12); border-radius:0.75rem; color:#e2e8f0; transition:all 0.25s ease; }
        .input-field::placeholder { color:#475569; }
        .input-field:focus { outline:none; border-color:rgba(59,130,246,0.5); box-shadow:0 0 0 3px rgba(59,130,246,0.08); }
        .btn-primary { background:linear-gradient(135deg,#3b82f6,#7c3aed); color:#fff; font-weight:600; border-radius:0.625rem; transition:all 0.25s ease; box-shadow:0 2px 12px rgba(59,130,246,0.25); }
        .btn-primary:hover { background:linear-gradient(135deg,#60a5fa,#8b5cf6); transform:translateY(-1px); }
        .btn-primary:disabled { opacity:0.35; cursor:not-allowed; transform:none; box-shadow:none; }
        .btn-ghost { color:#64748b; border:1px solid rgba(148,163,184,0.12); border-radius:0.5rem; transition:all 0.25s ease; }
        .btn-ghost:hover { color:#e2e8f0; background:rgba(148,163,184,0.08); border-color:rgba(148,163,184,0.2); }
        .markdown-body { line-height:1.8; color:#cbd5e1; font-size:0.9375rem; }
        .markdown-body h1 { font-size:1.625em; font-weight:700; margin:1.5em 0 0.6em; color:#f1f5f9; border-bottom:1px solid rgba(148,163,184,0.1); padding-bottom:0.4em; }
        .markdown-body h2 { font-size:1.35em; font-weight:600; margin:1.3em 0 0.5em; color:#e2e8f0; }
        .markdown-body h3 { font-size:1.125em; font-weight:600; margin:1em 0 0.4em; color:#94a3b8; }
        .markdown-body p { margin:0.6em 0; }
        .markdown-body ul,.markdown-body ol { margin:0.6em 0; padding-left:1.5em; }
        .markdown-body li { margin:0.35em 0; line-height:1.7; }
        .markdown-body strong { color:#f1f5f9; font-weight:600; }
        .markdown-body table { border-collapse:collapse; width:100%; margin:1.2em 0; font-size:0.875em; }
        .markdown-body th,.markdown-body td { border:1px solid rgba(148,163,184,0.1); padding:0.625em 0.875em; text-align:left; }
        .markdown-body th { background:rgba(51,65,85,0.3); color:#e2e8f0; font-weight:600; }
        .markdown-body tr:hover td { background:rgba(51,65,85,0.15); }
        .markdown-body code { background:rgba(51,65,85,0.4); padding:0.15em 0.4em; border-radius:4px; font-size:0.875em; color:#93c5fd; }
        .markdown-body pre { background:rgba(10,14,26,0.8); padding:1.2em; border-radius:0.625rem; overflow-x:auto; margin:1em 0; border:1px solid rgba(148,163,184,0.06); }
        .markdown-body pre code { background:transparent; padding:0; }
        .markdown-body blockquote { border-left:3px solid rgba(59,130,246,0.4); padding-left:1em; margin:1em 0; color:#94a3b8; font-style:italic; }
        .markdown-body hr { border:none; border-top:1px solid rgba(148,163,184,0.08); margin:2em 0; }
      `}</style>

      {/* Header */}
      <header className="glass-header sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 flex items-center justify-center text-sm font-extrabold text-white shadow-lg shadow-blue-500/20">
              M
            </div>
            <div>
              <h1 className="text-base font-bold text-white tracking-tight">Mosaic Analyst</h1>
              <p className="text-[10px] text-slate-500 tracking-wide uppercase">Analysis Platform</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-900/50 rounded-lg p-1 border border-slate-800/50">
            <button id="mode-tab-company" onClick={() => (window as any).switchMode("company")} className="mode-tab mode-tab-active">
              🏢 企業分析
            </button>
            <button id="mode-tab-person" onClick={() => (window as any).switchMode("person")} className="mode-tab mode-tab-inactive">
              👤 個人分析
            </button>
          </div>
          <button onClick={() => (window as any).showHistory()} className="btn-ghost text-xs flex items-center gap-1.5 px-3 py-2">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            履歴
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10">
        {/* Company Search */}
        <section id="search-section" className="mb-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-extrabold text-white mb-3 tracking-tight">企業を検索して分析を開始</h2>
            <p className="text-slate-500 text-sm max-w-lg mx-auto leading-relaxed">EDINET企業データベースから検索。AIエージェントが並列で多角的に分析します。</p>
          </div>
          <div className="max-w-2xl mx-auto relative">
            <div className="relative">
              <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input id="search-input" type="text" placeholder="企業名または証券コードを入力..." className="w-full input-field pl-12 pr-4 py-4 text-base" autoComplete="off" />
              <div id="search-spinner" className="absolute right-4 top-1/2 -translate-y-1/2 hidden">
                <svg className="animate-spin w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx={12} cy={12} r={10} stroke="currentColor" strokeWidth={4} /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
              </div>
            </div>
            <div id="search-dropdown" className="absolute top-full left-0 right-0 mt-2 glass-panel rounded-xl overflow-hidden search-dropdown hidden z-40 shadow-2xl shadow-black/40" />
          </div>
        </section>

        {/* Selected Company */}
        <section id="selected-section" className="mb-8 hidden">
          <div className="max-w-2xl mx-auto glass-card rounded-xl p-6 glow-blue fade-in-scale">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-blue-400/70 mb-1.5 font-medium">分析対象</p>
                <h3 id="selected-name" className="text-xl font-bold text-white tracking-tight" />
                <p id="selected-code" className="text-xs text-slate-500 mt-1" />
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer select-none" title="M&A・起業分析を追加">
                  <div className="relative">
                    <input type="checkbox" id="mna-toggle" className="sr-only peer" />
                    <div className="w-9 h-5 bg-slate-700 rounded-full peer-checked:bg-purple-500/80 transition-colors" />
                    <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-4 shadow-sm" />
                  </div>
                  <span className="text-xs text-slate-500">M&A・起業分析</span>
                </label>
                <button onClick={() => (window as any).clearSelection()} className="btn-ghost px-3.5 py-2 text-xs">変更</button>
                <button onClick={() => (window as any).startAnalysis()} className="btn-primary px-6 py-2.5 text-sm">分析開始</button>
              </div>
            </div>
          </div>
        </section>

        {/* Person Search */}
        <section id="person-search-section" className="mb-8 hidden">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-extrabold text-white mb-3 tracking-tight">決裁者を分析</h2>
            <p className="text-slate-500 text-sm max-w-lg mx-auto leading-relaxed">人物名を入力して多角的に分析し、アプローチ戦略を生成します。</p>
          </div>
          <div className="max-w-xl mx-auto space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-2">人物名 <span className="text-red-400/80">*</span></label>
              <input id="person-name-input" type="text" placeholder="例: 山田太郎" className="w-full input-field px-4 py-3.5 text-base" onInput={() => (window as any).updatePersonButton()} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-2">所属機関名 <span className="text-slate-600 font-normal">（任意）</span></label>
              <input id="institution-name-input" type="text" placeholder="例: ○○大学病院" className="w-full input-field px-4 py-3.5 text-base" />
            </div>
            <div className="pt-3 text-center">
              <button id="person-analyze-btn" onClick={() => (window as any).startPersonAnalysis()} disabled className="btn-primary px-10 py-3 text-sm">分析開始</button>
            </div>
          </div>
        </section>

        {/* Progress */}
        <section id="progress-section" className="mb-8 hidden">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <svg className="animate-spin w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx={12} cy={12} r={10} stroke="currentColor" strokeWidth={4} /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight">分析実行中</h3>
              <p className="text-xs text-slate-500">各エージェントが並列で分析しています</p>
            </div>
          </div>
          <div id="edinet-card-wrapper" className="mb-5">
            <div id="progress-card-edinet" className="glass-card rounded-xl p-5">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/15 flex items-center justify-center text-xl">📑</div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-semibold text-white">EDINET 有価証券報告書取得</h4>
                  <p id="status-edinet" className="text-xs text-slate-500 mt-0.5">取得中...</p>
                  <p id="edinet-detail" className="text-xs text-slate-600 mt-0.5 hidden truncate" />
                </div>
                <div id="indicator-edinet" className="w-2.5 h-2.5 rounded-full bg-blue-400 pulse-dot" />
              </div>
              <div className="mt-3.5 h-1 bg-slate-800 rounded-full overflow-hidden">
                <div id="bar-edinet" className="h-full bar-running rounded-full transition-all duration-700" style={{ width: "60%" }} />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" id="progress-cards" />
          <div id="cross-card-wrapper" className="mt-4 hidden">
            <div className="glass-card rounded-xl p-5">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/15 flex items-center justify-center text-xl">🧩</div>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-white">クロス分析</h4>
                  <p id="status-cross" className="text-xs text-slate-500 mt-0.5">待機中...</p>
                </div>
                <div id="indicator-cross" className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              </div>
              <div className="mt-3.5 h-1 bg-slate-800 rounded-full overflow-hidden">
                <div id="bar-cross" className="h-full bg-slate-700 rounded-full transition-all duration-700" style={{ width: "0%" }} />
              </div>
            </div>
          </div>
          <div id="startup-card-wrapper" className="mt-4 hidden">
            <div className="glass-card rounded-xl p-5">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-orange-500/10 border border-orange-500/15 flex items-center justify-center text-xl">🚀</div>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-white">起業アドバイザー</h4>
                  <p id="status-startup" className="text-xs text-slate-500 mt-0.5">待機中...</p>
                </div>
                <div id="indicator-startup" className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              </div>
              <div className="mt-3.5 h-1 bg-slate-800 rounded-full overflow-hidden">
                <div id="bar-startup" className="h-full bg-slate-700 rounded-full transition-all duration-700" style={{ width: "0%" }} />
              </div>
            </div>
          </div>
          <div id="approach-card-wrapper" className="mt-4 hidden">
            <div className="glass-card rounded-xl p-5">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-500/15 flex items-center justify-center text-xl">🎯</div>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-white">アプローチ戦略</h4>
                  <p id="status-approach" className="text-xs text-slate-500 mt-0.5">待機中...</p>
                </div>
                <div id="indicator-approach" className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              </div>
              <div className="mt-3.5 h-1 bg-slate-800 rounded-full overflow-hidden">
                <div id="bar-approach" className="h-full bg-slate-700 rounded-full transition-all duration-700" style={{ width: "0%" }} />
              </div>
            </div>
          </div>
        </section>

        {/* Results */}
        <section id="results-section" className="hidden">
          <div className="glass-panel rounded-xl overflow-hidden shadow-2xl shadow-black/20">
            <div className="flex border-b border-slate-800/60 overflow-x-auto" id="result-tabs" />
            <div id="result-content" className="p-8 markdown-body min-h-[400px]" />
          </div>
        </section>

        {/* History */}
        <section id="history-section" className="hidden">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-xl font-bold text-white tracking-tight">分析履歴</h3>
              <p className="text-xs text-slate-500 mt-1">過去の分析結果（ブラウザに保存）</p>
            </div>
            <button onClick={() => (window as any).hideHistory()} className="btn-ghost text-xs px-3.5 py-2">← 戻る</button>
          </div>
          <div id="history-list" className="space-y-3" />
        </section>
      </main>

      <Script id="app-logic" strategy="afterInteractive">
        {APP_SCRIPT}
      </Script>
    </>
  );
}
