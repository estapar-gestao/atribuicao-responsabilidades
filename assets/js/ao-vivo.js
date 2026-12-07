/* =====================================================================
   LEITURA AUTOMÁTICA DA PLANILHA
   Busca o conteúdo atual da planilha "Orientação e Atribuição de Responsabilidades"
   (via Apps Script) e atualiza o portal sozinho, sem precisar editar o dados.js.
   - Se a planilha mudar, o portal mostra a mudança na próxima abertura (ou em até 10 min com a página aberta).
   - Se a leitura falhar (sem internet, planilha fora do ar), o portal continua mostrando
     o último conteúdo recebido ou, na primeira vez, o conteúdo do dados.js.
   ===================================================================== */
(function () {
'use strict';
var API = 'https://script.google.com/macros/s/AKfycbwNHWlfi65INv4-0MvrD4mvFOWuSr4bYP05CNMY_FC1CsjSrNV_ZGXXpDlklQ4kWpjASg/exec?formato=json';
var CHAVE = 'est_ao_vivo_v1';
var LS = null; try { LS = window.localStorage; } catch (e) {}
var versaoAtual = '';

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function urlOk(u) { return /^(https?:\/\/|mailto:)/i.test(String(u || '')); }
function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
function maiusc(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
function semMarcas(t) { return String(t || '').replace(/\*\*/g, '').replace(/^\s*\*\s+/gm, '').replace(/[ \t]+/g, ' ').trim(); }

var MESES = { janeiro: 0, fevereiro: 1, marco: 2, abril: 3, maio: 4, junho: 5, julho: 6, agosto: 7, setembro: 8, outubro: 9, novembro: 10, dezembro: 11 };
var TIPOS = { planilha: 1, sistema: 1, chamado: 1, portal: 1 };

/* "Janela de atendimento Novembro … Do dia 16 ao dia 23 … Aprovação … Até o dia 24" → calendário */
function janelasDe(txt) {
  var out = [], re = /Janela de atendimento\s+([A-Za-zÀ-ú]+)([\s\S]*?)(?=Janela de atendimento|$)/gi, m, hoje = new Date();
  while ((m = re.exec(String(txt || '')))) {
    var mes = MESES[norm(m[1])]; if (mes == null) continue;
    var a = /Do dia\s+(\d{1,2})\s+ao dia\s+(\d{1,2})/i.exec(m[2]), p = /Aprova[cç][aã]o[^:]*:\s*At[eé] o dia\s+(\d{1,2})/i.exec(m[2]);
    if (!a || !p) continue;
    var ano = hoje.getFullYear();
    if (mes === 0 && hoje.getMonth() === 11) ano++; else if (mes === 11 && hoje.getMonth() === 0) ano--;
    out.push({ nome: maiusc(m[1]), y: ano, m: mes, ini: +a[1], fim: +a[2], ap: +p[1] });
  }
  return out;
}
/* texto que vem depois das janelas (ex.: "Caso esteja sem seu acesso…") */
function notaDe(txt) {
  var t = String(txt || ''), i = t.search(/Aprova[cç][aã]o de pedidos:[^\n]*\n?/gi), ult = -1, re = /Aprova[cç][aã]o de pedidos:[^\n]*/gi, m;
  while ((m = re.exec(t))) ult = m.index + m[0].length;
  var resto = semMarcas(ult >= 0 ? t.slice(ult) : '');
  return resto ? esc(resto).replace(/Analista de Presta[cç][aã]o de Contas/g, '<b>$&</b>') : '';
}
/* texto simples → HTML seguro (parágrafos, quebras e e-mails clicáveis) */
function ricoDe(txt) {
  var t = String(txt || '').replace(/\r/g, '').trim(); if (!t) return '';
  return t.split(/\n{2,}/).map(function (par) {
    var h = esc(par.trim()).replace(/([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, '<a href="mailto:$1">$1</a>').replace(/;\s*(?=<br>|$)/g, '').replace(/\n/g, '<br>');
    h = h.replace(/^([^<:]{3,60}:)(<br>|$)/, '<b>$1</b>$2');
    h = h.replace(/(^|<br>)([^<:]{3,60}:)(<br>)/g, '$1<b>$2</b>$3');
    return '<p>' + h + '</p>';
  }).join('');
}

function linkDe(l) {
  if (!l || !urlOk(l.u)) return null;
  var o = { t: String(l.t || l.u), u: String(l.u), k: TIPOS[l.k] ? l.k : (l.k === 'formulario' ? 'planilha' : 'portal') };
  if (l.rede) o.rede = true;
  if (l.g && typeof l.g === 'object') o.g = l.g;
  return o;
}
function ativDe(a) {
  var papeis = (a.papeis || []).map(function (p) {
    var o = String(p.o || '').trim() || (p.pn ? maiusc(String(p.pn).trim()) + '.' : '');
    var r = { r: p.r, p: (p.p || []).slice(), o: o };
    if (p.tag) r.tag = p.tag;
    return r;
  });
  var o = {
    id: a.id, dept: a.dept || 'Geral', titulo: a.titulo, sub: a.sub || '', sis: (a.sis || []).filter(function (x) { return String(x).length <= 40; }), papeis: papeis,
    links: (a.links || []).map(linkDe).filter(Boolean)
  };
  if (a.grupo) o.grupo = a.grupo;
  if (a.todos || !papeis.length) { o.todos = true; o.per = (a.per && a.per.length ? a.per : ['Quando necessário']).slice(); }
  if (a.aviso && /rh|dp|folha/i.test(a.id + ' ' + a.titulo)) o.novo = true;
  var jan = janelasDe(a.detalhe);
  if (jan.length) { o.janelas = jan; var n = notaDe(a.detalhe); if (n) o.nota = n; }
  else if (a.detalhe) o.nota = esc(semMarcas(a.detalhe)).replace(/\n+/g, '<br>');
  if (a.escl) o.escl = ricoDe(a.escl);
  if (a.prazo) o.prazoTxt = a.prazo;
  return o;
}

function ajustaPrazos(ativ) {
  if (typeof PRAZOS === 'undefined') return;
  function por(titulo, valor) { PRAZOS.forEach(function (p) { if (p.titulo === titulo && valor) p.valor = String(valor); }); }
  ativ.forEach(function (a) {
    var t = norm(a.titulo), pz = a.prazoTxt || '';
    var d = /(\d+)\s*dias/.exec(pz);
    if (d) { if (/veloe/.test(t)) por('Veloe', d[1]); else if (/conectcar/.test(t)) por('ConectCar', d[1]); else if (/sem parar/.test(t)) por('Sem Parar', d[1]); }
    var h = pz.match(/\d{1,2}:\d{2}/g);
    if (h && /presta/.test(t) && /caixa/.test(t)) { por('Dias úteis', h[0]); if (h[1]) por('1º dia útil do mês', h[1]); }
  });
}

function valido(d) {
  return d && Array.isArray(d.ativ) && d.ativ.length > 0 && d.ativ.every(function (a) { return a && a.titulo && Array.isArray(a.papeis); });
}
function aplicar(d) {
  var ativ = d.ativ.map(ativDe);
  ATIVIDADES.length = 0; ativ.forEach(function (a) { ATIVIDADES.push(a); });
  if (Array.isArray(d.avisos)) {
    var av = d.avisos.map(function (x) {
      var l = x.links && x.links[0] && urlOk(x.links[0].u) ? { t: 'Abrir chamado', u: x.links[0].u } : null;
      return { texto: '<b>Aviso:</b> ' + esc(String(x.texto || '').replace(/:\s*$/, '.')), link: l };
    }).filter(function (x) { return x.texto; });
    AVISOS.length = 0; av.forEach(function (a) { AVISOS.push(a); });
  }
  if (Array.isArray(d.garagens) && d.garagens.length) {
    var obs = {}; GARAGENS.forEach(function (g) { if (g.obs) obs[norm(g.nome)] = g.obs; });
    var nova = d.garagens.map(function (g) { var n = typeof g === 'string' ? g : g && g.nome; return n ? (obs[norm(n)] ? { nome: n, obs: obs[norm(n)] } : { nome: n }) : null; }).filter(Boolean);
    if (nova.length) { GARAGENS.length = 0; nova.forEach(function (g) { GARAGENS.push(g); }); }
  }
  ajustaPrazos(ativ);
  if (d.geradoEm) { SITE.atualizadoEm = String(d.geradoEm).replace(/\s+às\s+/, ' às '); SITE.versao = ''; }
  versaoAtual = d.versao || '';
  if (window.estRefaz) window.estRefaz();
}

function guardar(d) { if (LS) { try { LS.setItem(CHAVE, JSON.stringify(d)); } catch (e) {} } }
function buscar() {
  if (!window.fetch) return;
  var ctl = window.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null;
  fetch(API, { method: 'GET', credentials: 'omit', cache: 'no-store', signal: ctl ? ctl.signal : undefined })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (d) {
      if (t) clearTimeout(t);
      if (!valido(d)) throw new Error('resposta inválida');
      guardar(d);
      if (d.versao && d.versao === versaoAtual) { if (d.geradoEm) { SITE.atualizadoEm = String(d.geradoEm); if (window.estRefaz) window.estRefaz(true); } return; }
      aplicar(d);
    })
    .catch(function () { if (t) clearTimeout(t); /* mantém o que já está na tela */ });
}

/* 1) mostra na hora o último conteúdo recebido, se houver; 2) busca o atual; 3) repete a cada 10 min e ao voltar para a aba */
if (LS) { try { var c = JSON.parse(LS.getItem(CHAVE) || 'null'); if (valido(c)) aplicar(c); } catch (e) {} }
buscar();
setInterval(buscar, 10 * 60 * 1000);
document.addEventListener('visibilitychange', function () { if (!document.hidden) buscar(); });

window.estAoVivo = { aplicar: aplicar, janelasDe: janelasDe, notaDe: notaDe, ricoDe: ricoDe, ativDe: ativDe };
})();
