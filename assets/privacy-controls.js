/* ALEX.TOPCARS: optional statistics and external widgets default to off. */
(() => {
  'use strict';
  const KEY = 'at_analytics_choice_v1';
  const MAX_AGE = 180 * 24 * 60 * 60 * 1000;
  const COUNTER = 114014724;
  const loadChoice = () => {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!o || !['allow','deny'].includes(o.choice) || !Number.isFinite(o.at) || Date.now() - o.at >= MAX_AGE || o.at > Date.now()) { localStorage.removeItem(KEY); return null; }
      return o.choice;
    } catch { return null; }
  };
  let choice = loadChoice(), started = false;
  function saveChoice(value) {
    choice = value;
    try { localStorage.setItem(KEY, JSON.stringify({choice:value,at:Date.now()})); } catch {}
  }
  function cleanMetrikaStorage() {
    // Limit cleanup to this site's accessible Yandex analytics entries.
    try {
      const keys = Object.keys(localStorage).filter(k=>k.startsWith('_ym') || k.startsWith('ym_'));
      keys.forEach(k=>localStorage.removeItem(k));
    } catch {}
    try {
      for (const kv of document.cookie.split(';')) {
        const name = kv.split('=')[0].trim();
        if (name.startsWith('_ym_') || name.startsWith('ym_')) {
          document.cookie = name+'=; Max-Age=0; path=/; SameSite=Lax; Secure';
        }
      }
    } catch {}
  }
  function enableAnalytics() {
    if (started || choice !== 'allow') return;
    // Do not start analytics on URLs with unknown or potentially personal query values.
    const query=new URLSearchParams(location.search);
    for (const [k,v] of query) { if (!/^utm_(source|medium|campaign|content|term)$/.test(k) || !/^[A-Za-z0-9._-]{1,64}$/.test(v) || /[0-9]{7,}/.test(v)) return; }
    started = true;
    if (typeof window.ym !== 'function') {
      window.ym = function(){ (window.ym.a = window.ym.a || []).push(arguments); };
      window.ym.l = Date.now();
    }
    const script = document.createElement('script');
    script.src = 'https://mc.yandex.ru/metrika/tag.js?id='+COUNTER;
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    document.head.appendChild(script);
    // Session replay and automatic external link tracking intentionally disabled.
    window.ym(COUNTER,'init',{webvisor:false,clickmap:true,accurateTrackBounce:true,trackLinks:false});
  }
  function el(tag, className, value) {
    const n=document.createElement(tag); if(className)n.className=className; if(value)n.textContent=value; return n;
  }
  function init() {
    const panel=el('section','at-privacy-panel');panel.id='atPrivacyPanel';panel.hidden=true;panel.setAttribute('aria-label','Настройки аналитики');
    const copy=el('div','at-privacy-copy');const h=el('strong','','Настройки аналитики');const p=el('p','','С вашего разрешения используем Яндекс.Метрику для статистики посещений. Каталог и сервисы работают и без аналитики. ');
    const policy=el('a','','Политика данных');policy.href='/privacy.html';p.append(policy);copy.append(h,p);
    const buttons=el('div','at-privacy-actions'),allow=el('button','at-privacy-allow','Разрешить аналитику'),deny=el('button','at-privacy-deny','Не разрешать');
    allow.type=deny.type='button';buttons.append(deny,allow);panel.append(copy,buttons);document.body.append(panel);
    const settings=el('button','at-privacy-settings','Настройки аналитики');settings.id='atPrivacySettings';settings.type='button';settings.setAttribute('aria-controls',panel.id);
    settings.setAttribute('aria-expanded','false');
    const footer=document.querySelector('footer')||document.body; const holder=el('div','at-privacy-settings-holder');holder.append(settings);footer.append(holder);
    let settingsOpened=false;
    const show=()=>{settingsOpened=true;panel.hidden=false;settings.setAttribute('aria-expanded','true');deny.focus({preventScroll:true});};
    const restoreFocus=()=>{if(settingsOpened){settings.focus({preventScroll:true});settingsOpened=false;}};
    const hide=()=>{panel.hidden=true;settings.setAttribute('aria-expanded','false');};
    settings.addEventListener('click',show);
    allow.addEventListener('click',()=>{saveChoice('allow');hide();enableAnalytics();restoreFocus();});
    deny.addEventListener('click',()=>{const wasStarted=started;saveChoice('deny');cleanMetrikaStorage();hide();if(wasStarted){location.reload();return;}restoreFocus();});
    if(choice==='allow') enableAnalytics();
    else {cleanMetrikaStorage(); if(choice===null) {panel.hidden=false;settings.setAttribute('aria-expanded','true');}}
    if(location.hash==='#atPrivacySettings') show();
    // Load each widget on its own explicit action, independent of analytics.
    document.querySelectorAll('[data-at-widget-url]').forEach(button=>{
      button.addEventListener('click',()=>{
        const frame=button.parentElement.querySelector('iframe[data-at-widget]');
        if(!frame)return;
        const url=button.dataset.atWidgetUrl;
        if(!url || !url.startsWith('https://yandex.ru/'))return;
        frame.loading='eager'; frame.hidden=false;frame.style.removeProperty('display');frame.src=url;
        button.hidden=true;button.style.display='none';
      });
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
