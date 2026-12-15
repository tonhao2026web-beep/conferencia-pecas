// Lê o PDF de etiquetas Dinabox → [{id, seq}] (usa pdf.js + jsQR). Funciona com qualquer modelo de etiqueta:
// o ID sai do QR de cada etiqueta; o nº da peça ("41.1") sai do texto ao lado do QR.
pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
var Leitor = (function(){
  function idDoQr(s){ var m = String(s).match(/qrcode=([^&\s]+)/i); if (!m) return null; var p = m[1].split('-'); return p.length >= 3 ? p[p.length-2].replace(/^0+(?=\d)/,'') : null; }
  function rgba(img){
    var w=img.width, h=img.height, d=img.data, o=new Uint8ClampedArray(w*h*4), x, y, k, i, j;
    if (img.kind === 1){ var rb=Math.ceil(w/8); for(y=0;y<h;y++) for(x=0;x<w;x++){ var v=(d[y*rb+(x>>3)]>>(7-(x&7)))&1?255:0; k=(y*w+x)*4; o[k]=o[k+1]=o[k+2]=v; o[k+3]=255; } }
    else if (img.kind === 2){ for(i=0,j=0;i<w*h;i++,j+=3){ o[i*4]=d[j]; o[i*4+1]=d[j+1]; o[i*4+2]=d[j+2]; o[i*4+3]=255; } }
    else o.set(d.subarray(0, o.length));
    return o;
  }
  function mult(m, n){ return [m[0]*n[0]+m[2]*n[1], m[1]*n[0]+m[3]*n[1], m[0]*n[2]+m[2]*n[3], m[1]*n[2]+m[3]*n[3], m[0]*n[4]+m[2]*n[5]+m[4], m[1]*n[4]+m[3]*n[5]+m[5]]; }
  function qrsDaPagina(pg){
    return pg.getOperatorList().then(function(ops){
      var O = pdfjsLib.OPS, ctm = [1,0,0,1,0,0], pilha = [], out = [];
      ops.fnArray.forEach(function(f, i){
        var a = ops.argsArray[i];
        if (f === O.save) pilha.push(ctm);
        else if (f === O.restore) ctm = pilha.pop() || ctm;
        else if (f === O.transform) ctm = mult(ctm, a);
        else if (f === O.paintFormXObjectBegin){ pilha.push(ctm); if (a[0]) ctm = mult(ctm, a[0]); }
        else if (f === O.paintFormXObjectEnd) ctm = pilha.pop() || ctm;
        else if (f === O.paintImageXObject){
          var im; try { im = pg.objs.get(a[0]); } catch(e){ try { im = pg.commonObjs.get(a[0]); } catch(e2){} }
          if (!im || !im.data || im.width > 2000) return;
          var r = jsQR(rgba(im), im.width, im.height, {inversionAttempts: 'attemptBoth'});
          var id = r && idDoQr(r.data); if (!id) return;
          var xs = [ctm[4], ctm[0]+ctm[2]+ctm[4]], ys = [ctm[5], ctm[1]+ctm[3]+ctm[5]];
          out.push({id: id, x0: Math.min(xs[0],xs[1]), x1: Math.max(xs[0],xs[1]), y0: Math.min(ys[0],ys[1]), y1: Math.max(ys[0],ys[1])});
        }
      });
      return out;
    });
  }
  // nº da peça ("41.1"): o texto "n.n" mais perto do QR, acima/à direita dele
  function seqPerto(q, itens){
    var w = q.x1-q.x0, h = q.y1-q.y0, cx = q.x1, cy = q.y1, melhor = null, dist = 1e9;
    itens.forEach(function(t){
      var m = t.s.match(/^\s*(\d+\.\d+)\s*$/); if (!m) return;
      if (t.x < q.x0 - w*0.3 || t.x > q.x1 + w*2.5 || t.y < q.y0 - h*0.3 || t.y > q.y1 + h*0.9) return;
      var d = Math.hypot(t.x - cx, t.y - cy); if (d < dist){ dist = d; melhor = m[1]; }
    });
    return melhor || '';
  }
  // etiqueta antiga com "PÇ:" e o ID em texto (sem QR legível)
  function idsDoTexto(itens){
    var out = [];
    itens.forEach(function(t){ if (/^P\s*Ç\s*:/i.test(t.s)){
      itens.forEach(function(u){ if (u.x >= t.x-8 && u.x <= t.x+160 && u.y >= t.y-100 && u.y <= t.y+2 && /^\d{5,8}$/.test(u.s.trim())) out.push(u.s.trim().replace(/^0+(?=\d)/,'')); });
    }});
    return out;
  }
  function ler(arquivo, progresso){
    return arquivo.arrayBuffer().then(function(b){ return pdfjsLib.getDocument({data: new Uint8Array(b)}).promise; }).then(function(pdf){
      var todas = [], vistos = {}, i = 1;
      function prox(){
        if (i > pdf.numPages) return todas;
        var pg;
        return pdf.getPage(i++).then(function(p){ pg = p; return Promise.all([pg.getTextContent(), qrsDaPagina(pg)]); }).then(function(r){
          var itens = r[0].items.filter(function(t){ return t.str && t.str.trim(); }).map(function(t){ return {x: t.transform[4], y: t.transform[5], s: t.str}; });
          r[1].forEach(function(q){ if (!vistos[q.id]){ vistos[q.id] = 1; todas.push({id: q.id, seq: seqPerto(q, itens)}); } });
          if (!r[1].length) idsDoTexto(itens).forEach(function(id){ if (!vistos[id]){ vistos[id] = 1; todas.push({id: id, seq: ''}); } });
          pg.cleanup();
          if (progresso) progresso(i-1, pdf.numPages, todas.length);
          return prox();
        });
      }
      return prox();
    });
  }
  return {ler: ler};
})();
