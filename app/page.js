'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Sprout, Droplets, Thermometer, Bell, House, Map as MapIcon, Leaf, Cloud, CloudSun, Sun, CloudRain, Wheat, CircleCheck, Box, Square, Languages, CircleHelp, RotateCcw, Palette, Rotate3d, SlidersHorizontal, Users, LogOut, LockKeyhole, UserPlus, Trash2 } from 'lucide-react';
import { status, alertsFor, worstLevel, DEFAULT_THRESHOLDS } from '../lib/status.js';
import { STR, LANGS, LOCALE, plotName, CROPS } from '../lib/i18n.js';

const api = async (url, opts = {}) => {
  const r = await fetch(url, { ...opts, headers: { 'content-type': 'application/json' }, body: opts.body && JSON.stringify(opts.body) });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
};

const METRICS = [
  { key: 'soil', unit: '%', color: '#2b6cb0', icon: Droplets },
  { key: 'temp', unit: '°C', color: '#dd6b20', icon: Thermometer },
  { key: 'humidity', unit: '%', color: '#319795', icon: Cloud },
];
const NAV = [
  { href: '#top', icon: House, key: 'top' },
  { href: '#map', icon: MapIcon, key: 'map' },
  { href: '#alerts', icon: Bell, key: 'alerts' },
  { href: '#plots', icon: Leaf, key: 'plots' },
  { href: '#team', icon: Users, key: 'team' },
];
const UNIT = Object.fromEntries(METRICS.map((m) => [m.key, m.unit]));
const GUIDE_ICONS = [Palette, Rotate3d, Bell, SlidersHorizontal];
const LANG_KEY = 'farm-lang', SEEN_KEY = 'farm-guide-seen';
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

// WebGL only runs in the browser.
const Farm3D = dynamic(() => import('./Farm3D.js'), { ssr: false, loading: () => <div className="farm3d loading" /> });

