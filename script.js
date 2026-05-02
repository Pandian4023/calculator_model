/* ── State ── */
var cur=       '0';
var prev=      '';
var op=        null;
var replacing= false;
var equaled=   false;
var lastOp=    null;
var lastVal=   null;
var mem=       0;
var hist=      [];
 
/* ── DOM ── */
var eResult= document.getElementById('result');
var eExpr=   document.getElementById('expr');
var eAC=     document.getElementById('btn-ac');
var eMB=     document.getElementById('mb');
var eHL=     document.getElementById('hl');
var eHE=     document.getElementById('he');
 
/* ── Wire up ── */
document.querySelector('.keypad').addEventListener('click', function(e){
  var b= e.target.closest('.key'); if(!b) return;
  if(b.dataset.num!==undefined){ doNum(b.dataset.num); return; }
  if(b.dataset.op !==undefined){ doOp(b.dataset.op);  return; }
  if(b.dataset.fn === 'dot')   { doDot();   return; }
  if(b.dataset.fn === 'sign')  { doSign();  return; }
  if(b.dataset.fn === 'pct')   { doPct();   return; }
  if(b.id === 'btn-ac')        { doAC();    return; }
  if(b.id === 'btn-eq')        { doEq();    return; }
});
document.querySelector('.mem-row').addEventListener('click', function(e){
  var b= e.target.closest('.mk'); if(!b) return; doMem(b.dataset.mem);
});
document.getElementById('hclr').addEventListener('click', function(){ hist=[]; renderHist(); });
document.addEventListener('keydown', function(e){
  var k=e.key;
  if(k>='0'&&k<='9')           doNum(k);
  else if(k==='.')              doDot();
  else if(k==='+')              doOp('+');
  else if(k==='-')              doOp('-');
  else if(k==='*')              doOp('*');
  else if(k==='/'){ e.preventDefault(); doOp('/'); }
  else if(k==='Enter'||k==='=') doEq();
  else if(k==='Escape')         doAC();
  else if(k==='Backspace')      doBack();
  else if(k==='%')              doPct();
});
 
draw();
 
/* =====================================================
   DIGIT
===================================================== */
function doNum(d){
  if(equaled){
    cur=d; equaled=false; replacing=false;
  } else if(replacing){
    cur=d; replacing=false;
  } else {
    var bare=cur.replace('-','').replace('.','');
    if(bare.length>=12) return;
    cur=(cur==='0')?d:cur+d;
  }
  draw();
}
 
/* =====================================================
   DOT
===================================================== */
function doDot(){
  if(equaled||replacing){ cur='0.'; equaled=false; replacing=false; draw(); return; }
  if(cur.indexOf('.')!==-1) return;
  cur+='.'; draw();
}
 
/* =====================================================
   SIGN
===================================================== */
function doSign(){
  if(cur==='0') return;
  cur=cur.charAt(0)==='-'?cur.slice(1):'-'+cur;
  draw();
}
 
/* =====================================================
   PERCENT
===================================================== */
function doPct(){
  var n=parseFloat(cur); if(isNaN(n)) return;
  cur=(op&&prev!=='')?fmt(parseFloat(prev)*n/100):fmt(n/100);
  equaled=false; replacing=false; draw();
}
 
/* =====================================================
   OPERATOR
===================================================== */
function doOp(newOp){
  /* A: pending op, no new number → just swap */
  if(op && replacing){
    op=newOp; litOp(newOp);
    eExpr.textContent=prev+' '+sym(newOp);
    return;
  }
  /* B: right after = → chain from result */
  if(equaled){
    prev=cur; op=newOp; equaled=false; replacing=true;
    litOp(newOp); eExpr.textContent=prev+' '+sym(newOp); eAC.textContent='C';
    return;
  }
  /* C: chain — resolve pending first */
  if(op && prev!==''){
    cur=fmt(calc(parseFloat(prev),parseFloat(cur),op)); draw();
  }
  prev=cur; op=newOp; replacing=true; equaled=false;
  litOp(newOp); eExpr.textContent=prev+' '+sym(newOp); eAC.textContent='C';
}
 
