// Grio — générateur de trame (sergé 2/2). Déterministe : même graine + couleurs = même motif.
// Les fils suivent une séquence répétée (comme un vrai ourdissage), ce qui fait apparaître la diagonale du sergé.
function rng(seed){let s=seed>>>0||1;return()=>((s=(s*1664525+1013904223)>>>0)/4294967296);}
function seq(r,colors,len){const a=[];for(let k=0;k<len;k++)a.push(colors[k===0?0:Math.floor(r()*colors.length)]);return a;}
function weave(el,o){
  const {warp,weft,seed=1,cell=8,gap=1,bg="rgba(0,0,0,.22)"}=o;
  const w=el.clientWidth||+el.getAttribute("width"),h=el.clientHeight||+el.getAttribute("height");
  const r=rng(seed),wl=4+Math.floor(r()*5),fl=3+Math.floor(r()*4);
  const ws=seq(r,warp,wl),fs=seq(r,weft,fl);
  const cols=Math.ceil(w/cell)+1,rows=Math.ceil(h/cell)+1;
  let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${bg}"/>`;
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const x=i*cell,y=j*cell,over=((i+j)%4)<2;
    s+=over?`<rect x="${x+gap}" y="${y}" width="${cell-2*gap}" height="${cell}" fill="${ws[i%wl]}"/>`
           :`<rect x="${x}" y="${y+gap}" width="${cell}" height="${cell-2*gap}" fill="${fs[j%fl]}"/>`;
  }
  el.innerHTML=s+"</svg>";
}
document.addEventListener("DOMContentLoaded",()=>document.querySelectorAll("[data-weave]").forEach(el=>weave(el,JSON.parse(el.dataset.weave))));
