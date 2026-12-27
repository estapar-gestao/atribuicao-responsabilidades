/* =====================================================================
   QUADRO POR CARGO — visão em colunas (tipo planilha)
   Uma linha por tarefa e uma coluna por cargo: Liderança | Analista | Supervisão.
   Lê as mesmas ATIVIDADES do portal (dados.js ou planilha ao vivo) — nada a editar aqui.
   ===================================================================== */
(function () {
'use strict';
if (typeof ATIVIDADES === 'undefined' || !document.getElementById('cargos')) return;
var $ = function (id) { return document.getElementById(id); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

var CARGOS = ['Liderança', 'Analista', 'Supervisão'];
var COR = { 'Liderança': '#70D44B', 'Analista': '#2457B3', 'Supervisão': '#E9A23B' };
var PERS = [
  { k: 'Diária', c: '#70D44B', t: '#151618' }, { k: 'Semanal', c: '#2F9E8F', t: '#fff' },
  { k: 'Mensal', c: '#151618', t: '#fff' }, { k: 'Quando necessário', c: '#E9A23B', t: '#151618' }
];
function corPer(k) { return PERS.filter(function (p) { return p.k === k; })[0] || { c: '#9AA3A8', t: '#fff' }; }
var Q = { d: '', p: '', q: '', det: true };

/* uma linha por tarefa, com o que cada cargo faz */
function linhas() {
  return ATIVIDADES.map(function (a) {
    var cel = {};
    CARGOS.forEach(function (c) { cel[c] = (a.papeis || []).filter(function (p) { return p.r === c; }); });
    return { a: a, cel: cel };
  });
}
function pers(itens) { var s = {}; itens.forEach(function (p) { (p.p || []).forEach(function (x) { s[x] = 1; }); }); return PERS.map(function (p) { return p.k; }).filter(function (k) { return s[k]; }); }
function atende(l) {
  var a = l.a;
  if (Q.d && a.dept !== Q.d) return false;
  if (Q.p) {
    var ps = a.todos ? (a.per || []) : pers([].concat(l.cel['Liderança'], l.cel['Analista'], l.cel['Supervisão']));
    if (ps.indexOf(Q.p) < 0) return false;
  }
  if (Q.q) {
    var t = norm([a.titulo, a.sub, a.dept, (a.sis || []).join(' '), (a.papeis || []).map(function (p) { return p.r + ' ' + (p.tag || '') + ' ' + p.o; }).join(' ')].join(' '));
    if (t.indexOf(norm(Q.q)) < 0) return false;
  }
  return true;
}
function chip(k) { var p = corPer(k); return '<span class="qc-pc" style="--c:' + p.c + ';--t:' + p.t + '">' + esc(k) + '</span>'; }

function celula(c, itens) {
  if (!itens.length) return '<td class="qc-vazio" data-cargo="' + esc(c) + '"><span aria-label="Não se aplica">—</span></td>';
  var h = itens.map(function (p) {
    return '<div class="qc-it">' + '<div class="qc-pr"><span class="qc-ok" style="--c:' + COR[c] + '" aria-hidden="true">✓</span>' + (p.p || []).map(chip).join('') + (p.tag ? '<span class="qc-tg">' + esc(p.tag) + '</span>' : '') + '</div>' +
      (Q.det && p.o ? '<p>' + esc(p.o) + '</p>' : '') + '</div>';
  }).join('');
  return '<td class="qc-has" data-cargo="' + esc(c) + '">' + h + '</td>';
}

function monta() {
  var host = $('qc-tab'); if (!host) return;
  var todas = linhas(), depts = [];
  todas.forEach(function (l) { if (depts.indexOf(l.a.dept) < 0) depts.push(l.a.dept); });
  var sel = $('qc-d'); sel.innerHTML = '<option value="">Todos os departamentos</option>' + depts.map(function (d) { return '<option' + (d === Q.d ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('');
  var lista = todas.filter(atende);
  /* contagem por cargo, no cabeçalho */
  var cont = {}; CARGOS.forEach(function (c) { cont[c] = lista.filter(function (l) { return l.cel[c].length; }).length; });
  var h = '<table class="qc"><thead><tr><th class="qc-t">Tarefa</th>' + CARGOS.map(function (c) {
    return '<th class="qc-c" style="--c:' + COR[c] + '"><span class="qc-dot"></span>' + esc(c) + '<small>' + cont[c] + ' tarefa' + (cont[c] === 1 ? '' : 's') + '</small></th>';
  }).join('') + '</tr></thead><tbody>';
  if (!lista.length) h += '<tr><td colspan="4" class="qc-nada">Nenhuma tarefa encontrada com esses filtros.</td></tr>';
  var dept = null;
  lista.forEach(function (l) {
    var a = l.a;
    if (a.dept !== dept) { dept = a.dept; h += '<tr class="qc-dept"><td colspan="4">' + esc(dept) + '</td></tr>'; }
    h += '<tr><th scope="row" class="qc-t"><b>' + esc(a.titulo) + '</b>' + (a.novo ? ' <span class="qc-novo">Novo</span>' : '') +
      (a.sub && Q.det ? '<span class="qc-sub">' + esc(a.sub) + '</span>' : '') +
      ((a.sis && a.sis.length) ? '<span class="qc-sis">' + a.sis.map(function (s) { return '<i>' + esc(s) + '</i>'; }).join('') + '</span>' : '') + '</th>';
    if (a.todos) h += '<td class="qc-todos" colspan="3"><span class="qc-ok" style="--c:#70D44B" aria-hidden="true">✓</span> <b>Todos os cargos</b> ' + (a.per || []).map(chip).join('') + '</td>';
    else h += CARGOS.map(function (c) { return celula(c, l.cel[c]); }).join('');
    h += '</tr>';
  });
  host.innerHTML = h + '</tbody></table>';
  $('qc-n').textContent = lista.length + ' de ' + todas.length + ' tarefas';
  $('qc-lim').hidden = !(Q.d || Q.p || Q.q);
  $('qc-det').setAttribute('aria-pressed', Q.det ? 'true' : 'false');
  $('qc-det').textContent = Q.det ? 'Ocultar detalhes' : 'Mostrar detalhes';
}

/* texto para colar numa planilha (tabulação) e CSV */
function matriz() {
  var rows = [['Departamento', 'Tarefa', 'Sistema/Planilha'].concat(CARGOS)];
  linhas().filter(atende).forEach(function (l) {
    var a = l.a, base = [a.dept, a.titulo, (a.sis || []).join(' / ')];
    if (a.todos) { var t = 'Todos (' + (a.per || []).join(', ') + ')'; rows.push(base.concat([t, t, t])); return; }
    rows.push(base.concat(CARGOS.map(function (c) { return l.cel[c].map(function (p) { return '[' + (p.p || []).join(', ') + '] ' + (p.o || ''); }).join(' | '); })));
  });
  return rows;
}
function toast(m) { var t = $('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('show'); }, 2400); }
function copiar() {
  var txt = matriz().map(function (r) { return r.map(function (c) { return String(c).replace(/[\t\r\n]+/g, ' '); }).join('\t'); }).join('\n');
  function ok() { toast('Tabela copiada. Cole numa planilha (Ctrl+V).'); }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, fallback); else fallback();
  function fallback() { var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('Não foi possível copiar.'); } document.body.removeChild(ta); }
}
function baixar() {
  var csv = '\ufeff' + matriz().map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""').replace(/[\r\n]+/g, ' ') + '"'; }).join(';'); }).join('\r\n');
  var b = new Blob([csv], { type: 'text/csv;charset=utf-8' }), u = URL.createObjectURL(b), a = document.createElement('a');
  a.href = u; a.download = 'quadro-por-cargo.csv'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
}

function perOpcoes() { $('qc-p').innerHTML = '<option value="">Todas as periodicidades</option>' + PERS.map(function (p) { return '<option' + (p.k === Q.p ? ' selected' : '') + '>' + esc(p.k) + '</option>'; }).join(''); }
perOpcoes();
$('qc-d').onchange = function () { Q.d = this.value; monta(); };
$('qc-p').onchange = function () { Q.p = this.value; monta(); };
$('qc-q').oninput = function () { Q.q = this.value; monta(); };
$('qc-lim').onclick = function () { Q.d = Q.p = Q.q = ''; $('qc-q').value = ''; $('qc-p').value = ''; monta(); };
$('qc-det').onclick = function () { Q.det = !Q.det; monta(); };
$('qc-copiar').onclick = copiar;
$('qc-csv').onclick = baixar;

/* acompanha as atualizações automáticas da planilha */
var antes = window.estRefaz;
window.estRefaz = function () { if (antes) antes.apply(this, arguments); monta(); };
monta();
})();
