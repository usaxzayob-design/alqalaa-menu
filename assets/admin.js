"use strict";
(() => {
  const {$,el,normalize,money,paint,photoOptions,validate,load,validImage,encode,decode}=MenuLib;
  const state={data:null,baseline:"",connection:null,busy:false,editingItem:null,editingCategory:null,tab:"items"};
  const $itemDialog=$("itemDialog"),$categoryDialog=$("categoryDialog");
  const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
  const serialize=d=>JSON.stringify(d,null,2)+"\n";
  const dirty=()=>Boolean(state.data&&serialize(state.data)!==state.baseline);
  const notice=(message,type="success")=>{const n=$("adminNotice");n.textContent=message;n.className="notice "+type;n.hidden=!message;};
  function setData(data,{baseline=false}={}){
    state.data=validate(data);if(baseline)state.baseline=serialize(state.data);render();
  }
  function fillOptions(node,options,value){node.replaceChildren();for(const [id,name] of options){const o=el("option","",name);o.value=id;node.append(o);}if(options.some(([id])=>id===value))node.value=value;}
  function fillPhotos(node,value){fillOptions(node,[["","بدون صورة"],...Object.entries(photoOptions)],value);}
  function button(label,fn,cls="soft-btn",title=""){const b=el("button",cls,label);b.type="button";if(title)b.title=title;b.onclick=fn;return b;}
  function getCategory(id){return state.data.categories.find(c=>c.id===id);}
  function updateState(){
    const d=state.data,changed=dirty(),c=state.connection,busy=state.busy;
    $("itemCount").textContent=d?.items.length??"—";$("categoryCount").textContent=d?.categories.length??"—";$("availableCount").textContent=d?.items.filter(i=>i.available).length??"—";
    $("connectionBadge").textContent=c?c.owner+"/"+c.repo:"غير متصل بـ GitHub";$("connectionBadge").classList.toggle("connected",!!c);
    $("connectBtn").disabled=busy||!!c;$("disconnectBtn").hidden=!c;$("disconnectBtn").disabled=busy;
    for(const id of ["repoOwner","repoName","repoBranch","repoToken"])$(id).disabled=!!c||busy;
    $("publishBtn").disabled=!c||!changed||busy;$("publishBtn").textContent=busy?"جاري التنفيذ...":"نشر التغييرات";
    $("downloadBtn").disabled=!d||busy;$("discardBtn").disabled=!changed||!state.baseline||busy;
    $("addItem").disabled=!d||!d.categories.length||busy;$("addCategory").disabled=!d||busy;$("importBtn").disabled=busy;
    $("uploadPhoto").disabled=!c||busy;
    $("uploadHint").textContent=c?"الصورة تُرفع إلى المستودع فوراً، ثم يجب حفظ الصنف ونشر المنيو.":"يتطلب اتصالاً بالمستودع.";
    $("saveStatus").textContent=changed?(c?"توجد تغييرات غير منشورة":"توجد تغييرات محلية — اتصل بـ GitHub لنشرها أو نزّل JSON"):"لا توجد تغييرات غير منشورة";
  }
  function renderRows(){
    if(!state.data)return;
    const d=state.data,q=normalize($("itemSearch").value),category=$("categoryFilter").value,availability=$("availabilityFilter").value,body=$("itemRows");
    body.replaceChildren();
    const rows=d.items.filter(i=>(!category||i.categoryId===category)&&(!availability||(availability==="available")===i.available)&&(!q||normalize(i.name+" "+i.section+" "+getCategory(i.categoryId)?.name).includes(q)));
    $("noItems").hidden=rows.length>0;
    for(const i of rows){
      const tr=el("tr"),col1=el("td"),cell=el("div","item-cell"),img=el("div","mini-photo"),txt=el("div");
      paint(img,i.photo,i.image);txt.append(el("b","",i.name));if(i.section)txt.append(el("small","",i.section));cell.append(img,txt);col1.append(cell);
      const col2=el("td","",getCategory(i.categoryId)?.name??""),col3=el("td","price-txt",money(i.price)),col4=el("td");
      const toggle=button(i.available?"متاح":"مخفي",()=>{i.available=!i.available;render();},i.available?"availability":"availability hidden-item","تغيير حالة الظهور");toggle.setAttribute("aria-label","تغيير توفر "+i.name);col4.append(toggle);
      const col5=el("td"),actions=el("div","row-buttons"),edit=button("تعديل",()=>openItem(i)),del=button("حذف",()=>{if(!confirm("حذف الصنف «"+i.name+"» من المسودة؟"))return;d.items=d.items.filter(row=>row.id!==i.id);render();},"soft-btn danger");
      edit.setAttribute("aria-label","تعديل "+i.name);del.setAttribute("aria-label","حذف "+i.name);actions.append(edit,del);col5.append(actions);tr.append(col1,col2,col3,col4,col5);body.append(tr);
    }
  }
  function renderCategories(){
    const holder=$("categoryRows");holder.replaceChildren();if(!state.data)return;
    const d=state.data;
    if(!d.categories.length){holder.append(el("div","empty","لا توجد أقسام. أضف قسماً للبدء."));return;}
    d.categories.forEach((c,idx)=>{
      const row=el("div","category-row"),pic=el("div","category-photo"),txt=el("div","category-info");
      paint(pic,c.photo);txt.append(el("b","",c.name),el("small","",d.items.filter(i=>i.categoryId===c.id).length+" صنف"));const actions=el("div","category-actions");
      const reorder=delta=>{[d.categories[idx],d.categories[idx+delta]]=[d.categories[idx+delta],d.categories[idx]];render();};
      const up=button("↑",()=>reorder(-1),"soft-btn","رفع القسم");up.disabled=idx===0;
      const down=button("↓",()=>reorder(1),"soft-btn","خفض القسم");down.disabled=idx===d.categories.length-1;
      const edit=button("تعديل",()=>openCategory(c)),del=button("حذف",()=>{
        const count=d.items.filter(i=>i.categoryId===c.id).length;
        if(!confirm("حذف القسم «"+c.name+"»"+(count?" وجميع أصنافه الـ "+count:"")+" من المسودة؟"))return;
        d.categories=d.categories.filter(q=>q.id!==c.id);d.items=d.items.filter(i=>i.categoryId!==c.id);render();
      },"soft-btn danger");
      edit.setAttribute("aria-label","تعديل قسم "+c.name);del.setAttribute("aria-label","حذف قسم "+c.name);
      actions.append(up,down,edit,del);row.append(pic,txt,actions);holder.append(row);
    });
  }
  function render(){
    if(state.data){
      const old=$("categoryFilter").value;fillOptions($("categoryFilter"),[["","كل الأقسام"],...state.data.categories.map(c=>[c.id,c.name])],old);
      const r=state.data.restaurant;$("restaurantName").value=r.name;$("restaurantAddress").value=r.address;$("restaurantPhone").value=r.phone;
      renderRows();renderCategories();
    }updateState();
  }
  function showTab(tab){state.tab=tab;for(const k of ["items","categories","settings"]){const cap=k[0].toUpperCase()+k.slice(1);$("tab"+cap).setAttribute("aria-pressed",String(k===tab));$(k+"Panel").hidden=k!==tab;}}
  $("tabItems").onclick=()=>showTab("items");$("tabCategories").onclick=()=>showTab("categories");$("tabSettings").onclick=()=>showTab("settings");
  $("itemSearch").oninput=renderRows;$("categoryFilter").onchange=renderRows;$("availabilityFilter").onchange=renderRows;
  function updateSectionSuggestions(){const vals=[...new Set(state.data.items.filter(i=>i.categoryId===$("itemCategory").value&&i.section).map(i=>i.section))];$("sectionSuggestions").replaceChildren(...vals.map(v=>{const o=el("option");o.value=v;return o;}));}
  let uploadedPreview=null;
  function clearUploadPreview(){if(uploadedPreview){URL.revokeObjectURL(uploadedPreview.url);uploadedPreview=null;}}
  function preview(){const path=$("itemImage").value.trim(),node=$("photoPreview");paint(node,$("itemPhoto").value,path);if(uploadedPreview&&uploadedPreview.path===path){node.classList.add("custom-photo");node.style.backgroundImage="url("+JSON.stringify(uploadedPreview.url)+")";}}
  function openItem(i=null){
    if(!state.data?.categories.length){notice("أضف قسماً أولاً.","info");return;}
    clearUploadPreview();state.editingItem=i?.id??null;$("itemDialogHeading").textContent=i?"تعديل الصنف":"إضافة صنف";
    $("itemName").value=i?.name??"";fillOptions($("itemCategory"),state.data.categories.map(c=>[c.id,c.name]),i?.categoryId??($("categoryFilter").value||state.data.categories[0].id));
    $("itemSection").value=i?.section??"";$("itemPrice").value=i?.price??"";$("itemAvailable").checked=i?.available??true;$("itemDescription").value=i?.description??"";$("itemImage").value=i?.image??"";fillPhotos($("itemPhoto"),i?.photo??"");updateSectionSuggestions();preview();$("photoFile").value="";$itemDialog.showModal();$("itemName").focus();
  }
  $("addItem").onclick=()=>openItem();$("itemCategory").onchange=updateSectionSuggestions;$("itemPhoto").onchange=preview;$("itemImage").oninput=preview;
  $("closeItem").onclick=$("cancelItem").onclick=()=>{$itemDialog.close();};
  $("itemForm").onsubmit=e=>{
    e.preventDefault();const d=state.data;if(!d)return;
    const name=$("itemName").value.trim(),price=Number($("itemPrice").value),image=$("itemImage").value.trim();
    if(!name||!Number.isSafeInteger(price)||price<0||!validImage(image)){alert("تحقق من اسم الصنف والسعر ومسار الصورة. استخدم صورة HTTPS أو مساراً داخل assets/images.");return;}
    const item={id:state.editingItem??Math.max(0,...d.items.map(i=>i.id))+1,name,price,categoryId:$("itemCategory").value,section:$("itemSection").value.trim(),available:$("itemAvailable").checked,description:$("itemDescription").value.trim(),photo:$("itemPhoto").value,image};
    const index=d.items.findIndex(i=>i.id===item.id);if(index>=0)d.items[index]=item;else d.items.push(item);
    $itemDialog.close();render();notice("تم حفظ الصنف في المسودة.");
  };
  function openCategory(c=null){state.editingCategory=c?.id??null;$("categoryDialogHeading").textContent=c?"تعديل القسم":"إضافة قسم";$("categoryName").value=c?.name??"";fillPhotos($("categoryPhoto"),c?.photo??"");$categoryDialog.showModal();$("categoryName").focus();}
  $("addCategory").onclick=()=>openCategory();$("closeCategory").onclick=$("cancelCategory").onclick=()=>$categoryDialog.close();
  $("categoryForm").onsubmit=e=>{
    e.preventDefault();const d=state.data,name=$("categoryName").value.trim();
    if(!name||d.categories.some(c=>c.id!==state.editingCategory&&normalize(c.name)===normalize(name))){alert("اكتب اسماً غير مكرر للقسم.");return;}
    const c={id:state.editingCategory??"cat-"+uid(),name,photo:$("categoryPhoto").value};
    const index=d.categories.findIndex(row=>row.id===c.id);if(index>=0)d.categories[index]=c;else d.categories.push(c);
    $categoryDialog.close();render();notice("تم حفظ القسم في المسودة.");
  };
  $("restaurantForm").onsubmit=e=>{
    e.preventDefault();if(!state.data)return;
    const previous=state.data.restaurant,updated={name:$("restaurantName").value.trim(),address:$("restaurantAddress").value.trim(),phone:$("restaurantPhone").value.trim()};
    try{state.data.restaurant=updated;validate(state.data);render();notice("تم حفظ معلومات المطعم في المسودة.");}catch(err){state.data.restaurant=previous;notice(err.message,"error");}
  };
  $("importBtn").onclick=()=>$("importFile").click();
  $("importFile").onchange=async()=>{
    const file=$("importFile").files[0];if(!file)return;
    if(dirty()&&!confirm("استبدال المسودة الحالية بالملف المختار؟")){$("importFile").value="";return;}
    try{
      if(file.size>1024*1024)throw Error("ملف البيانات كبير جداً. الحد 1 ميغابايت.");
      const json=JSON.parse((await file.text()).replace(/^\uFEFF/,""));setData(json,{baseline:!state.data&&!state.connection});notice("تم استيراد ملف البيانات.");
    }catch(e){notice("تعذر الاستيراد: "+e.message,"error");}finally{$("importFile").value="";}
  };
  $("downloadBtn").onclick=()=>{if(!state.data)return;try{validate(state.data);const url=URL.createObjectURL(new Blob([serialize(state.data)],{type:"application/json;charset=utf-8"})),a=el("a");a.href=url;a.download="menu.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notice("تم تجهيز ملف menu.json للتنزيل.");}catch(e){notice(e.message,"error");}};
  $("discardBtn").onclick=()=>{if(dirty()&&confirm("تجاهل التغييرات غير المنشورة والرجوع إلى آخر نسخة محملة؟")){setData(JSON.parse(state.baseline));notice("تم التراجع عن المسودة.","info");}};
  const endpoint=(c,path)=>"https://api.github.com/repos/"+encodeURIComponent(c.owner)+"/"+encodeURIComponent(c.repo)+"/contents/"+path.split("/").map(encodeURIComponent).join("/");
  async function api(c,path,{method="GET",body,ref}={}){
    const url=new URL(endpoint(c,path));if(ref)url.searchParams.set("ref",ref);
    const response=await fetch(url.href,{method,headers:{Accept:"application/vnd.github+json",Authorization:"Bearer "+c.token,"X-GitHub-Api-Version":"2026-03-10",...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,cache:"no-store",redirect:"error"});
    let result;try{result=await response.json();}catch{result={};}
    if(!response.ok){const descriptions={401:"رمز الوصول غير صحيح أو منتهي.",403:"GitHub رفض العملية. تحقق من صلاحية Contents: Read and write وسياسة الفرع.",404:"لم يتم العثور على المستودع أو الملف؛ تحقق من الاسم والفرع والصلاحية.",409:"حدث تعارض مع تعديل آخر. نزّل مسودتك، ثم اقطع الاتصال وأعد الربط لتحميل أحدث نسخة.",422:"GitHub رفض التحديث. تحقق من الفرع وصلاحية الرمز وتعارض النسخة."};throw Error(descriptions[response.status]||"تعذر تنفيذ العملية في GitHub (HTTP "+response.status+").");}
    return result;
  }
  async function getRemote(c){const f=await api(c,"data/menu.json",{ref:c.branch});if(f.type!=="file"||f.encoding!=="base64"||!f.content||!f.sha)throw Error("تعذر قراءة ملف data/menu.json. تحقق من أنه ملف JSON صالح.");return {data:validate(JSON.parse(decode(f.content))),sha:f.sha};}
  function setBusy(b){state.busy=b;updateState();}
  $("connectForm").onsubmit=async e=>{
    e.preventDefault();if(state.busy||state.connection)return;
    if(dirty()&&!confirm("الاتصال سيحمّل النسخة الحالية من GitHub. نزّل المسودة أولاً إذا أردت الاحتفاظ بها. متابعة؟"))return;
    const c={owner:$("repoOwner").value.trim(),repo:$("repoName").value.trim(),branch:$("repoBranch").value.trim(),token:$("repoToken").value.trim(),sha:null};
    if(!c.token){notice("أدخل رمز الوصول الشخصي.","error");return;}
    $("repoToken").value="";setBusy(true);notice("جاري ربط المستودع وتحميل النسخة المنشورة...","info");
    try{const remote=await getRemote(c);c.sha=remote.sha;state.connection=c;setData(remote.data,{baseline:true});$("connectPanel").open=false;notice("تم تحميل المنيو من GitHub. عدّل البيانات ثم اضغط نشر التغييرات.");}
    catch(err){c.token="";notice("تعذر الاتصال: "+err.message,"error");}
    finally{setBusy(false);}
  };
  $("disconnectBtn").onclick=()=>{
    if(state.busy||!state.connection)return;
    state.connection.token="";state.connection=null;$("repoToken").value="";$("connectPanel").open=true;updateState();notice("تم قطع الاتصال. تبقى التعديلات مسودة محلية حتى تنزيلها أو إعادة الربط.","info");
  };
  $("publishBtn").onclick=async()=>{
    if(!state.connection||!dirty()||state.busy)return;
    const c=state.connection,snapshot=serialize(state.data);
    try{validate(state.data);}catch(e){notice(e.message,"error");return;}
    if(new TextEncoder().encode(snapshot).length>1000000){notice("تجاوز حجم JSON الحد المسموح.","error");return;}
    if(!confirm("نشر منيو القلعة إلى "+c.owner+"/"+c.repo+" على الفرع "+c.branch+"؟"))return;
    setBusy(true);notice("جاري إرسال التغييرات إلى GitHub...","info");
    try{
      const result=await api(c,"data/menu.json",{method:"PUT",body:{message:"Update Al Qalaa menu",content:encode(snapshot),sha:c.sha,branch:c.branch}});
      if(!result.content?.sha)throw Error("وصل الرد دون معرف الملف الجديد. أعد الربط قبل المحاولة مجدداً.");
      c.sha=result.content.sha;state.baseline=snapshot;notice("تم حفظ التغييرات في مستودع GitHub. انتظر اكتمال نشر GitHub Pages ثم حدّث صفحة الزبائن.");render();
    }catch(e){notice("لم يتم نشر المسودة: "+e.message,"error");alert("لم يتم النشر. "+e.message);}
    finally{setBusy(false);}
  };
  $("uploadPhoto").onclick=()=>$("photoFile").click();
  $("photoFile").onchange=async()=>{
    const f=$("photoFile").files[0];$("photoFile").value="";const c=state.connection;if(!f||!c||state.busy)return;
    const ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[f.type];
    if(!ext||f.size>3*1024*1024){alert("اختر صورة JPG أو PNG أو WEBP لا تتجاوز 3 ميغابايت.");return;}
    if(!confirm("رفع الصورة إلى مستودع "+c.owner+"/"+c.repo+"؟ ستكون الصورة عامة، حتى إذا لم تنشر الصنف."))return;
    setBusy(true);$("uploadHint").textContent="جاري رفع الصورة...";
    try{
      const bytes=new Uint8Array(await f.arrayBuffer());let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      const path="assets/images/uploads/"+uid()+"."+ext;
      await api(c,path,{method:"PUT",body:{message:"Add menu product image",content:btoa(binary),branch:c.branch}});clearUploadPreview();uploadedPreview={path,url:URL.createObjectURL(f)};$("itemImage").value=path;preview();alert("تم رفع الصورة. احفظ الصنف ثم انشر تعديلات المنيو.");
    }catch(e){alert("تعذر رفع الصورة: "+e.message);}finally{setBusy(false);}
  };
  window.addEventListener("beforeunload",e=>{if(dirty()){e.preventDefault();e.returnValue="";}});
  window.addEventListener("pagehide",()=>{clearUploadPreview();if(state.connection){state.connection.token="";state.connection=null;}});
  window.addEventListener("pageshow",e=>{if(e.persisted)updateState();});
  const m=location.hostname.match(/^([a-zA-Z\d-]+)\.github\.io$/);if(m){$("repoOwner").value=m[1];const segment=location.pathname.split("/").filter(Boolean)[0];$("repoName").value=segment&&!segment.includes(".html")?decodeURIComponent(segment):m[1]+".github.io";}
  updateState();load().then(d=>{if(!state.connection&&!state.data)setData(d,{baseline:true});}).catch(e=>notice("تعذر تحميل بيانات المنيو. إذا فتحت الملف محلياً، استخدم «استيراد JSON» واختر data/menu.json.","info"));
})();
