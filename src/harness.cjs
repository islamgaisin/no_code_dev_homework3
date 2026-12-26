// Node test adapter for the assembled page. No browser rendering.
const fs=require('node:fs'),vm=require('node:vm');
module.exports=function harness(file='dist/index.html'){
const html=fs.readFileSync(file,'utf8');
const code=html.split('<script>')[1].split('</script>')[0];
function run(width,db,fetch){
 const nodes={},handlers={},location={hash:''};
 function el(id){
  return nodes[id]??={id,style:{},value:'',dataset:{},innerHTML:'',textContent:'',disabled:false,
   classList:{toggle(){}},querySelector(){return el('i')},setAttribute(){},focus(){this.focused=true},scrollIntoView(){this.shown=true},showModal(){this.open=true},close(){this.open=false},
   querySelectorAll(s){
    const k=s.slice(6,-1);return [...this.innerHTML.matchAll(new RegExp('data-'+k+'="(.*?)"','g'))].map(m=>{const btn=el(k+m[1]);btn.dataset[k]=m[1];return btn})
   }};
 }
 el('empty').content=el('content');el('conf').value='0';
 const window={innerWidth:width,addEventListener:(k,cb)=>handlers[k]=cb,scrollTo(){}};
 const ctx={fetch,AbortController,document:{getElementById:el,querySelectorAll:()=>[]},window,localStorage:db,location,setTimeout:(fn,ms)=>ms===20000?setTimeout(fn,ms):0,clearTimeout};
 vm.runInNewContext(code,ctx);
 return {el,go:k=>{location.hash='#'+k;handlers.hashchange()},click:id=>el(id).onclick(),submit:()=>el('entry').onsubmit({preventDefault(){}})};
}
return run;
};