/* =====================================================
   EQUALS  ← THE FIXED FUNCTION
===================================================== */
function doEq(){
  var a,b,res,expr;
 
  /* Repeat = */
  if(equaled && lastOp!==null && lastVal!==null){
    a   = parseFloat(cur);
    res = calc(a, lastVal, lastOp);
    expr= cur+' '+sym(lastOp)+' '+lastVal;
    addHist(expr, res);
    cur   = fmt(res);
    equaled=true;                  /* stay in equaled state */
    eExpr.textContent=expr+' =';
    draw(); eAC.textContent='AC';
    return;
  }
 
  /* Nothing to calculate */
  if(!op || prev==='') return;
 
  /* Normal = */
  a   = parseFloat(prev);
  b   = parseFloat(cur);
  expr= prev+' '+sym(op)+' '+cur;
  res = calc(a, b, op);
 
  lastOp  = op;   /* save for repeat = */
  lastVal = b;
 
  addHist(expr, res);
 
  cur      = fmt(res);
  equaled  = true;
  replacing= false;
  op       = null;
  prev     = '';
 
  clearLit();
  eExpr.textContent=expr+' =';
  draw(); eAC.textContent='AC';
}
 
/* =====================================================
   CLEAR
===================================================== */
function doAC(){
  if(eAC.textContent==='AC'){
    cur='0'; prev=''; op=null; replacing=false; equaled=false;
    lastOp=null; lastVal=null;
    eExpr.innerHTML='&nbsp;'; clearLit();
  } else {
    cur='0'; replacing=false; eAC.textContent='AC';
  }
  draw();
}
 
function doBack(){
  if(equaled||replacing) return;
  if(cur.length<=1||cur==='-0'){ cur='0'; } else { cur=cur.slice(0,-1); if(cur==='-') cur='0'; }
  draw();
}
 
/* =====================================================
   MEMORY
===================================================== */
function doMem(m){
  var n=parseFloat(cur);
  if(m==='mc'){ mem=0; }
  else if(m==='mr'){ if(mem!==0){ cur=fmt(mem); replacing=false; draw(); } }
  else if(m==='ms'){ mem=isNaN(n)?0:n; }
  else if(m==='m+'){ mem+=isNaN(n)?0:n; }
  else if(m==='m-'){ mem-=isNaN(n)?0:n; }
  eMB.classList.toggle('on', mem!==0);
}
 
/* =====================================================
   CORE ARITHMETIC  (plain ASCII operators — no encoding issues)
===================================================== */
function calc(a,b,o){
  if(o==='+') return a+b;
  if(o==='-') return a-b;
  if(o==='*') return a*b;
  if(o==='/') return b!==0?a/b:'Error';
  return b;
}
 
/* =====================================================
   DISPLAY / HELPERS
===================================================== */
function draw(){
  eResult.textContent=cur;
  eResult.classList.remove('md','sm');
  if(cur.length>14) eResult.classList.add('sm');
  else if(cur.length>9) eResult.classList.add('md');
  /* AC label */
  if(!op && !equaled && (cur==='0'||cur==='')) eAC.textContent='AC';
}
 
function sym(o){
  if(o==='+') return '+';
  if(o==='-') return '−';
  if(o==='*') return '×';
  if(o==='/') return '÷';
  return o;
}
 
function litOp(o){
  clearLit();
  var b=document.querySelector('[data-op="'+o+'"]');
  if(b) b.classList.add('lit');
}
function clearLit(){ document.querySelectorAll('.ko').forEach(function(b){b.classList.remove('lit');}); }
 
/* =====================================================
   HISTORY
===================================================== */
function addHist(expression,result){
  if(result==='Error'||isNaN(result)) return;
  hist.unshift({expr:expression, res:fmt(result), time:new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})});
  if(hist.length>50) hist.pop();
  renderHist();
}
function renderHist(){
  eHL.querySelectorAll('.hi').forEach(function(el){el.remove();});
  if(hist.length===0){ eHE.style.display=''; return; }
  eHE.style.display='none';
  hist.forEach(function(h){
    var d=document.createElement('div'); d.className='hi';
    d.innerHTML='<div class="hie">'+h.expr+' =</div><div class="hir">'+h.res+'</div><div class="hit">'+h.time+'</div>';
    d.addEventListener('click',function(){ cur=h.res; equaled=false; replacing=false; draw(); });
    eHL.appendChild(d);
  });
}
 
/* =====================================================
   FORMATTER
===================================================== */
function fmt(n){
  if(n==='Error'||isNaN(n)) return 'Error';
  if(Math.abs(n)>=1e13||(n!==0&&Math.abs(n)<1e-7)) return n.toExponential(6);
  return parseFloat(n.toPrecision(12)).toString();
}