function Spark({ values, color, label }) {
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${38 - ((v - min) / span) * 36}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={label(min, max)}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function FarmMap({ plots, levels, t, lang }) {
  return (
    <svg className="map" viewBox="0 0 100 60" role="img" aria-label={t.mapLabel}>
      <defs>
        <pattern id="rows" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="3" height="3" fill="#4f7a3a" /><rect width="1.2" height="3" fill="#5f8c45" />
        </pattern>
      </defs>
      <rect width="100" height="60" rx="2" fill="url(#rows)" />
      {plots.map((p) => {
        const level = levels[p.id];
        const { x, y, w, h } = p.area;
        return (
          <a key={p.id} href={`#plot-${p.id}`} aria-label={`${plotName(p.id, lang)}: ${t.level[level]}`}>
            <rect x={x} y={y} width={w} height={h} rx="1.5" className={`area ${level}`} />
            <rect x={x + w / 2 - 14} y={y + h / 2 - 7} width="28" height="13" rx="2.5" className="pill" />
            <text x={x + w / 2} y={y + h / 2 - 1} className="area-name">{CROPS[p.id][lang]}</text>
            <text x={x + w / 2} y={y + h / 2 + 4} className={`area-level ${level}`}>{t.level[level]}</text>
          </a>
        );
      })}
    </svg>
  );
}

function Settings({ th, setTh, t, editable }) {
  const [draft, setDraft] = useState(th);
  const [msg, setMsg] = useState('');
  useEffect(() => setDraft(th), [th]);
  const set = (m, k, v) => setDraft({ ...draft, [m]: { ...draft[m], [k]: v } });
  const save = (e) => {
    e.preventDefault();
    const next = {};
    for (const m of METRICS) {
      const low = Number(draft[m.key].low), high = Number(draft[m.key].high);
      if (!Number.isFinite(low) || !Number.isFinite(high) || draft[m.key].low === '' || draft[m.key].high === '' || low >= high)
        return setMsg(t.rangeErr(t.metric[m.key]));
      next[m.key] = { low, high };
    }
    setTh(next).then((err) => setMsg(err ? t.err[err] ?? t.err.network : t.saved));
  };
  return (
    <details className="settings" id="settings">
      <summary>{t.settings}</summary>
      {!editable && <p className="muted small">{t.readOnly}</p>}
      <form onSubmit={save}>
        <fieldset disabled={!editable} className="plain">
        {METRICS.map((m) => (
          <fieldset key={m.key}>
            <legend>{t.metric[m.key]} ({m.unit})</legend>
            <label>{t.min} <input type="number" inputMode="decimal" step="any" value={draft[m.key].low} onChange={(e) => set(m.key, 'low', e.target.value)} /></label>
            <label>{t.max} <input type="number" inputMode="decimal" step="any" value={draft[m.key].high} onChange={(e) => set(m.key, 'high', e.target.value)} /></label>
          </fieldset>
        ))}
        {editable && (
          <div className="buttons">
            <button type="submit">{t.save}</button>
            <button type="button" onClick={() => setTh(DEFAULT_THRESHOLDS).then((err) => setMsg(err ? t.err[err] ?? t.err.network : t.wasReset))}>{t.reset}</button>
            <span role="status">{msg}</span>
          </div>
        )}
        </fieldset>
      </form>
    </details>
  );
}

function LangPicker({ lang, onPick }) {
  return (
    <main className="onboard">
      <div className="onboard-card">
        <div className="onboard-logo"><Sprout aria-hidden="true" /></div>
        <p className="onboard-brand">{STR.th.appName} · {STR.en.appName}</p>
        <h1>{STR[lang].chooseLang}</h1>
        <p className="muted">{STR[lang].chooseLangSub}</p>
        <div className="lang-choices">
          <button type="button" className="lang-btn" onClick={() => onPick('th')} lang="th"><span className="lang-code">TH</span>ภาษาไทย</button>
          <button type="button" className="lang-btn" onClick={() => onPick('en')} lang="en"><span className="lang-code">EN</span>English</button>
        </div>
      </div>
    </main>
  );
}

function Guide({ t, onDone }) {
  const [i, setI] = useState(0);
  const h = useRef(null);
  useEffect(() => h.current?.focus(), [i]);
  const last = i === t.guide.length - 1;
  const Icon = GUIDE_ICONS[i];
  const [title, body] = t.guide[i];
  return (
    <main className="onboard">
      <div className="onboard-card guide">
        <div className="guide-top">
          <span className="muted">{t.stepOf(i + 1, t.guide.length)}</span>
          <button type="button" className="link-btn" onClick={onDone}>{t.skip}</button>
        </div>
        <div className="guide-icon"><Icon aria-hidden="true" /></div>
        {i === 0 && (
          <ul className="legend big-legend" aria-hidden="true">
            <li><i className="dot ok" />{t.level.ok}</li><li><i className="dot warn" />{t.level.warn}</li><li><i className="dot bad" />{t.level.bad}</li>
          </ul>
        )}
        <h1 ref={h} tabIndex={-1}>{title}</h1>
        <p className="guide-body">{body}</p>
        <div className="dots" aria-hidden="true">{t.guide.map((_, k) => <i key={k} className={k === i ? 'on' : undefined} />)}</div>
        <div className="guide-nav">
          <button type="button" className="btn ghost" onClick={() => setI(i - 1)} disabled={i === 0}>{t.back}</button>
          <button type="button" className="btn primary" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? t.start : t.next}</button>
        </div>
      </div>
    </main>
  );
}


function Field({ label, hint, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-describedby={hint ? id + '-h' : undefined} {...props} />
      {hint && <small id={id + '-h'} className="muted">{hint}</small>}
    </div>
  );
}

