"use strict";
(() => {
  const {$,el,normalize,paint,priceNode,money,load}=MenuLib;
  const state={data:null,category:"all",query:""};
  const controls=$("categories"),products=$("products"),search=$("search"),dialog=$("details");
  document.querySelectorAll("[data-photo]").forEach(n=>paint(n,n.dataset.photo));
  function choose(id,scroll=true){state.category=id;state.query="";search.value="";render();if(scroll&&window.scrollY>$("menu").offsetTop+60)$("menu").scrollIntoView({block:"start"});}
  function renderNav(){const prev=controls.scrollLeft;controls.replaceChildren();
    [{id:"all",name:"الكل"},...state.data.categories].forEach(c=>{
      const b=el("button","category-btn");if(c.photo){const thumb=el("span","category-thumb");thumb.setAttribute("aria-hidden","true");paint(thumb,c.photo);b.append(thumb);}b.append(el("span","",c.name));b.type="button";b.dataset.category=c.id;b.setAttribute("aria-pressed",String(state.category===c.id));b.onclick=()=>choose(c.id);controls.append(b);
    });controls.scrollLeft=prev;
  }
  function card(item,cat){
    const b=el("button","product-card");b.type="button";b.setAttribute("aria-label",item.name+"، "+money(item.price)+" دينار عراقي");b.dataset.itemId=String(item.id);
    const photo=el("div","product-photo");photo.setAttribute("aria-hidden","true");paint(photo,item.photo,item.image);
    const info=el("div","product-info");info.append(el("h3","",item.name),priceNode(item.price));b.append(photo,info);b.onclick=()=>show(item,cat);return b;
  }
  function show(item,cat){
    paint($("detailPhoto"),item.photo,item.image);$("detailCategory").textContent=cat.name+(item.section?" / "+item.section:"");$("detailName").textContent=item.name;$("detailPrice").replaceChildren(...priceNode(item.price).childNodes);
    $("detailDescription").textContent=item.description||"";$("detailDescription").hidden=!item.description;$("detailImageNote").hidden=Boolean(item.image);
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute("open","");
  }
  $("closeDetails").onclick=()=>dialog.close();
  dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  function render(){
    if(!state.data)return;renderNav();$("clear").hidden=!state.query;
    const q=normalize(state.query),categories=state.data.categories;
    const visible=state.data.items.filter(i=>i.available&&(state.category==="all"||i.categoryId===state.category)&&(!q||normalize([i.name,i.section,i.description,categories.find(c=>c.id===i.categoryId)?.name].join(" ")).includes(q)));
    $("totalCount").textContent=visible.length+" صنف";products.replaceChildren();
    if(!visible.length){const div=el("div","empty",q?"لا توجد أصناف مطابقة للبحث.":"لا توجد أصناف متاحة في هذا القسم.");const b=el("button","gold-btn","عرض القائمة كاملة");b.onclick=()=>choose("all");div.append(b);products.append(div);return;}
    for(const c of categories){const rows=visible.filter(i=>i.categoryId===c.id);if(!rows.length)continue;
      const sec=el("section","category-section"),head=el("div","category-heading");head.append(el("h2","",c.name));sec.append(head);
      const sections=[...new Set(rows.map(i=>i.section))];for(const group of sections){
        if(group&&group!==c.name)sec.append(el("h3","subheading",group));const grid=el("div","product-grid");for(const i of rows.filter(i=>i.section===group))grid.append(card(i,c));sec.append(grid);
      }products.append(sec);
    }
  }
  search.addEventListener("input",()=>{state.query=search.value;if(state.query.trim())state.category="all";render();});
  $("clear").onclick=()=>{state.query="";search.value="";render();search.focus();};
  let timer;function toast(text){const n=$("toast");n.textContent=text;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,2800);}
  $("share").onclick=async()=>{const url=new URL(location.href);url.hash="";try{if(navigator.share)await navigator.share({title:"منيو القلعة",url:url.href});else if(navigator.clipboard){await navigator.clipboard.writeText(url.href);toast("تم نسخ رابط المنيو");}else window.prompt("انسخ رابط المنيو",url.href);}catch(e){if(e.name!=="AbortError")window.prompt("انسخ رابط المنيو",url.href);}};
  load().then(d=>{state.data=d;document.title=d.restaurant.name+" | المنيو";$("brandName").textContent=$("footerName").textContent=d.restaurant.name;$("address").textContent=d.restaurant.address;$("phone").textContent=d.restaurant.phone;$("phone").href="tel:"+d.restaurant.phone.replace(/[^+\d]/g,"");render();}).catch(e=>{
    const message=location.protocol==="file:"?"افتح المشروع باستخدام Live Server أو خادم محلي لتحميل ملف البيانات.":"تعذر تحميل المنيو. يرجى المحاولة مرة أخرى.";
    products.replaceChildren(el("div","empty",message));console.error(e.message);
  });
})();
