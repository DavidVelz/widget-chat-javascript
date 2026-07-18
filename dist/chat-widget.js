/*!
 * ChatWidget SDK v1.0.0
 * Widget de chat instalable en cualquier página web.
 * Conecta con un backend NestJS vía Socket.IO.
 *
 * USO: añade estas dos líneas antes de </body>:
 *
 *   <script>
 *     window.ChatWidgetConfig = {
 *       serverUrl:   'https://tu-servidor.com',
 *       companyName: 'Mi Empresa',
 *       greeting:    '¡Hola! ¿En qué te ayudamos?',
 *       color:       '#075E54',    // opcional
 *       position:    'right',      // 'right' | 'left'
 *       avatarEmoji: '🤖',         // opcional
 *     };
 *   </script>
 *   <script src="https://tu-cdn.com/chat-widget.js" async></script>
 */
(function (global) {
  'use strict';

  /* ── Evita doble inicialización ── */
  if (global.__ChatWidget) return;
  global.__ChatWidget = true;

  /* ── Configuración con defaults ── */
  var cfg = Object.assign({
    serverUrl:    'http://localhost:3000',
    companyName:  'Soporte',
    tagline:      'Normalmente respondemos en minutos',
    greeting:     '¡Hola! 👋 ¿En qué te podemos ayudar?',
    color:        '#075E54',
    colorLight:   '#25D366',
    position:     'right',
    avatarEmoji:  '💬',
    zIndex:       999999,
    storageKey:   'cw_session_id',
  }, global.ChatWidgetConfig || {});

  /* ── Sesión persistente por navegador ── */
  function getSessionId() {
    var key = cfg.storageKey;
    var id  = '';
    try { id = localStorage.getItem(key) || ''; } catch(e) {}
    if (!id) {
      id = 'cw_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      try { localStorage.setItem(key, id); } catch(e) {}
    }
    return id;
  }
  var SESSION_ID = getSessionId();

  /* ── Helpers ── */
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function(k) {
      if (k === 'style' && typeof attrs[k] === 'object') {
        Object.assign(e.style, attrs[k]);
      } else if (k.startsWith('on')) {
        e.addEventListener(k.slice(2), attrs[k]);
      } else {
        e.setAttribute(k, attrs[k]);
      }
    });
    (children || []).forEach(function(c) {
      if (typeof c === 'string') e.insertAdjacentHTML('beforeend', c);
      else if (c) e.appendChild(c);
    });
    return e;
  }

  function esc(s) {
    return String(s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/\*(.*?)\*/g,'<strong>$1</strong>')
      .replace(/_(.*?)_/g,'<em>$1</em>');
  }

  function timeNow() {
    return new Date().toLocaleTimeString('es-CO', { hour:'2-digit', minute:'2-digit' });
  }

  function dateLabel() {
    return new Date().toLocaleDateString('es-CO', {
      weekday:'long', day:'numeric', month:'long'
    });
  }

  var POS = cfg.position === 'left' ? 'left' : 'right';

  /* ════════════════════════════════════════
     ESTILOS
  ════════════════════════════════════════ */
  var CSS = [
    '#cw-root{all:initial;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}',
    '#cw-root *{box-sizing:border-box;margin:0;padding:0}',

    /* Botón flotante */
    '#cw-btn{position:fixed;bottom:24px;'+POS+':24px;z-index:'+cfg.zIndex+';',
    'width:60px;height:60px;border-radius:50%;background:'+cfg.colorLight+';',
    'border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;',
    'box-shadow:0 4px 20px rgba(37,211,102,.4);transition:transform .2s,box-shadow .2s;',
    'font-size:26px;}',
    '#cw-btn:hover{transform:scale(1.08)}',

    '#cw-badge{position:absolute;top:-3px;'+POS+':auto;right:auto;'+POS+'-4px:-3px;',
    'background:#f44336;color:#fff;border-radius:50%;',
    'width:20px;height:20px;font-size:11px;font-weight:700;',
    'display:flex;align-items:center;justify-content:center;',
    'border:2px solid #fff;pointer-events:none}',

    /* Caja del chat */
    '#cw-box{position:fixed;bottom:96px;'+POS+':24px;z-index:'+(cfg.zIndex-1)+';',
    'width:360px;border-radius:16px;overflow:hidden;',
    'border:1px solid rgba(0,0,0,.15);',
    'box-shadow:0 8px 32px rgba(0,0,0,.18);',
    'display:flex;flex-direction:column;',
    'transform-origin:bottom '+POS+';',
    'transition:transform .28s cubic-bezier(.34,1.56,.64,1),opacity .2s}',
    '#cw-box.cw-hidden{transform:scale(.82);opacity:0;pointer-events:none}',

    /* Header */
    '#cw-header{background:'+cfg.color+';padding:12px 14px;',
    'display:flex;align-items:center;gap:10px;flex-shrink:0}',
    '#cw-avatar{width:42px;height:42px;border-radius:50%;',
    'background:rgba(255,255,255,.18);display:flex;align-items:center;',
    'justify-content:center;font-size:22px;flex-shrink:0}',
    '#cw-info{flex:1;min-width:0}',
    '#cw-name{font-size:15px;font-weight:600;color:#fff;',
    'white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#cw-status{font-size:12px;color:rgba(255,255,255,.78);display:flex;align-items:center;gap:5px;margin-top:2px}',
    '#cw-dot{width:7px;height:7px;border-radius:50%;background:#4ade80;flex-shrink:0}',
    '#cw-close{background:none;border:none;color:rgba(255,255,255,.8);',
    'font-size:22px;cursor:pointer;line-height:1;padding:4px;transition:color .15s}',
    '#cw-close:hover{color:#fff}',

    /* Cifrado */
    '#cw-enc{background:#fff3cd;padding:7px 12px;font-size:11.5px;color:#856404;',
    'text-align:center;flex-shrink:0}',

    /* Área de mensajes */
    '#cw-msgs{height:300px;overflow-y:auto;padding:12px 10px;',
    'display:flex;flex-direction:column;gap:3px;',
    'background:#E5DDD5;flex-shrink:0}',
    '#cw-msgs::-webkit-scrollbar{width:4px}',
    '#cw-msgs::-webkit-scrollbar-thumb{background:rgba(0,0,0,.2);border-radius:4px}',

    /* Chip de fecha */
    '.cw-date{align-self:center;background:rgba(255,255,255,.85);color:#54656f;',
    'font-size:11px;padding:4px 10px;border-radius:8px;margin:4px 0 6px;',
    'box-shadow:0 1px 2px rgba(0,0,0,.08)}',

    /* Burbujas */
    '.cw-wrap{display:flex;flex-direction:column}',
    '.cw-wrap.cw-in{align-items:flex-start;padding-left:4px}',
    '.cw-wrap.cw-out{align-items:flex-end;padding-right:4px}',
    '.cw-bub{position:relative;max-width:82%;padding:7px 10px 22px;',
    'border-radius:8px;font-size:14px;line-height:1.5;word-break:break-word;',
    'animation:cwFade .18s ease}',
    '.cw-bub.cw-in{background:#fff;border-top-left-radius:0;',
    'box-shadow:0 1px 2px rgba(0,0,0,.1)}',
    '.cw-bub.cw-out{background:#DCF8C6;border-top-right-radius:0;',
    'box-shadow:0 1px 2px rgba(0,0,0,.1)}',
    /* Colas */
    '.cw-bub.cw-in::before{content:"";position:absolute;top:0;left:-8px;width:0;height:0;',
    'border-top:8px solid #fff;border-left:8px solid transparent}',
    '.cw-bub.cw-out::before{content:"";position:absolute;top:0;right:-8px;width:0;height:0;',
    'border-top:8px solid #DCF8C6;border-right:8px solid transparent}',
    '.cw-text{color:#111}',
    '.cw-meta{position:absolute;bottom:4px;right:8px;display:flex;align-items:center;gap:3px}',
    '.cw-time{font-size:10.5px;color:#8696a0;line-height:1}',
    '.cw-ticks{font-size:13px;color:#53bdeb;line-height:1}',

    /* Typing */
    '.cw-typing{align-self:flex-start;display:flex;gap:5px;align-items:center;',
    'padding:10px 14px;background:#fff;border-radius:8px 8px 8px 0;',
    'box-shadow:0 1px 2px rgba(0,0,0,.1);margin-left:4px;animation:cwFade .2s ease}',
    '.cw-d{width:8px;height:8px;border-radius:50%;background:#90a4ae;',
    'animation:cwBounce 1s infinite}',
    '.cw-d:nth-child(2){animation-delay:.16s}',
    '.cw-d:nth-child(3){animation-delay:.32s}',

    /* Footer */
    '#cw-footer{background:#f0f2f5;padding:8px 10px;',
    'display:flex;align-items:flex-end;gap:8px;flex-shrink:0}',
    '.cw-icon{width:40px;height:40px;display:flex;align-items:center;justify-content:center;',
    'color:#8696a0;cursor:pointer;border-radius:50%;flex-shrink:0;font-size:22px;transition:background .15s}',
    '.cw-icon:hover{background:rgba(0,0,0,.06)}',
    '#cw-wrap-input{flex:1;background:#fff;border-radius:22px;',
    'display:flex;align-items:flex-end;padding:4px 12px}',
    '#cw-input{flex:1;border:none;outline:none;font-size:15px;',
    'font-family:inherit;resize:none;max-height:100px;',
    'background:transparent;color:#111;padding:6px 0;line-height:1.5}',
    '#cw-input::placeholder{color:#9ca3af}',
    '#cw-send{width:40px;height:40px;border-radius:50%;background:'+cfg.color+';',
    'border:none;cursor:pointer;color:#fff;font-size:20px;',
    'display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:.15s}',
    '#cw-send:hover{filter:brightness(1.1)}',
    '#cw-send:disabled{background:#ccc;cursor:not-allowed}',

    /* Branding */
    '#cw-brand{background:#fff;padding:5px 0 7px;',
    'font-size:10.5px;color:#8696a0;text-align:center;flex-shrink:0}',
    '#cw-brand a{color:'+cfg.color+';text-decoration:none}',

    /* Animaciones */
    '@keyframes cwFade{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}',
    '@keyframes cwBounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-5px)}}',

    /* Responsive */
    '@media(max-width:420px){',
    '#cw-box{width:calc(100vw - 28px);'+POS+':14px}',
    '#cw-btn{'+POS+':14px;bottom:14px}',
    '}',
  ].join('');

  /* ════════════════════════════════════════
     DOM
  ════════════════════════════════════════ */
  function buildDOM() {
    var root = el('div', { id:'cw-root' });
    var shadow = root.attachShadow ? root.attachShadow({ mode:'open' }) : root;

    var style = el('style');
    style.textContent = CSS;
    shadow.appendChild(style);

    /* Botón flotante */
    var btnWrap = el('div', { style:{ position:'relative', display:'inline-block' } }, [
      el('button', { id:'cw-btn', 'aria-label':'Abrir chat', onclick: toggle },
        [ cfg.avatarEmoji ]),
      el('div', { id:'cw-badge' }, ['1']),
    ]);

    /* Caja de chat */
    var box = el('div', { id:'cw-box', 'class':'cw-hidden',
      role:'dialog', 'aria-label':'Chat de soporte' }, [

      /* Header */
      el('div', { id:'cw-header' }, [
        el('button', { id:'cw-close', 'aria-label':'Cerrar chat', onclick:toggle }, ['‹']),
        el('div', { id:'cw-avatar' }, [ cfg.avatarEmoji ]),
        el('div', { id:'cw-info' }, [
          el('div', { id:'cw-name' }, [ cfg.companyName ]),
          el('div', { id:'cw-status' }, [
            el('div', { id:'cw-dot' }),
            el('span', { id:'cw-status-txt' }, [ 'Conectando…' ]),
          ]),
        ]),
        /* Íconos de cabecera */
        el('div', { style:{display:'flex',gap:'12px',marginLeft:'auto'} }, [
          el('span', { style:{color:'rgba(255,255,255,.7)',cursor:'pointer',fontSize:'20px'} }, ['⋮']),
        ]),
      ]),

      /* Aviso cifrado */
      el('div', { id:'cw-enc' }, [ '🔒 Los mensajes están cifrados de extremo a extremo' ]),

      /* Mensajes */
      el('div', { id:'cw-msgs', 'aria-live':'polite' }, [
        '<div class="cw-date">'+dateLabel()+'</div>',
      ]),

      /* Footer */
      el('div', { id:'cw-footer' }, [
        el('div', { 'class':'cw-icon', title:'Emoji' }, ['😊']),
        el('div', { id:'cw-wrap-input' }, [
          el('textarea', { id:'cw-input', placeholder:'Mensaje', rows:'1',
            'aria-label':'Escribe un mensaje' }),
        ]),
        el('button', { id:'cw-send', 'aria-label':'Enviar' }, ['➤']),
      ]),

      /* Branding */
      el('div', { id:'cw-brand' }, [
        'Powered by <a href="#" target="_blank">ChatWidget SDK</a>'
      ]),
    ]);

    shadow.appendChild(btnWrap);
    shadow.appendChild(box);
    document.body.appendChild(root);

    return shadow;
  }

  /* ════════════════════════════════════════
     LÓGICA
  ════════════════════════════════════════ */
  var dom = buildDOM();
  var box        = dom.getElementById('cw-box');
  var badge      = dom.getElementById('cw-badge');
  var msgsEl     = dom.getElementById('cw-msgs');
  var inputEl    = dom.getElementById('cw-input');
  var sendEl     = dom.getElementById('cw-send');
  var statusTxt  = dom.getElementById('cw-status-txt');
  var dot        = dom.getElementById('cw-dot');

  var isOpen     = false;
  var isBusy     = false;
  var streamNode = null;
  var socket     = null;

  /* Mensaje de bienvenida */
  addBubble(cfg.greeting, 'in');

  /* Toggle */
  function toggle() {
    isOpen = !isOpen;
    box.classList.toggle('cw-hidden', !isOpen);
    badge.style.display = 'none';
    if (isOpen) { inputEl.focus(); scrollBottom(); }
  }

  /* Input auto-resize */
  inputEl.addEventListener('input', function() {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 100) + 'px';
  });

  /* Enviar */
  function send() {
    var txt = inputEl.value.trim();
    if (!txt || isBusy || !socket || !socket.connected) return;
    inputEl.value = '';
    inputEl.style.height = 'auto';
    sendEl.disabled = true;
    isBusy = true;
    addBubble(txt, 'out');
    addTyping();
    socket.emit('message', {
      text:      txt,
      sessionId: SESSION_ID,
      timestamp: new Date().toISOString(),
      channel:   'widget',
      meta: {
        url:       location.href,
        referrer:  document.referrer,
        userAgent: navigator.userAgent.slice(0, 100),
      },
    });
  }

  sendEl.addEventListener('click', send);
  inputEl.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  });

  /* Burbujas */
  function addBubble(text, role) {
    var wrap = document.createElement('div');
    wrap.className = 'cw-wrap cw-' + role;
    var bub = document.createElement('div');
    bub.className = 'cw-bub cw-' + role;
    bub.innerHTML =
      '<div class="cw-text">' + esc(text) + '</div>' +
      '<div class="cw-meta">' +
        '<span class="cw-time">' + timeNow() + '</span>' +
        (role === 'out' ? '<span class="cw-ticks">✓✓</span>' : '') +
      '</div>';
    wrap.appendChild(bub);
    msgsEl.appendChild(wrap);
    scrollBottom();
    return bub;
  }

  function addTyping() {
    var d = document.createElement('div');
    d.className = 'cw-typing';
    d.id = 'cw-typing';
    d.innerHTML = '<div class="cw-d"></div><div class="cw-d"></div><div class="cw-d"></div>';
    msgsEl.appendChild(d);
    scrollBottom();
  }

  function removeTyping() {
    var t = dom.getElementById('cw-typing');
    if (t) t.remove();
  }

  function scrollBottom() {
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function finishReply() {
    isBusy = false;
    streamNode = null;
    sendEl.disabled = false;
    if (isOpen) inputEl.focus();
    if (!isOpen) badge.style.display = 'flex';
  }

  function setStatus(state) {
    var labels = { online:'en línea', offline:'sin conexión', reconnecting:'reconectando…' };
    var colors = { online:'#4ade80', offline:'#f87171', reconnecting:'#fbbf24' };
    statusTxt.textContent = labels[state] || state;
    dot.style.background  = colors[state] || '#4ade80';
  }

  /* ════════════════════════════════════════
     SOCKET.IO (carga dinámica)
  ════════════════════════════════════════ */
  function initSocket(io) {
    socket = io(cfg.serverUrl + '/chat', {
      transports: ['websocket'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socket.on('connect',      function() { setStatus('online'); });
    socket.on('disconnect',   function() { setStatus('offline'); });
    socket.on('reconnecting', function() { setStatus('reconnecting'); });

    /* Streaming token a token */
    socket.on('token', function(word) {
      removeTyping();
      if (!streamNode) {
        var wrap = document.createElement('div');
        wrap.className = 'cw-wrap cw-in';
        var bub = document.createElement('div');
        bub.className = 'cw-bub cw-in';
        bub.innerHTML = '<div class="cw-text" id="cw-stream"></div>' +
          '<div class="cw-meta"><span class="cw-time">' + timeNow() + '</span></div>';
        wrap.appendChild(bub);
        msgsEl.appendChild(wrap);
        streamNode = dom.getElementById('cw-stream');
      }
      streamNode.innerHTML += esc(word);
      scrollBottom();
    });

    /* Respuesta directa */
    socket.on('reply', function(data) {
      removeTyping();
      addBubble(data.text, 'in');
      finishReply();
    });

    /* Fin del stream */
    socket.on('done', function() {
      removeTyping();
      finishReply();
    });

    /* Error */
    socket.on('chat_error', function() {
      removeTyping();
      addBubble('Ocurrió un error. Por favor intenta de nuevo.', 'in');
      finishReply();
    });
  }

  function loadSocketIO(callback) {
    if (global.io) { callback(global.io); return; }
    var s = document.createElement('script');
    s.src = 'https://cdn.socket.io/4.7.2/socket.io.min.js';
    s.onload = function() { callback(global.io); };
    s.onerror = function() { console.error('[ChatWidget] No se pudo cargar Socket.IO'); };
    document.head.appendChild(s);
  }

  loadSocketIO(initSocket);

  /* ── API pública ── */
  global.ChatWidget = {
    open:  function() { if (!isOpen) toggle(); },
    close: function() { if (isOpen)  toggle(); },
    send:  function(msg) {
      if (!isOpen) toggle();
      inputEl.value = msg;
      send();
    },
    setConfig: function(newCfg) { Object.assign(cfg, newCfg); },
  };

}(window));
