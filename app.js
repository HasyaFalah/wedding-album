const $=s=>document.querySelector(s);
const W=window.WEDDING||{},API=W.apiUrl||"";
$("#names").textContent=W.names||"Nama & Nama";
$("#date").textContent=W.date||"";
$("#msg").textContent=W.message||"";
document.title=(W.names?W.names+" · ":"")+"Momen Bahagia";
if(!API)$("#empty").textContent="Alamat API belum diisi. Buka config.js dan isi apiUrl dengan URL Web App Google Apps Script.";

let photos=[],cur=null,sig="",tt,admin="";
const shown=new Set();
try{
  const q=new URLSearchParams(location.search).get("admin");
  if(q){sessionStorage.setItem("wk",q);history.replaceState(null,"",location.pathname)}
  admin=sessionStorage.getItem("wk")||"";
  $("#name").value=localStorage.getItem("wname")||"";
}catch(e){}
$("#name").addEventListener("input",e=>{try{localStorage.setItem("wname",e.target.value)}catch(_){}});

const thumb=(id,w)=>"https://drive.google.com/thumbnail?id="+encodeURIComponent(id)+"&sz=w"+w;
function toast(t,ms=2600){const el=$("#toast");el.textContent=t;el.style.display="block";clearTimeout(tt);tt=setTimeout(()=>el.style.display="none",ms)}
// text/plain menghindari preflight CORS pada Apps Script
async function post(body){
  const r=await fetch(API,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(body)});
  return r.json();
}

function render(){
  const g=$("#grid");g.replaceChildren();
  photos.forEach(p=>{
    const f=document.createElement("figure");f.className="ph"+(shown.has(p.id)?"":" new");shown.add(p.id);
    f.style.margin="0 0 14px";
    const i=document.createElement("img");i.loading="lazy";i.alt="Foto pernikahan";i.src=thumb(p.id,600);
    const c=document.createElement("p");c.textContent=p.name?"oleh "+p.name:"Dari seorang tamu";
    f.append(i,c);f.onclick=()=>openLb(p);g.append(f);
  });
  $("#n").textContent=photos.length;
  $("#empty").style.display=photos.length?"none":"block";
}
async function load(){
  if(!API)return;
  try{
    const d=await (await fetch(API)).json();
    if(!d.photos)return;
    const s=d.photos.map(p=>p.id).join();
    if(s!==sig){sig=s;photos=d.photos;render()}
  }catch(e){}
}
load();
setTimeout(()=>setInterval(()=>{if(!document.hidden)load()},(W.pollSeconds||15)*1000),Math.random()*3000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)load()});

function openLb(p){cur=p;$("#lbi").src=thumb(p.id,1800);$("#lbc").textContent=p.name?"Foto oleh "+p.name:"";$("#lbd").hidden=!admin;$("#lb").classList.add("on");$("#lbx").focus()}
function closeLb(){$("#lb").classList.remove("on")}
$("#lbx").onclick=closeLb;
$("#lb").onclick=e=>{if(e.target.id==="lb")closeLb()};
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeLb()});
$("#lbd").onclick=async()=>{
  if(!cur||!confirm("Hapus foto ini dari album?"))return;
  try{
    const r=await post({action:"delete",id:cur.id,key:admin});
    if(r.ok){closeLb();toast("Foto dihapus");sig="";load()}else toast(r.error||"Gagal menghapus");
  }catch(e){toast("Gagal menghapus")}
};

async function shrink(file){
  try{
    const bmp=await createImageBitmap(file,{imageOrientation:"from-image"});
    const s=Math.min(1,1600/Math.max(bmp.width,bmp.height));
    const cv=document.createElement("canvas");cv.width=Math.round(bmp.width*s);cv.height=Math.round(bmp.height*s);
    cv.getContext("2d").drawImage(bmp,0,0,cv.width,cv.height);
    return await new Promise(r=>cv.toBlob(b=>r(b||file),"image/jpeg",.82));
  }catch(e){return file}
}
const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=rej;r.readAsDataURL(blob)});

async function upload(files){
  const arr=[...files];if(!arr.length)return;
  if(!API){toast("Alamat API belum diisi di config.js",4000);return}
  let ok=0,err="";
  for(let k=0;k<arr.length;k++){
    toast("Mengunggah "+(k+1)+" dari "+arr.length+"…",90000);
    try{
      const blob=await shrink(arr[k]);
      const r=await post({action:"upload",name:$("#name").value.trim(),mime:blob.type||"image/jpeg",image:await b64(blob)});
      if(r.id)ok++;else err=r.error||"";
    }catch(e){}
  }
  sig="";await load();
  toast(ok?"Terima kasih! "+ok+" foto tersimpan ✦":(err||"Unggahan gagal. Periksa koneksi lalu coba lagi."),4000);
}
$("#cam").onclick=()=>$("#fCam").click();
$("#pick").onclick=()=>$("#fPick").click();
for(const id of["#fCam","#fPick"])$(id).addEventListener("change",e=>{upload(e.target.files);e.target.value=""});