function AuthScreen({ t, setup, onDone, lang, setLang }) {
  const [f, setF] = useState({ name: '', username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await api(setup ? '/api/auth/setup' : '/api/auth/login', { method: 'POST', body: f }).catch(() => null);
    setBusy(false);
    if (r?.ok) onDone(r.data.user);
    else setErr(t.err[r?.data?.error] ?? t.err.network);
  };
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <main className="onboard">
      <form className="onboard-card auth" onSubmit={submit}>
        <button type="button" className="chip lang-corner" onClick={() => setLang(lang === 'th' ? 'en' : 'th')}><Languages aria-hidden="true" />{lang === 'th' ? 'EN' : 'TH'}</button>
        <div className="onboard-logo"><LockKeyhole aria-hidden="true" /></div>
        <h1>{setup ? t.setupTitle : t.signInTitle}</h1>
        <p className="muted">{setup ? t.setupSub : t.signInSub}</p>
        {setup && <Field label={t.yourName} value={f.name} onChange={on('name')} autoComplete="name" required />}
        <Field label={t.username} value={f.username} onChange={on('username')} autoComplete="username" autoCapitalize="none" spellCheck="false" required hint={setup ? t.userHint : null} />
        <Field label={t.password} type="password" value={f.password} onChange={on('password')} autoComplete={setup ? 'new-password' : 'current-password'} required hint={setup ? t.pwHint : null} />
        <p className="err" role="alert">{err}</p>
        <button className="btn primary wide" disabled={busy}>{setup ? t.createOwner : t.signIn}</button>
      </form>
    </main>
  );
}

function Team({ t, me, lang }) {
  const [users, setUsers] = useState([]);
  const [f, setF] = useState({ name: '', username: '', password: '', role: 'worker', plots: [] });
  const [msg, setMsg] = useState('');
  const [confirm, setConfirm] = useState(null);
  useEffect(() => { api('/api/users').then((r) => r.ok && setUsers(r.data)); }, []);
  const result = (r, okMsg) => { if (r.ok) { setUsers(r.data); setMsg(okMsg); return true; } setMsg(t.err[r.data?.error] ?? t.err.network); return false; };
  const add = async (e) => {
    e.preventDefault();
    if (result(await api('/api/users', { method: 'POST', body: f }), t.saved)) setF({ name: '', username: '', password: '', role: 'worker', plots: [] });
  };
  const togglePlot = (id) => setF({ ...f, plots: f.plots.includes(id) ? f.plots.filter((x) => x !== id) : [...f.plots, id] });
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <section className="card team" id="team" aria-labelledby="team-h">
      <h2 id="team-h">{t.team}</h2>
      <ul className="members">
        {users.map((u) => (
          <li key={u.id}>
            <div>
              <b>{u.name}</b> <span className="muted">@{u.username}</span>
              <div className="small muted">{u.role === 'worker' ? `${t.assigned}: ${u.plots.map((id) => CROPS[id][lang]).join(', ') || '–'}` : t.allPlots}</div>
            </div>
            <span className={`role-badge ${u.role}`}>{t.role[u.role]}</span>
            {u.id === me.id ? <span className="muted small">{t.you}</span> : confirm === u.id ? (
              <span className="confirm">
                <button type="button" className="btn danger" onClick={async () => { result(await api(`/api/users/${u.id}`, { method: 'DELETE' }), ''); setConfirm(null); }}>{t.yes}</button>
                <button type="button" className="btn" onClick={() => setConfirm(null)}>{t.cancel}</button>
              </span>
            ) : (
              <button type="button" className="icon-btn" aria-label={`${t.remove} ${u.name}`} onClick={() => setConfirm(u.id)}><Trash2 aria-hidden="true" /></button>
            )}
          </li>
        ))}
      </ul>
      <details className="settings">
        <summary><UserPlus aria-hidden="true" className="i-sm" />{t.addMember}</summary>
        <form onSubmit={add} className="add-member">
          <Field label={t.name} value={f.name} onChange={on('name')} required />
          <Field label={t.username} value={f.username} onChange={on('username')} autoCapitalize="none" spellCheck="false" required hint={t.userHint} />
          <Field label={t.password} type="password" value={f.password} onChange={on('password')} autoComplete="new-password" required hint={t.pwHint} />
          <fieldset>
            <legend>{t.roleLabel}</legend>
            {['manager', 'worker'].map((r) => (
              <label key={r} className="radio"><input type="radio" name="role" value={r} checked={f.role === r} onChange={on('role')} />{t.role[r]} <small className="muted">· {t.roleDesc[r]}</small></label>
            ))}
          </fieldset>
          {f.role === 'worker' && (
            <fieldset>
              <legend>{t.assigned}</legend>
              {Object.keys(CROPS).map((id) => (
                <label key={id} className="radio"><input type="checkbox" checked={f.plots.includes(id)} onChange={() => togglePlot(id)} />{plotName(id, lang)}</label>
              ))}
            </fieldset>
          )}
          <div className="buttons"><button type="submit">{t.addMember}</button><span role="status">{msg}</span></div>
        </form>
      </details>
    </section>
  );
}

