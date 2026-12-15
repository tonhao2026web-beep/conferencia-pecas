// Formato do QR do projeto (só letras maiúsculas e números: o bipador digita igual em qualquer teclado)
// CONF + parte(1) + total(1) + chave(6) + tamanho do cliente(2) + CLIENTE + peças em números:
//   cada peça = tamanho do ID(1) + ID + tamanho do nº(1) + nº + tamanho da sequência(1) + sequência   (nº.seq = "41.1"; sem nº → "0")
var Codec = (function(){
  var POR_QR = 2000;   // dígitos de peças por QR (QR médio, fácil de bipar)
  function L(s){ s = String(s); return s.length + s; }
  function limpaCliente(c){
    return String(c).normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9 ]+/g,' ').replace(/\s+/g,' ').trim().slice(0, 40);
  }
  function chave(pecas){ var h = 7; pecas.forEach(function(p){ for (var i=0;i<p.id.length;i++) h = (h*31 + p.id.charCodeAt(i)) % 1000003; }); return ('000000' + (h % 1000000)).slice(-6); }
  function peca(p){
    var m = String(p.seq || '').match(/^(\d+)\.(\d+)$/);
    return L(p.id) + (m ? L(m[1]) + L(m[2]) : '0');
  }
  // → lista de textos, um por QR
  function gerar(pecas, cliente){
    var cli = limpaCliente(cliente), k = chave(pecas), blocos = [], cur = '';
    var ps = pecas.map(peca), tudo = ps.join('').length, alvo = Math.ceil(tudo / Math.ceil(tudo / POR_QR));   // QRs do mesmo tamanho
    ps.forEach(function(s){ if (cur && cur.length + s.length > alvo + 12){ blocos.push(cur); cur = ''; } cur += s; });
    if (cur) blocos.push(cur);
    if (blocos.length > 9) throw new Error('Projeto grande demais (' + pecas.length + ' peças): mais de 9 QRs');
    return blocos.map(function(b, i){ return 'CONF' + (i+1) + blocos.length + k + ('0' + cli.length).slice(-2) + cli + b; });
  }
  // texto lido → {parte, total, chave, cliente, pecas:[{id,seq}]} ou null
  function ler(txt){
    var m = String(txt).match(/CONF(\d)(\d)(\d{6})(\d\d)/i); if (!m) return null;
    var i = m.index + m[0].length, n = +m[4], cli = txt.substr(i, n).toUpperCase(); i += n;
    var d = txt.slice(i).replace(/\D/g, ''), j = 0, out = [];
    function pega(){ var t = +d[j++]; var s = d.substr(j, t); j += t; return s; }
    while (j < d.length){
      var id = pega(); if (!id) return null;
      var maj = pega(), seq = maj ? maj + '.' + pega() : '';
      out.push({id: id.replace(/^0+(?=\d)/,''), seq: seq});
    }
    return {parte: +m[1], total: +m[2], chave: m[3], cliente: cli, pecas: out};
  }
  return {gerar: gerar, ler: ler, limpaCliente: limpaCliente};
})();
