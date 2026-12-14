/* AILISI — shared behaviour: bilingual, mobile menu, enquiry form, translation. */
var lang = 'en', currentZh = '', transTimer = null;

/* ---------- language ---------- */
function setLang(l){
  lang = (l === 'zh') ? 'zh' : 'en';
  document.documentElement.lang = (lang === 'zh' ? 'zh-CN' : 'en');
  document.querySelectorAll('[data-en]').forEach(function(el){
    var v = el.getAttribute(lang === 'en' ? 'data-en' : 'data-zh');
    if (v !== null) el.innerHTML = v;
  });
  ['btnEn','mBtnEn'].forEach(function(id){
    var b = document.getElementById(id); if (b) b.classList.toggle('active', lang === 'en');
  });
  ['btnZh','mBtnZh'].forEach(function(id){
    var b = document.getElementById(id); if (b) b.classList.toggle('active', lang === 'zh');
  });
  try { localStorage.setItem('ailisi-lang', lang); } catch(e) {}
  if (typeof window.ailisiAfterLang === 'function') window.ailisiAfterLang(lang);

  var tt = document.getElementById('transText');
  if (tt){
    if (!currentZh && !(document.getElementById('fMsg') || {}).value) {
      tt.textContent = lang === 'zh'
        ? '在上方用英文输入——这里会同步显示中文译文。'
        : 'Start typing in English above — the Chinese translation appears here.';
    } else if (currentZh) {
      tt.textContent = currentZh;
    }
  }
}

/* ---------- mobile menu ---------- */
function toggleMenu(force){
  var m = document.getElementById('mmenu'), b = document.getElementById('burger');
  if (!m) return;
  var open = (typeof force === 'boolean') ? force : !m.classList.contains('open');
  m.classList.toggle('open', open);
  if (b) b.classList.toggle('open', open);
  document.body.style.overflow = open ? 'hidden' : '';
}
document.addEventListener('keydown', function(e){
  if (e.key === 'Escape') toggleMenu(false);
});

/* ---------- enquiry translation ---------- */
function queueTranslate(){
  var el = document.getElementById('fMsg'), tt = document.getElementById('transText');
  if (!el || !tt) return;
  var text = el.value.trim();
  clearTimeout(transTimer);
  if (!text){ currentZh = ''; setLang(lang); return; }
  tt.textContent = lang === 'zh' ? '正在翻译…' : 'Translating…';
  transTimer = setTimeout(function(){ doTranslate(text); }, 650);
}
async function doTranslate(text){
  var tt = document.getElementById('transText');
  if (!tt) return;
  try {
    var r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=en|zh-CN');
    var j = await r.json();
    currentZh = (j.responseData && j.responseData.translatedText) || '';
    tt.textContent = currentZh || (lang === 'zh' ? '翻译未成功，英文原文仍会发送。' : 'Translation unavailable — the English original will still be sent.');
  } catch(e) {
    tt.textContent = lang === 'zh' ? '翻译服务暂不可用——英文原文仍会原样发送。' : 'Translation service unavailable — the English original will still be sent.';
  }
}

/* ---------- toast ---------- */
function toast(m){
  var t = document.getElementById('toast');
  if (!t) return;
  t.textContent = m;
  t.classList.add('show');
  setTimeout(function(){ t.classList.remove('show'); }, 3600);
}

/* ---------- quick quote -> enquiry ---------- */
function fillQuote(){
  var w = document.getElementById('qW'), h = document.getElementById('qH'),
      q = document.getElementById('qQ'), p = document.getElementById('qP');
  if (!w || !h || !q || !p) return;
  if (!w.value || !h.value || !q.value){
    toast(lang === 'zh' ? '请填写宽度、高度和数量' : 'Please fill in width, drop and quantity');
    return;
  }
  var msg = document.getElementById('fMsg');
  if (!msg){ window.location.href = 'contact.html#inquiry'; return; }
  msg.value = 'We need ' + p.value + ', ' + w.value + ' m wide x ' + h.value + ' m drop, quantity ' + q.value + ' sets. Please send price, panel split and lead time.';
  queueTranslate();
  var target = document.getElementById('inquiry');
  if (target) target.scrollIntoView({ behavior:'smooth' });
}

