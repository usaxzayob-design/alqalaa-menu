"use strict";
window.MenuLib = (() => {
  const sheets={s1:4,s2:3,s3:4};
  const photoOptions={
    "s1:0":"دجاج مقلي","s1:1":"فاهيتا","s1:2":"كرسبي","s1:3":"ريزو","s1:4":"بركر لحم","s1:5":"بركر دجاج","s1:6":"سندويش","s1:7":"بطاطا ومقبلات","s1:8":"شاي","s1:9":"قهوة تركية","s1:10":"كابتشينو","s1:11":"مشروب غازي","s1:12":"عصير برتقال","s1:13":"سموذي توت","s1:14":"موهيتو","s1:15":"ميلك شيك شوكولاتة",
    "s2:0":"كريب شوكولاتة","s2:1":"كريب فواكه","s2:2":"وافل","s2:3":"كيك","s2:4":"بان كيك","s2:5":"طبق فواكه","s2:6":"مكسرات","s2:7":"عصير فراولة","s2:8":"عصير أناناس",
    "s3:0":"ماء","s3:1":"كولا","s3:2":"مشروب ليمون","s3:3":"لبن","s3:4":"سموذي برتقال","s3:5":"سموذي فراولة","s3:6":"ميلك شيك فراولة","s3:7":"ميلك شيك بستاشيو","s3:8":"ليمون ونعناع","s3:9":"بطيخ","s3:10":"ميلك شيك موز","s3:11":"موهيتو فواكه","s3:12":"ميلك شيك نوتيلا","s3:13":"ميلك شيك أوريو","s3:14":"أركيلة","s3:15":"أركيلة أناناس"
  };
  const $=id=>document.getElementById(id);
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const normalize=s=>String(s??"").normalize("NFD").replace(/[\u064b-\u065f\u0670]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/برغر|برجر/g,"بركر").replace(/فروله|فزوله|فراوله/g,"فراوله").toLowerCase().trim();
  const money=n=>Number(n).toLocaleString("en-US");
  function validPhoto(p){return p===""||Object.hasOwn(photoOptions,p);}
  function validImage(s){
    if(!s)return true;
    if(/^assets\/images\/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp|avif)$/i.test(s)&&!s.includes("..")&&!s.includes("//"))return true;
    try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}
  }
  function paint(node,code="",custom=""){
    node.classList.remove("photo-fallback","custom-photo");node.style.backgroundImage="";node.style.backgroundSize="";node.style.backgroundPosition="";
    if(custom&&validImage(custom)){node.classList.add("custom-photo");node.style.backgroundImage="url("+JSON.stringify(custom)+")";return;}
    const [sheet,idxString]=String(code).split(":");const count=sheets[sheet],idx=Number(idxString);
    if(!count||!Number.isInteger(idx)||idx<0||idx>=count*count){node.classList.add("photo-fallback");return;}
    node.style.backgroundImage='url("assets/images/'+sheet+'.jpg")';
    node.style.backgroundSize=count*100+"% "+count*100+"%";
    node.style.backgroundPosition=(idx%count)*100/(count-1)+"% "+Math.floor(idx/count)*100/(count-1)+"%";
  }
  function validate(d){
    if(!d||d.version!==1||!d.restaurant||!Array.isArray(d.categories)||!Array.isArray(d.items))throw Error("صيغة ملف المنيو غير صحيحة.");
    const restaurant=d.restaurant;if(typeof restaurant.name!=="string"||!restaurant.name.trim()||typeof restaurant.address!=="string"||typeof restaurant.phone!=="string"||!/^[+\d\s()-]{1,40}$/.test(restaurant.phone))throw Error("بيانات المطعم أو رقم الهاتف غير صحيحة.");
    const catIds=new Set(),catNames=new Set();
    for(const c of d.categories){if(!c||typeof c.id!=="string"||!c.id||catIds.has(c.id)||typeof c.name!=="string"||!c.name.trim()||catNames.has(normalize(c.name))||!validPhoto(c.photo??""))throw Error("اسم قسم مكرر أو بيانات قسم غير صالحة.");catIds.add(c.id);catNames.add(normalize(c.name));}
    const itemIds=new Set();
    for(const i of d.items){
      if(!i||!Number.isSafeInteger(i.id)||i.id<1||itemIds.has(i.id)||!catIds.has(i.categoryId)||typeof i.name!=="string"||!i.name.trim()||typeof i.section!=="string"||!Number.isSafeInteger(i.price)||i.price<0||typeof i.available!=="boolean"||typeof(i.description??"")!=="string"||!validPhoto(i.photo??"")||!validImage(i.image??""))throw Error("بيانات صنف غير صالحة: "+String(i?.name??""));
      itemIds.add(i.id);
    }
    return d;
  }
  async function load(){const response=await fetch("data/menu.json",{cache:"no-store"});if(!response.ok)throw Error("لم يتم العثور على ملف المنيو.");return validate(await response.json());}
  function priceNode(price){const node=el("div","price");node.append(el("span","",money(price)),el("small","","د.ع"));return node;}
  function encode(text){const bytes=new TextEncoder().encode(text);let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);}
  function decode(base64){return new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g,"")),c=>c.charCodeAt(0)));}
  return {$,el,normalize,money,paint,photoOptions,priceNode,validate,load,validImage,encode,decode};
})();
