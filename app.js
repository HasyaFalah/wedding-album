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
  const t=await r.text();
  try{return JSON.parse(t)}
  catch(e){throw new Error("Respons server bukan JSON (status "+r.status+"): "+t.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim().slice(0,120))}
}

function render(){
  const g=$("#grid");g.replaceChildren();
  photos.forEach(p=>{
    const f=document.createElement("figure");f.className="ph"+(shown.has(p.id)?"":" new");shown.add(p.id);
    f.style.margin="0 0 14px";
    const i=document.createElement("img");i.loading="lazy";i.alt="Foto pernikahan";i.decoding="async";i.src=thumb(p.id,450);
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

function openLb(p){cur=p;$("#lbi").src=thumb(p.id,1400);$("#lbc").textContent=p.name?"Foto oleh "+p.name:"";$("#lbd").hidden=!admin;$("#lb").classList.add("on");$("#lbx").focus()}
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

// Memperkecil foto dengan hemat memori (penting untuk foto kamera beresolusi tinggi)
async function shrink(file){
  const MAX=1400;
  let url,img=new Image(),cv=null;
  try{
    url=URL.createObjectURL(file);
    img.decoding="async";img.src=url;
    await img.decode();
    const w=img.naturalWidth,h=img.naturalHeight;
    if(!w||!h)return null;
    const k=Math.min(1,MAX/Math.max(w,h));
    cv=document.createElement("canvas");
    cv.width=Math.max(1,Math.round(w*k));cv.height=Math.max(1,Math.round(h*k));
    cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
    img.removeAttribute("src");
    return await new Promise(r=>cv.toBlob(b=>r(b),"image/jpeg",.8));
  }catch(e){return null}
  finally{
    if(url)URL.revokeObjectURL(url);
    if(cv){cv.width=cv.height=0}
  }
}

async function upload(files){
  const arr=[...files];if(!arr.length)return;
  if(!API){toast("Alamat API belum diisi di config.js",4000);return}
  let ok=0,err="";
  for(let k=0;k<arr.length;k++){
    toast("Mengunggah "+(k+1)+" dari "+arr.length+"…",90000);
    try{
      let blob=await shrink(arr[k]);
      if(!blob){
        if(arr[k].size<3*1024*1024)blob=arr[k];
        else{err="Foto terlalu besar untuk diproses. Coba kecilkan resolusi kamera.";continue}
      }
      const r=await post({action:"upload",name:$("#name").value.trim(),mime:blob.type||"image/jpeg",image:await b64(blob)});
        if(r.id)ok++;else err=r.error||"Server tidak mengembalikan ID foto";
    }catch(e){err="Gagal: "+(e&&e.message||e);console.error(e)}
  }
  sig="";await load();
  toast(ok?"Terima kasih! "+ok+" foto tersimpan ✦":(err||"Unggahan gagal. Periksa koneksi lalu coba lagi."),4000);
}
// ---- Kamera di dalam halaman (hemat memori, tanpa membuka aplikasi kamera bawaan) ----
let stream=null,facing="environment",taken=0,chain=Promise.resolve();
async function startCam(){
  stopCam();
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1600},height:{ideal:1600}},audio:false});
    $("#vid").srcObject=stream;
  }catch(e){
    closeCam();
    toast("Kamera tidak bisa dibuka. Izinkan akses kamera, atau pakai tombol Galeri.",5000);
  }
}
function stopCam(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}$("#vid").srcObject=null}
function openCam(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$("#fCam").click();return}
  taken=0;$("#camn").textContent="";$("#camov").hidden=false;document.body.classList.add("camopen");startCam();
}
function closeCam(){stopCam();$("#camov").hidden=true;document.body.classList.remove("camopen")}
function shoot(){
  const v=$("#vid");if(!v.videoWidth)return;
  const k=Math.min(1,1400/Math.max(v.videoWidth,v.videoHeight));
  const cv=document.createElement("canvas");cv.width=Math.round(v.videoWidth*k);cv.height=Math.round(v.videoHeight*k);
  cv.getContext("2d").drawImage(v,0,0,cv.width,cv.height);
  const fl=$("#flash");fl.classList.add("on");setTimeout(()=>fl.classList.remove("on"),120);
  cv.toBlob(b=>{
    cv.width=cv.height=0;
    if(!b){toast("Gagal mengambil foto");return}
    taken++;$("#camn").textContent="✦ "+taken+" foto diambil";
    chain=chain.then(()=>upload([b]));
  },"image/jpeg",.85);
}
$("#shot").onclick=shoot;
$("#camx").onclick=closeCam;
$("#flip").onclick=()=>{facing=facing==="environment"?"user":"environment";startCam()};
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#camov").hidden)closeCam()});
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopCam();else if(!$("#camov").hidden)startCam()});
$("#cam").onclick=openCam;
$("#pick").onclick=()=>$("#fPick").click();
for(const id of["#fCam","#fPick"])$(id).addEventListener("change",e=>{upload(e.target.files);e.target.value=""});