export default function App() {
  const [lang, setLangState] = useState(null);
  const [stage, setStage] = useState(null); // 'lang' | 'auth' | 'guide' | 'main'
  const [me, setMe] = useState(null);
  const [needsSetup, setNeedsSetup] = useState(false);

  const afterLang = async () => {
    const r = await api('/api/me').catch(() => null);
    const user = r?.data?.user ?? null;
    setMe(user);
    setNeedsSetup(!!r?.data?.needsSetup);
    setStage(!user ? 'auth' : read(SEEN_KEY) ? 'main' : 'guide');
  };
  useEffect(() => {
    const l = read(LANG_KEY);
    setLangState(LANGS.includes(l) ? l : 'th');
    if (LANGS.includes(l)) afterLang(); else setStage('lang');
  }, []);
  useEffect(() => { if (lang) document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
  const setLang = (l) => { setLangState(l); write(LANG_KEY, l); };
  const signedOut = () => { setMe(null); setNeedsSetup(false); setStage('auth'); };

  if (!stage) return null;
  if (stage === 'lang') return <LangPicker lang={lang} onPick={(l) => { setLang(l); afterLang(); }} />;
  if (stage === 'auth') return <AuthScreen t={STR[lang]} setup={needsSetup} lang={lang} setLang={setLang} onDone={(u) => { setMe(u); setStage(read(SEEN_KEY) ? 'main' : 'guide'); }} />;
  if (stage === 'guide') return <Guide t={STR[lang]} onDone={() => { write(SEEN_KEY, '1'); setStage('main'); window.scrollTo(0, 0); }} />;
  return <Dashboard lang={lang} setLang={setLang} me={me} openGuide={() => setStage('guide')} onSignedOut={signedOut} />;
}

function Dashboard({ lang, setLang, me, openGuide, onSignedOut }) {
  const isOwner = me.role === 'owner', canEdit = me.role !== 'worker';
  const t = STR[lang];
  const [touch, setTouch] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  useEffect(() => setTouch(matchMedia('(pointer: coarse)').matches), []);
  const [plots, setPlots] = useState(null);
  const [error, setError] = useState(false);
  const [th, setThState] = useState(DEFAULT_THRESHOLDS);

  useEffect(() => { api('/api/thresholds').then((r) => r.ok && setThState(r.data)); }, []);
  // Saves on the server; resolves to an error code, or null when saved.
  const setTh = async (next) => {
    const r = await api('/api/thresholds', { method: 'PUT', body: next }).catch(() => null);
    if (r?.ok) setThState(r.data);
    return r?.ok ? null : r?.data?.error ?? 'network';
  };
  const signOut = async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); onSignedOut(); };

  useEffect(() => {
    const load = () =>
      fetch('/api/readings')
        .then((r) => (r.status === 401 ? (onSignedOut(), Promise.reject()) : r.ok ? r.json() : Promise.reject()))
        .then((d) => { setPlots(d); setError(false); })
        .catch(() => setError(true));
    load();
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, []);

  const alerts = plots?.flatMap((p) => alertsFor(p.latest, th, lang).map((a) => ({ ...a, plot: p }))) ?? [];

  const [view, setView] = useState('3d');
  const levels = useMemo(() => Object.fromEntries((plots ?? []).map((p) => [p.id, worstLevel(alertsFor(p.latest, th))])), [plots, th]);
  const tags = useMemo(() => Object.fromEntries((plots ?? []).map((p) => [p.id, { name: CROPS[p.id][lang], line: `${t.level[levels[p.id]]} · ${t.soilShort} ${p.latest.soil}%` }])), [plots, levels, lang, t]);
  const st = (m, v) => status(m, v, th, lang);
  const pick = (id) => document.getElementById(`plot-${id}`)?.scrollIntoView({ block: 'start' });
  const avg = (k) => plots && Math.round((plots.reduce((n, p) => n + p.latest[k], 0) / plots.length) * 10) / 10;
  const soilAvg = avg('soil'), tempAvg = avg('temp'), humAvg = avg('humidity');
  const updated = plots && new Date(plots[0].latest.time);

  return (
    <div className="shell">
      <nav className="side" aria-label={t.mainMenu}>
        <div className="brand"><Sprout aria-hidden="true" /> <span>{t.appName}</span></div>
        <ul>
          {NAV.filter((n) => n.key !== 'team' || isOwner).map((n, i) => (
            <li key={n.href}><a href={n.href} className={i === 0 ? 'active' : undefined}><n.icon aria-hidden="true" /><span>{t.nav[n.key]}</span></a></li>
          ))}
        </ul>
        <div className="side-card">
          <Wheat aria-hidden="true" />
          <p>{t.simNote}</p>
        </div>
      </nav>

      <main id="top">
        <header className="head">
          <div>
            <h1>{t.overview}</h1>
            <p className="sub">
              {updated ? t.updated(updated.toLocaleDateString(LOCALE[lang], { dateStyle: 'long' }), updated.toLocaleTimeString(LOCALE[lang])) : t.loading}
            </p>
          </div>
          <div className="head-actions">
            <button type="button" className="chip" onClick={() => setLang(lang === 'th' ? 'en' : 'th')} aria-label={`${t.language}: ${lang === 'th' ? 'English' : 'ภาษาไทย'}`}>
              <Languages aria-hidden="true" />{lang === 'th' ? 'EN' : 'TH'}
            </button>
            <button type="button" className="chip" onClick={openGuide}><CircleHelp aria-hidden="true" /><span>{t.howTo}</span></button>
            <button type="button" className="chip" onClick={signOut} aria-label={`${t.logout} (${me.name})`}><LogOut aria-hidden="true" /><span>{me.name} · {t.role[me.role]}</span></button>
          </div>
        </header>
        {error && <p className="err" role="alert">{t.loadErr}</p>}

        {plots?.length === 0 && <p className="card empty">{t.noPlots}</p>}
        {plots?.length > 0 && (
          <>
            <div className="kpis">
              <Kpi icon={Sprout} label={t.kpiPlots} value={plots.length} note={t.tracking} />
              <Kpi icon={Droplets} label={t.kpiSoil} value={`${soilAvg}%`} note={st('soil', soilAvg).text} level={st('soil', soilAvg).level} />
              <Kpi icon={Thermometer} label={t.kpiTemp} value={`${tempAvg}°C`} note={st('temp', tempAvg).text} level={st('temp', tempAvg).level} />
              <Kpi icon={Bell} label={t.kpiAlerts} value={alerts.length} note={alerts.length ? t.seeBelow : t.allFine} level={worstLevel(alerts)} />
            </div>

            <div className="grid">
              <section className="card map-card" id="map" aria-labelledby="map-h">
                <div className="card-head">
                  <h2 id="map-h">{t.mapTitle}</h2>
                  <div className="map-tools">
                    {view === '3d' && (
                      <button type="button" className="icon-btn" onClick={() => setResetSignal((n) => n + 1)} aria-label={t.resetView} title={t.resetView}><RotateCcw aria-hidden="true" /></button>
                    )}
                    <div className="seg" role="group" aria-label={t.mapView}>
                      <button type="button" aria-pressed={view === '3d'} onClick={() => setView('3d')}><Box aria-hidden="true" />{t.d3}</button>
                      <button type="button" aria-pressed={view === '2d'} onClick={() => setView('2d')}><Square aria-hidden="true" />{t.d2}</button>
                    </div>
                  </div>
                </div>
                {view === '3d' ? (
                  <>
                    <Farm3D plots={plots} levels={levels} tags={tags} label={t.farm3dLabel} resetSignal={resetSignal} onPick={pick} onFail={() => setView('2d')} />
                    <p className="hint">{touch ? t.hintTouch : t.hintMouse}</p>
                  </>
                ) : (
                  <FarmMap plots={plots} levels={levels} t={t} lang={lang} />
                )}
                <ul className="legend" aria-label={t.legend}>
                  <li><i className="dot ok" />{t.level.ok}</li><li><i className="dot warn" />{t.level.warn}</li><li><i className="dot bad" />{t.level.bad}</li>
                </ul>
              </section>

              <div className="stack">
                <section className="card weather" aria-labelledby="weather-h">
                  <h2 id="weather-h">{t.weatherTitle}</h2>
                  <div className="weather-now">
                    {(() => { const W = tempAvg > 32 ? Sun : humAvg > 85 ? CloudRain : CloudSun; return <W className="weather-icon" aria-hidden="true" />; })()}
                    <div>
                      <div className="big">{tempAvg}°C</div>
                      <div className="muted">{t.airHum} {humAvg}%</div>
                    </div>
                  </div>
                  <p className={`status ${st('temp', tempAvg).level}`}>{st('temp', tempAvg).text}</p>
                </section>

                <section className="card" id="alerts" aria-labelledby="alert-h" aria-live="polite">
                  <h2 id="alert-h">{t.alertsTitle} {alerts.length > 0 && <span className="count">{alerts.length}</span>}</h2>
                  {alerts.length === 0 ? (
                    <p className="ok all-ok"><CircleCheck aria-hidden="true" /> {t.noAlerts}</p>
                  ) : (
                    <ul className="alerts">
                      {alerts.map((a) => (
                        <li key={a.plot.id + a.metric} className={a.level}>
                          <a href={`#plot-${a.plot.id}`}>{plotName(a.plot.id, lang)}</a>
                          <span>{a.text} ({t.metric[a.metric]} {a.value}{UNIT[a.metric]})</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Settings th={th} setTh={setTh} t={t} editable={canEdit} />
                </section>
              </div>
            </div>

            <h2 className="section-h" id="plots">{t.plotsTitle}</h2>
            <div className="plots">
              {plots.map((p) => (
                <section className="card plot" key={p.id} id={`plot-${p.id}`} aria-labelledby={`plot-h-${p.id}`}>
                  <h3 id={`plot-h-${p.id}`}>{plotName(p.id, lang)}</h3>
                  {METRICS.map((m) => {
                    const v = p.latest[m.key];
                    const s = st(m.key, v);
                    return (
                      <div className="metric" key={m.key}>
                        <span className="label"><m.icon aria-hidden="true" className="i-sm" />{t.metric[m.key]}</span>
                        <span className="value">{v}{m.unit}</span>
                        <span className={`status ${s.level}`}>{s.text}</span>
                        <Spark values={p.history.map((h) => h[m.key])} color={m.color} label={(min, max) => t.spark(t.metric[m.key], min, max)} />
                      </div>
                    );
                  })}
                </section>
              ))}
            </div>
          </>
        )}
        {isOwner && <Team t={t} me={me} lang={lang} />}
      </main>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, note, level = 'ok' }) {
  return (
    <div className="card kpi">
      <span className="kpi-icon"><Icon aria-hidden="true" /></span>
      <div>
        <div className="label">{label}</div>
        <div className="kpi-value">{value}</div>
        <div className={`kpi-note ${level}`}>{note}</div>
      </div>
    </div>
  );
}
