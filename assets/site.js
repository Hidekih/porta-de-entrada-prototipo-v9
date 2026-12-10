/* Porta de Entrada da Cultura · protótipo V9 (versão do time de UX)
   Runs each page's own component logic (the same class the design canvas runs) on plain HTML:
   - {{ holes }} in text and attributes, <sc-if> blocks, onClick / onMouseEnter / onMouseLeave / onFocus / onBlur
   - light/dark switch, menu, floating header and campaign carousel all come from the page's own logic
   - links: only the three prototype pages navigate; every other link shows a short message */
(function () {
  'use strict';
  var MSG_LINK = 'Este link ainda não tem destino definido no protótipo.';
  var HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;
  var EVENTS = { onclick: 'click', onmouseenter: 'mouseenter', onmouseleave: 'mouseleave', onfocus: 'focusin', onblur: 'focusout' };

  // ---------------------------------------------------------------- component base
  var queued = false, render = null;
  function schedule() {
    if (queued || !render) return;
    queued = true;
    Promise.resolve().then(function () { queued = false; render(); });
  }
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch) {
    if (typeof patch === 'function') patch = patch(this.state, this.props);
    this.state = Object.assign({}, this.state, patch);
    schedule();
  };
  window.DCLogic = DCLogic;

  function lookup(vals, path) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, vals);
  }
  function fill(tpl, vals) {
    return tpl.replace(HOLE, function (_, p) { var x = lookup(vals, p); return x == null ? '' : String(x); });
  }

  // ---------------------------------------------------------------- mount
  function mount(Component) {
    var tpl = document.getElementById('dc-tpl');
    var host = document.getElementById('dc-root');
    var defs = JSON.parse(host.getAttribute('data-props') || '{}');
    var props = {};
    Object.keys(defs).forEach(function (k) { if (k.charAt(0) !== '$' && 'default' in defs[k]) props[k] = defs[k]['default']; });

    var frag = tpl.content.cloneNode(true);
    var binds = [], ifs = [], vals = {};

    // attributes (handlers become listeners that call the current value)
    Array.prototype.forEach.call(frag.querySelectorAll('*'), function (el) {
      if (el.localName === 'sc-if') return;
      Array.prototype.slice.call(el.attributes).forEach(function (a) {
        if (a.value.indexOf('{{') < 0) return;
        var name = a.name.toLowerCase();
        if (EVENTS[name]) {
          var path = a.value.replace(HOLE, '$1').trim();
          el.removeAttribute(a.name);
          el.addEventListener(EVENTS[name], function (e) { var fn = lookup(vals, path); if (typeof fn === 'function') fn(e); });
          return;
        }
        binds.push({ el: el, attr: a.name, tpl: a.value, last: null });
        el.removeAttribute(a.name);
      });
    });
    // text
    var tw = document.createTreeWalker(frag, NodeFilter.SHOW_TEXT);
    for (var t = tw.nextNode(); t; t = tw.nextNode()) {
      if (t.nodeValue.indexOf('{{') >= 0) binds.push({ node: t, tpl: t.nodeValue, last: null });
    }
    // <sc-if>: the block is put in or taken out between two markers (no wrapper element left in the page)
    var blocks = Array.prototype.slice.call(frag.querySelectorAll('sc-if')).reverse();
    blocks.forEach(function (el) {
      var path = (el.getAttribute('value') || '').replace(HOLE, '$1').trim();
      var start = document.createComment('if ' + path), end = document.createComment('/if');
      var nodes = Array.prototype.slice.call(el.childNodes);
      el.parentNode.insertBefore(start, el);
      el.parentNode.insertBefore(end, el);
      nodes.forEach(function (n) { el.removeChild(n); });
      el.parentNode.removeChild(el);
      ifs.push({ path: path, end: end, nodes: nodes, on: false });
    });
    host.appendChild(frag);

    var inst = new Component(props);
    render = function () {
      vals = inst.renderVals() || {};
      if (vals.theme) document.documentElement.setAttribute('data-theme', vals.theme);
      binds.forEach(function (b) {
        var v = fill(b.tpl, vals);
        if (v === b.last) return;
        b.last = v;
        if (b.node) b.node.nodeValue = v;
        else b.el.setAttribute(b.attr, v);
      });
      // outer blocks first (they were collected deepest-first)
      for (var k = ifs.length - 1; k >= 0; k--) {
        var f = ifs[k], want = !!lookup(vals, f.path);
        if (want === f.on) continue;
        f.on = want;
        if (want) f.nodes.forEach(function (n) { f.end.parentNode.insertBefore(n, f.end); });
        else f.nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
      }
    };
    render();
    if (inst.componentDidMount) inst.componentDidMount();
  }

  // ---------------------------------------------------------------- message
  var toastEl, toastTimer;
  function toast(text) {
    toastEl = toastEl || document.querySelector('.proto-toast');
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3800);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-toast]');
    if (b) { toast(b.getAttribute('data-toast')); return; }
    var a = e.target.closest('a[href^="#"]');
    if (a) {
      var id = a.getAttribute('href').slice(1);
      if (!id || !document.getElementById(id)) {
        e.preventDefault();
        toast(MSG_LINK);
      }
    }
  });

  window.PDE = { mount: mount };
})();