/* ---------- enquiry submit (backend -> fallback mailto) ---------- */
async function submitInquiry(e){
  if (e) e.preventDefault();
  var btn = e && e.target ? e.target.querySelector('button[type=submit]') : null;
  var n  = (document.getElementById('fName')  || {}).value || '';
  var em = (document.getElementById('fEmail') || {}).value || '';
  var m  = (document.getElementById('fMsg')   || {}).value || '';
  n = n.trim(); em = em.trim(); m = m.trim();
  if (!n || !em || !m){
    toast(lang === 'zh' ? '请填写必填项' : 'Please complete the required fields');
    return false;
  }
  var co = ((document.getElementById('fCompany') || {}).value || '').trim();
  var ct = ((document.getElementById('fCountry') || {}).value || '').trim();
  var fw = ((document.getElementById('fWidth') || {}).value || '').trim();
  var fd = ((document.getElementById('fDrop')  || {}).value || '').trim();
  var fq = ((document.getElementById('fQty')   || {}).value || '').trim();
  var fp = ((document.getElementById('fPort')  || {}).value || '').trim();
  var spec = ['Opening width: ' + (fw || '-') + ' m', 'Drop / height: ' + (fd || '-') + ' m',
              'Quantity: ' + (fq || '-') + ' sets', 'Destination port: ' + (fp || '-')].join('\n');
  var mailBody = 'Name: ' + n + '\nEmail: ' + em + '\nCompany: ' + co + '\nCountry: ' + ct +
    '\n\n--- Quote details ---\n' + spec +
    '\n\n--- English original ---\n' + m +
    '\n\n--- Chinese translation (auto) ---\n' + (currentZh || '(not available)');

  if (btn) { btn.disabled = true; btn.style.opacity = '.65'; }
  try {
    var r = await fetch('/api/enquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name:n, email:em, company:co, country:ct, message:'[Quote details]\n'+spec+'\n\n'+m, zh:currentZh || '' })
    });
    var j = await r.json();
    if (!r.ok || !j.ok) throw new Error(j.msg || 'submit_failed');
    // 成功：显示确认区，清空表单
    toast(lang === 'zh' ? '询盘已发送，我们会在一个工作日内回复' : 'Enquiry sent — we will reply within one working day');
    var form = e && e.target; if (form && form.reset) form.reset();
    currentZh = ''; if (typeof setLang === 'function') setLang(lang);
    var ok = document.getElementById('enquiryOk'); if (ok) ok.hidden = false;
  } catch (err) {
    // 后端不可用：兜底 mailto，保证询盘不丢
    toast(lang === 'zh' ? '正在打开邮件客户端作为备用方式' : 'Opening your email client as fallback');
    window.location.href = 'mailto:ailisi-2007@163.com?subject=' +
      encodeURIComponent('[AILISI Enquiry] ' + n) + '&body=' + encodeURIComponent(mailBody);
  } finally {
    if (btn) { btn.disabled = false; btn.style.opacity = ''; }
  }
  return false;
}

/* ---------- scenes switcher ---------- */
function initScenes(){
  var list = document.querySelector('.scene-list');
  if (!list) return;
  var tabs = [].slice.call(list.querySelectorAll('.scene-tab'));
  var shots = [].slice.call(document.querySelectorAll('.scene-shot'));
  var now = document.getElementById('scNow');
  tabs.forEach(function(tab){
    tab.addEventListener('click', function(){
      var i = parseInt(tab.getAttribute('data-scene'), 10) || 0;
      tabs.forEach(function(t){
        var on = (t === tab);
        t.classList.toggle('on', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      shots.forEach(function(f){
        f.classList.toggle('on', parseInt(f.getAttribute('data-scene'), 10) === i);
      });
      if (now) now.textContent = ('0' + (i + 1)).slice(-2);
    });
  });
}

/* ---------- boot ---------- */
(function(){
  initScenes();
  var saved = null;
  try { saved = localStorage.getItem('ailisi-lang'); } catch(e) {}
  if (saved === 'zh') setLang('zh');

  var els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach(function(el){ el.classList.add('in'); });
    return;
  }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if (en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { rootMargin:'0px 0px -8% 0px', threshold:0.06 });
  els.forEach(function(el){ io.observe(el); });
})();
