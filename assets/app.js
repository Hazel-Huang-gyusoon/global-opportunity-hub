/* ============ 状态 ============ */
const LS_KEY = "global_opportunity_hub_v1";
let state = {
  profile:{name:"",role:"",age:"",lang:"",budget:"",dur:"",region:"",visa:"",bio:""},
  fav:[], applied:[], interviewing:[], offer:[], rejected:[],
  compare:[],
  apps:{} // id -> {status, note, appliedAt}
};
function load(){
  try{const raw=localStorage.getItem(LS_KEY); if(raw) state=Object.assign(state,JSON.parse(raw));}catch(e){}
}
function save(){try{localStorage.setItem(LS_KEY,JSON.stringify(state));}catch(e){}}
function toast(msg){const t=document.getElementById("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),1800);}

/* ============ 工具 ============ */
const $=s=>document.querySelector(s);
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function yuan(n){if(n==null)return"—";if(n===0)return"0 元";return n.toLocaleString("zh-CN")+" 元"}
function costLabel(it){
  if(it.costMin===0&&it.costMax===0)return"近乎免费 / 资助";
  if(it.costMax<=3000)return"¥"+it.costMin/1000+"k–"+it.costMax/1000+"k";
  return"¥"+(it.costMin/1000).toFixed(0)+"k–"+(it.costMax/1000).toFixed(0)+"k";
}
function costClass(it){if(it.costMax<=3000)return"price";if(it.costMax<=15000)return"price mid";return"price high"}
function durationLabel(it){if(it.durMin===it.durMax)return it.durMin+" 周";return it.durMin+"–"+it.durMax+" 周"}
function statusOf(id){return state.apps[id]?state.apps[id].status:(state.fav.includes(id)?"fav":"")}

/* ============ 视图切换 ============ */
function switchView(v){
  document.querySelectorAll(".view").forEach(el=>el.classList.remove("active"));
  document.getElementById("view-"+v).classList.add("active");
  document.querySelectorAll("#navLinks button").forEach(b=>b.classList.toggle("active",b.dataset.view===v));
  if(v==="explore")renderExplore();
  if(v==="apply")renderKanban();
  if(v==="budget")renderCompare();
  if(v==="match")prefillMatchFromProfile();
  window.scrollTo({top:0});
}
document.getElementById("navLinks").addEventListener("click",e=>{const b=e.target.closest("button");if(b)switchView(b.dataset.view)});

/* ============ 初始化下拉 ============ */
function initSelects(){
  const cat=$('#fCat'); CATEGORIES.forEach(c=>cat.add(new Option(c,c)));
  const reg=$('#fRegion'); REGIONS.forEach(r=>reg.add(new Option(r,r)));
  const visa=$('#fVisa'); VISAS.forEach(v=>visa.add(new Option(v,v)));
  const stay=$('#fStay'); STAYS.forEach(s=>stay.add(new Option(s,s)));
  const lang=$('#fLang'); ["基础","中等","流利"].forEach(l=>lang.add(new Option(l,l)));
  ["#mRegion","#pRegion"].forEach(s=>REGIONS.forEach(r=>$(s).add(new Option(r,r))));
  ["#mVisa","#pVisa"].forEach(s=>VISAS.forEach(v=>$(s).add(new Option(v,v))));
  // 预算对比 / 面试项目下拉
  DATA.forEach(it=>{
    $("#bItem").add(new Option(it.name,it.id));
    $("#iItem").add(new Option(it.name,it.id));
  });
}

/* ============ 首页统计 ============ */
function renderHome(){
  const total=DATA.length;
  const fav=state.fav.length;
  const applied=Object.values(state.apps).filter(a=>["applied","interviewing","offer","rejected"].includes(a.status)).length;
  const interviewing=Object.values(state.apps).filter(a=>a.status==="interviewing").length;
  const offer=Object.values(state.apps).filter(a=>a.status==="offer").length;
  const rejected=Object.values(state.apps).filter(a=>a.status==="rejected").length;
  const funded=DATA.filter(d=>d.fund).length;
  const online=DATA.filter(d=>d.online).length;
  const camp=DATA.filter(d=>d.camp).length;
  $("#homeStats").innerHTML=`
    <div class="stat-card"><div class="num">${total}</div><div class="lab">活动总数</div><div class="sub">覆盖 ${CATEGORIES.length} 大类</div></div>
    <div class="stat-card"><div class="num">${fav}</div><div class="lab">我的收藏</div><div class="sub">点击卡片收藏</div></div>
    <div class="stat-card"><div class="num">${applied}</div><div class="lab">已申请</div><div class="sub">含面试中 / Offer / 拒绝</div></div>
    <div class="stat-card"><div class="num">${interviewing}</div><div class="lab">面试中</div></div>
    <div class="stat-card"><div class="num">${offer}</div><div class="lab">已录 Offer</div></div>
    <div class="stat-card"><div class="num">${rejected}</div><div class="lab">已拒绝</div></div>
    <div class="stat-card"><div class="num">${funded}</div><div class="lab">有资助/补贴</div></div>
    <div class="stat-card"><div class="num">${online}</div><div class="lab">可线上参与</div></div>
    <div class="stat-card"><div class="num">${camp}</div><div class="lab">含营地 Camp</div></div>`;
  $("#navTotal").textContent=total; $("#navFav").textContent=fav; $("#navApplied").textContent=applied;
  // 分类 chips
  const chips=$("#homeCatChips"); chips.innerHTML="";
  CATEGORIES.forEach(c=>{
    const n=DATA.filter(d=>d.cat===c).length;
    const b=document.createElement("button");b.className="chip";b.textContent=`${c} (${n})`;
    b.onclick=()=>{switchView("explore");$("#fCat").value=c;renderExplore()};
    chips.appendChild(b);
  });
}

/* ============ 筛选逻辑 ============ */
function getFilters(){
  return {
    q:($("#fSearch").value||"").toLowerCase(),
    cat:$("#fCat").value, region:$("#fRegion").value, visa:$("#fVisa").value, stay:$("#fStay").value,
    lang:$("#fLang").value, age:Number($("#fAge").value)||0, dur:Number($("#fDur").value)||0,
    budget:Number($("#fBudget").value)||0, fund:$("#fFund").checked, online:$("#fOnline").checked,
    camp:$("#fCamp").checked, free:$("#fFree").checked
  };
}
function matchFilters(it,f){
  if(f.cat&&it.cat!==f.cat)return false;
  if(f.region&&it.region!==f.region)return false;
  if(f.visa&&!it.visa.includes(f.visa))return false;
  if(f.stay&&!it.stay.includes(f.stay))return false;
  if(f.lang&&langRank(it.lang)<langRank(f.lang))return false;
  if(f.age&&it.ageMin>f.age)return false;
  if(f.dur&&it.durMin>f.dur)return false;
  if(f.budget&&it.costMax>f.budget)return false;
  if(f.fund&&!it.fund)return false;
  if(f.online&&!it.online)return false;
  if(f.camp&&!it.camp)return false;
  if(f.free&&!(it.costMin===0&&it.costMax<=3000))return false;
  if(f.q){const hay=(it.name+it.desc+it.dest+it.tags.join(" ")).toLowerCase();if(!hay.includes(f.q))return false;}
  return true;
}
function langRank(l){return{基础:1,中等:2,流利:3}[l]||1}

function cardHTML(it){
  const fav=state.fav.includes(it.id);
  const app=state.apps[it.id];
  const tags=[`<span class="tag cat">${esc(it.cat)}</span>`];
  if(it.fund)tags.push(`<span class="tag fund">资助/补贴</span>`);
  if(it.online)tags.push(`<span class="tag online">线上</span>`);
  if(it.camp)tags.push(`<span class="tag">营地</span>`);
  if(it.costMin===0&&it.costMax<=3000)tags.push(`<span class="tag paid">低费用</span>`);
  return `<div class="card">
    <div class="card-top">
      <div><div class="card-title">${esc(it.name)}</div><div class="tags">${tags.join("")}</div></div>
      <button class="btn ghost sm" onclick="toggleFav('${it.id}')">${fav?"★ 已收藏":"☆ 收藏"}</button>
    </div>
    <div class="card-meta">
      <div>📍 目的地：<b>${esc(it.dest)}</b></div>
      <div>🛂 签证：<b>${esc(it.visa)}</b></div>
      <div>⏱ 时长：<b>${durationLabel(it)}</b></div>
      <div>🏠 食宿：<b>${esc(it.stay)}</b></div>
      <div>🗣 语言：<b>${esc(it.lang)}</b></div>
      <div>💰 费用：<b class="${costClass(it)}">${costLabel(it)}</b></div>
    </div>
    <div class="card-desc">${esc(it.desc)}</div>
    <div class="card-foot">
      <button class="btn sm" onclick="openDrawer('${it.id}')">查看详情</button>
      <button class="btn ghost sm" onclick="quickApply('${it.id}')">${app?statusLabel(app.status):"加入申请"}</button>
      <button class="btn ghost sm" onclick="addCompare('${it.id}')">+ 对比</button>
    </div>
  </div>`;
}
function renderExplore(){
  const f=getFilters();
  const list=DATA.filter(it=>matchFilters(it,f));
  $("#resultCount").textContent=`共 ${list.length} 条`;
  $("#exploreList").innerHTML=list.length?list.map(cardHTML).join(""):`<div class="empty" style="grid-column:1/-1"><div class="big">🔍</div>没有符合条件的活动，试试放宽筛选</div>`;
  // 分类快捷 chips
  const chips=$("#catChips");chips.innerHTML="";
  CATEGORIES.forEach(c=>{
    const b=document.createElement("button");b.className="chip"+(f.cat===c?" active":"");b.textContent=c;
    b.onclick=()=>{$("#fCat").value=c;renderExplore()};chips.appendChild(b);
  });
}
function resetFilters(){["#fSearch","#fCat","#fRegion","#fVisa","#fStay","#fLang","#fAge","#fDur","#fBudget"].forEach(s=>$(s).value="");["#fFund","#fOnline","#fCamp","#fFree"].forEach(s=>$(s).checked=false);renderExplore()}

/* ============ 收藏 / 申请状态 ============ */
function toggleFav(id){
  const i=state.fav.indexOf(id);
  if(i>=0)state.fav.splice(i,1);else state.fav.push(id);
  save();renderHome();renderExplore();toast(i>=0?"已取消收藏":"已收藏");
}
function statusLabel(s){return{fav:"已收藏",applied:"已申请",interviewing:"面试中",offer:"已录 Offer",rejected:"已拒绝"}[s]||"加入申请"}
function quickApply(id){
  const cur=state.apps[id]?.status;
  const next=!cur?"applied":cur==="applied"?"interviewing":cur==="interviewing"?"offer":cur==="offer"?"rejected":"applied";
  setStatus(id,next);
}
function setStatus(id,status){
  if(status==="fav"){toggleFav(id);return;}
  if(status==="remove"){delete state.apps[id];save();refreshAll();toast("已移出申请看板");return;}
  state.apps[id]={status,note:state.apps[id]?.note||"",appliedAt:new Date().toISOString().slice(0,10)};
  save();refreshAll();toast("状态："+statusLabel(status));
}
function refreshAll(){renderHome();if($("#view-explore").classList.contains("active"))renderExplore();if($("#view-apply").classList.contains("active"))renderKanban();}

/* ============ 详情抽屉 ============ */
function openDrawer(id){
  const it=DATA.find(d=>d.id===id);if(!it)return;
  const app=state.apps[id];
  const tags=[`<span class="tag cat">${esc(it.cat)}</span>`,
    it.fund?`<span class="tag fund">有赞助/补贴/资助</span>`:"",
    it.online?`<span class="tag online">可线上</span>`:"",
    it.camp?`<span class="tag">含营地</span>`:"",
    `<span class="tag">${esc(it.verified)}</span>"].join("");
  $("#drawer").innerHTML=`
    <div class="card-top"><h2>${esc(it.name)}</h2><button class="btn ghost sm" onclick="closeDrawer()">✕</button></div>
    <div class="badge-row">${tags}</div>
    <div class="detail-section"><h3>简介</h3><p>${esc(it.desc)}</p></div>
    <dl class="kv">
      <dt>目的地</dt><dd>${esc(it.dest)}</dd>
      <dt>所属地区</dt><dd>${esc(it.region)}</dd>
      <dt>签证类型</dt><dd>${esc(it.visa)}</dd>
      <dt>食宿形式</dt><dd>${esc(it.stay)}</dd>
      <dt>语言要求</dt><dd>${esc(it.lang)}</dd>
      <dt>最低年龄</dt><dd>${esc(it.ageMin)} 岁</dd>
      <dt>项目时长</dt><dd>${durationLabel(it)}</dd>
      <dt>费用估值</dt><dd class="${costClass(it)}">${costLabel(it)}（${yuan(it.costMin)}–${yuan(it.costMax)}）</dd>
      <dt>报酬 / 补贴</dt><dd>${esc(it.salary)}</dd>
      <dt>是否资助</dt><dd>${it.fund?"✅ 有赞助/补贴/资助":"❌ 通常自费"}</dd>
      <dt>参与形式</dt><dd>${it.online?"线上远程":"线下出行"}</dd>
    </dl>
    <div class="detail-section"><h3>申请状态</h3>
      <div class="row-inline" style="gap:8px;flex-wrap:wrap">
        <button class="btn sm" onclick="setStatus('${it.id}','applied');closeDrawer()">标记已申请</button>
        <button class="btn ghost sm" onclick="setStatus('${it.id}','interviewing')">面试中</button>
        <button class="btn ghost sm" onclick="setStatus('${it.id}','offer')">已录 Offer</button>
        <button class="btn danger sm" onclick="setStatus('${it.id}','rejected')">已拒绝</button>
        <button class="btn ghost sm" onclick="toggleFav('${it.id}');closeDrawer()">${state.fav.includes(it.id)?"取消收藏":"收藏"}</button>
      </div>
    </div>
    <div class="detail-section"><h3>官网 / 入口</h3><a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.url)}</a>
      <p class="note">费用与资格为公开信息基础上的区间估值，以官网最新公布为准；付费项目请核实主办资质、合同、签证与退款条款。</p>
    </div>
    <div class="detail-section"><h3>备注（本机保存）</h3><textarea id="drawerNote" placeholder="记录申请进度、联系人、截止日期…">${esc(app?.note||"")}</textarea>
      <div class="filter-actions"><button class="btn sm" onclick="saveNote('${it.id}')">保存备注</button></div>
    </div>`;
  $("#drawer").classList.add("open");$("#drawerMask").classList.add("open");
}
function saveNote(id){if(!state.apps[id])state.apps[id]={status:"applied",appliedAt:new Date().toISOString().slice(0,10)};state.apps[id].note=$("#drawerNote").value;save();toast("备注已保存")}
function closeDrawer(){$("#drawer").classList.remove("open");$("#drawerMask").classList.remove("open")}

/* ============ 智能匹配 ============ */
function prefillMatchFromProfile(){
  const p=state.profile;
  if(p.role)$("#mRole").value=p.role;
  if(p.age)$("#mAge").value=p.age;
  if(p.lang)$("#mLang").value=p.lang;
  if(p.budget)$("#mBudget").value=p.budget;
  if(p.dur)$("#mDur").value=p.dur;
  if(p.region)$("#mRegion").value=p.region;
  if(p.visa)$("#mVisa").value=p.visa;
}
function clearMatchForm(){["#mRole","#mAge","#mLang","#mBudget","#mDur","#mRegion","#mVisa","#mStay"].forEach(s=>$(s).value="");["#mFund","#mOnline","#mCamp","#mFree"].forEach(s=>$(s).checked=false);$("#matchList").innerHTML=""}
function scoreMatch(it){
  let score=60, reasons=[];
  const age=Number($("#mAge").value), dur=Number($("#mDur").value), budget=Number($("#mBudget").value);
  const role=$("#mRole").value, lang=$("#mLang").value, region=$("#mRegion").value, visa=$("#mVisa").value, stay=$("#mStay").value;
  if(age&&it.ageMin<=age){score+=8;reasons.push("年龄符合")}else if(age){score-=15}
  if(dur&&it.durMin<=dur){score+=8;reasons.push("时长可匹配")}else if(dur){score-=10}
  if(budget&&it.costMax<=budget){score+=10;reasons.push("预算内")}else if(budget){score-=20}
  if(lang&&langRank(it.lang)<=langRank(lang)){score+=6;reasons.push("语言达标")}
  if(region&&it.region===region){score+=10;reasons.push("目的地偏好")}
  if(visa&&it.visa===visa){score+=6}
  if(stay&&it.stay===stay){score+=4}
  if($("#mFund").checked&&it.fund){score+=10;reasons.push("含资助/补贴")}
  if($("#mOnline").checked&&it.online){score+=8}
  if($("#mCamp").checked&&it.camp){score+=8}
  if($("#mFree").checked&&it.costMax<=3000){score+=8}
  if(role==="在校中学生"&&it.ageMin<=17)score+=4;
  if(role==="已工作"&&it.cat.includes("NGO"))score+=3;
  return{score:Math.max(0,Math.min(99,score)),reasons};
}
function runMatch(){
  const scored=DATA.map(it=>{const s=scoreMatch(it);return{it,...s}}).sort((a,b)=>b.score-a.score);
  $("#matchList").innerHTML=scored.map(({it,score,reasons})=>`
    <div class="card">
      <div class="card-top"><div><div class="card-title">${esc(it.name)}</div><div class="tags"><span class="tag cat">${esc(it.cat)}</span>${it.fund?'<span class="tag fund">资助</span>':""}${it.online?'<span class="tag online">线上</span>':""}</div></div>
      <div style="text-align:right"><div class="match-pct">匹配度 ${score}%</div><div class="match-bar" style="width:120px"><i style="width:${score}%"></i></div></div></div>
      <div class="card-meta">
        <div>📍 <b>${esc(it.dest)}</b></div><div>⏱ <b>${durationLabel(it)}</b></div>
        <div>💰 <b class="${costClass(it)}">${costLabel(it)}</b></div><div>🛂 <b>${esc(it.visa)}</b></div>
      </div>
      <div class="card-desc">${reasons.length?"匹配点："+reasons.join("、"):"基础匹配，可放宽条件查看更多"}</div>
      <div class="card-foot"><button class="btn sm" onclick="openDrawer('${it.id}')">详情</button><button class="btn ghost sm" onclick="quickApply('${it.id}')">${state.apps[it.id]?statusLabel(state.apps[it.id].status):"加入申请"}</button></div>
    </div>`).join("");
}

/* ============ 预算测算 ============ */
function calcBudget(){
  const id=$("#bItem").value;const it=DATA.find(d=>d.id===id);
  const weeks=Number($("#bWeeks").value)||0, flight=Number($("#bFlight").value)||0, visa=Number($("#bVisaFee").value)||0, life=Number($("#bWeekLife").value)||0;
  if(!it){$("#budgetResult").innerHTML="请先选择项目";return}
  const projectLow=it.costMin, projectHigh=it.costMax;
  const lifeTotal=life*weeks;
  const low=projectLow+flight+visa+lifeTotal;
  const high=projectHigh+flight+visa+lifeTotal;
  const subsidy=it.fund?"项目含一定资助/补贴，可冲抵部分费用（具体金额以项目方为准）":"通常无额外资助";
  $("#budgetResult").innerHTML=`
    <table><tbody>
      <tr><th>项目费用估值</th><td>${yuan(projectLow)} – ${yuan(projectHigh)}</td></tr>
      <tr><th>往返机票</th><td>${yuan(flight)}</td></tr>
      <tr><th>签证 / 材料 / 保险</th><td>${yuan(visa)}</td></tr>
      <tr><th>生活费（${weeks} 周 × ${yuan(life)}/周）</th><td>${yuan(lifeTotal)}</td></tr>
      <tr><th>预估总预算</th><td><b class="${costClass({costMax:high})}">${yuan(low)} – ${yuan(high)}</b></td></tr>
      <tr><th>资助说明</th><td>${esc(subsidy)}</td></tr>
    </tbody></table>`;
}
function addCompare(id){if(!state.compare.includes(id)){state.compare.push(id);save();renderCompare();toast("已加入对比")}else toast("已在对比列表")}
function addCompareAll(){state.compare=DATA.slice(0,6).map(d=>d.id);save();renderCompare();toast("已添加前 6 个项目")}
function clearCompare(){state.compare=[];save();renderCompare()}
function removeCompare(id){state.compare=state.compare.filter(x=>x!==id);save();renderCompare()}
function renderCompare(){
  const tb=$("#compareTable tbody");
  if(!state.compare.length){tb.innerHTML=`<tr><td colspan="8" class="empty">暂未添加对比项目，去活动库点「+ 对比」</td></tr>`;return}
  tb.innerHTML=state.compare.map(id=>{const it=DATA.find(d=>d.id===id);if(!it)return"";
    return`<tr>
      <td><b>${esc(it.name)}</b></td><td>${esc(it.cat)}</td><td>${esc(it.dest)}</td>
      <td>${durationLabel(it)}</td><td class="${costClass(it)}">${costLabel(it)}</td>
      <td>${esc(it.stay)}</td><td>${it.fund?"✅ 有":"—"}</td>
      <td><button class="btn ghost sm" onclick="removeCompare('${it.id}')">移除</button></td></tr>`}).join("");
}

/* ============ 个人档案 ============ */
function saveProfile(){
  state.profile={name:$("#pName").value,role:$("#pRole").value,age:$("#pAge").value,lang:$("#pLang").value,budget:$("#pBudget").value,dur:$("#pDur").value,region:$("#pRegion").value,visa:$("#pVisa").value,bio:$("#pBio").value};
  save();toast("档案已保存到本机");
}
function loadProfileToMatch(){
  prefillMatchFromProfile();switchView("match");toast("已用档案填充匹配条件");
}
function fillProfileForm(){
  const p=state.profile;
  $("#pName").value=p.name||"";$("#pRole").value=p.role||"";$("#pAge").value=p.age||"";$("#pLang").value=p.lang||"";
  $("#pBudget").value=p.budget||"";$("#pDur").value=p.dur||"";$("#pRegion").value=p.region||"";$("#pVisa").value=p.visa||"";$("#pBio").value=p.bio||"";
}

/* ============ 申请看板 ============ */
function renderKanban(){
  const cols=[
    ["fav","☆ 收藏",state.fav],
    ["applied","📨 已申请",Object.keys(state.apps).filter(k=>state.apps[k].status==="applied")],
    ["interviewing","🎤 面试中",Object.keys(state.apps).filter(k=>state.apps[k].status==="interviewing")],
    ["offer","✅ 已录 Offer",Object.keys(state.apps).filter(k=>state.apps[k].status==="offer")],
    ["rejected","❌ 已拒绝",Object.keys(state.apps).filter(k=>state.apps[k].status==="rejected")]
  ];
  $("#kanban").innerHTML=cols.map(([key,title,ids])=>`
    <div class="col"><h3>${title}<span>${ids.length}</span></h3>
      ${ids.map(id=>{const it=DATA.find(d=>d.id===id);if(!it)return"";const app=state.apps[id];
        return`<div class="app-item">
          <div class="t">${esc(it.name)}</div>
          <div class="meta">${esc(it.dest)} · ${durationLabel(it)} · ${app?.appliedAt||""}</div>
          <div class="app-actions">
            <button class="btn ghost sm" onclick="openDrawer('${it.id}')">详情</button>
            ${key!=="applied"&&`<button class="btn ghost sm" onclick="setStatus('${it.id}','applied')">回到已申请</button>`}
            ${key!=="interviewing"&&`<button class="btn ghost sm" onclick="setStatus('${it.id}','interviewing')">面试中</button>`}
            ${key!=="offer"&&`<button class="btn ghost sm" onclick="setStatus('${it.id}','offer')">Offer</button>`}
            ${key!=="rejected"&&`<button class="btn ghost sm" onclick="setStatus('${it.id}','rejected')">拒绝</button>`}
            <button class="btn danger sm" onclick="setStatus('${it.id}','remove')">移除</button>
          </div></div>`}).join("")||`<div class="note">暂无</div>`}
    </div>`).join("");
}

/* ============ HR 模拟面试 ============ */
const BASE_QUESTIONS=[
  {q:"请做一个简单的自我介绍。",tip:"用 1–2 分钟：基本信息 + 与项目相关的经历/技能 + 你为什么想参加。"},
  {q:"你为什么选择这个项目？对目的地有什么了解？",tip:"结合项目使命与目的地文化准备，避免泛泛而谈；提前查当地风俗与注意事项。"},
  {q:"描述一次你团队合作 / 解决问题 / 照顾他人的经历。",tip:"用 STAR 结构：情境—任务—行动—结果，突出你的角色与可迁移能力。"},
  {q:"遇到文化冲突、高强度工作或孤独感时，你会如何应对？",tip:"展现适应力、沟通方式与心理准备，举一个过往应对困难的例子。"},
  {q:"你能投入多长时间？如何平衡学业/工作与项目？",tip:"对照项目时长与自身安排，说明时间可行性与联系人/背书。"}
];
function genMock(){
  const id=$("#iItem").value;const it=DATA.find(d=>d.id===id);
  const extra=[];
  if(it.cat.includes("义工")||it.cat.includes("环保")||it.cat.includes("动物"))extra.push({q:"你有没有相关的环保 / 动物保护 / 公益经历？能承受体力劳动和户外条件吗？",tip:"如实说明经验与身体准备，强调责任心与团队配合。"});
  if(it.cat.includes("Au Pair"))extra.push({q:"你照顾孩子的经验是什么？如何处理孩子哭闹或安全问题？",tip:"举例说明耐心、规则意识与应急处理，了解家庭规则与边界。"});
  if(it.cat.includes("MUN")||it.cat.includes("会议"))extra.push({q:"请用英语简要阐述你代表的立场。",tip:"准备议题背景、己方论点与折中方案，练习英语即兴表达。"});
  if(it.cat.includes("学术")||it.cat.includes("奖学金"))extra.push({q:"你的研究/学习计划是什么？回国后如何延续这个经历？",tip:"清晰说明学术目标、推荐人与后续规划，体现长期价值。"});
  if(it.online)extra.push({q:"远程协作中你如何保证按时交付与沟通效率？",tip:"说明工具使用、进度管理与主动汇报习惯。"});
  const qs=[...extra,...BASE_QUESTIONS];
  $("#mockResult").innerHTML=`<h3 style="margin:10px 0">${it?esc(it.name):"通用"} · 模拟面试题</h3>`+qs.map((x,i)=>`
    <div class="mock-question"><div class="q">${i+1}. ${esc(x.q)}</div><div class="tip">💡 ${esc(x.tip)}</div></div>`).join("");
}
function renderChecklist(){
  const items=["核对年龄、身份、语言、资金证明等资格","准备中英文简历 / 个人陈述","准备 2 位推荐人或联系方式","确认签证类型、材料与办理周期","了解项目食宿、保险、退款与退出条款","记录报名截止日期与面试安排","备份护照、证件照、成绩单等扫描件","准备一段英文自我介绍与常见问答"];
  $("#checklist").innerHTML=items.map((x,i)=>`<div class="progress-step"><span class="dot ${i===0?"cur":""}"></span><span>${esc(x)}</span></div>`).join("");
}

/* ============ 启动 ============ */
if (typeof EXTRA_DATA !== "undefined") DATA.push(...EXTRA_DATA);
load();initSelects();renderHome();fillProfileForm();renderChecklist();
