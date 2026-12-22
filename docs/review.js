'use strict';
const $=id=>document.getElementById(id);
const tabs={pending:'待审核',reports:'举报',public:'已公开',hidden:'已隐藏'};
let token='',tab='pending',offset=0,timer,sequence=0;
function expire(){
  clearTimeout(timer);
  if(token)timer=setTimeout(exit,900000);
}
function exit(){
  sequence++;token='';clearTimeout(timer);tab='pending';offset=0;
  $('desk').hidden=$('logout').hidden=true;
  $('login').hidden=false;$('signin').reset();$('search').reset();
  $('items').replaceChildren();$('message').textContent='';
}
window.addEventListener('pagehide',exit);
for(const event of ['pointerdown','keydown'])document.addEventListener(event,expire);
function element(tag,text,cls=''){
  const el=document.createElement(tag);el.textContent=text;el.className=cls;return el;
}
async function api(body){
  const response=await fetch('https://jiangnan-memorials.jiangnan-jiuyue.workers.dev/api/admin',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)
  });
  if(response.status===401){exit();throw Error('密钥无效，请重新登录。')}
  if(!response.ok)throw Error(response.status===409?'记录状态已变，请刷新。':'请求失败，请稍后重试。');
  return response.json();
}
function card(row){
  const item=element('article','');
  item.append(element('h2',row.name),element('small',row.dynasty+' · '+new Date(row.created*1000).toLocaleDateString('zh-CN')+' 登记 · '+(row.archive?'允许归档':'未授权归档')),element('p',row.bio));
  const reasons=JSON.parse(row.reasons);
  for(const reason of reasons)item.append(element('blockquote','举报理由　'+reason));
  const actions=element('div','','actions');
  function add(action,label,cls=''){
    const button=element('button',label,cls);
    button.onclick=async()=>{
      if(!confirm('确认对「'+row.name+'」执行「'+label+'」？'))return;
      button.disabled=true;
      try{
        await api({action,id:row.id,status:row.status,until:row.until});
        if(token)await load('已完成 · '+label);
      }catch(e){$('message').textContent=e.message;button.disabled=false}
    };
    actions.append(button);
  }
  if(row.status==='pending')add('approve','通过并公开','primary');
  if(row.status==='hidden')add('restore','恢复公开','primary');
  else add('hide',row.status==='pending'?'驳回并隐藏':'撤下碑文','danger');
  if(row.status==='public'&&reasons.length)add('dismiss','驳回举报');
  item.append(actions);return item;
}
async function load(message=''){
  const id=++sequence;
  $('message').textContent='读取中…';
  try{
    const data=await api({action:'list',tab,offset,q:$('q').value.trim()});
    if(id!==sequence)return;
    if(!data.items.length&&offset){offset-=10;return load(message)}
    $('login').hidden=true;$('desk').hidden=$('logout').hidden=false;
    const nav=document.querySelector('nav');nav.replaceChildren();
    for(const [key,title] of Object.entries(tabs)){
      const n=data.counts.find(r=>r.status===key)?.n||0;
      const b=element('button',title+'  '+n);b.setAttribute('aria-pressed',String(tab===key));
      b.onclick=()=>{tab=key;offset=0;$('q').value='';load()};nav.append(b);
    }
    $('items').replaceChildren(...data.items.slice(0,10).map(card));
    if(!data.items.length){const e=element('p','暂无'+tabs[tab]+'记录');e.id='empty';$('items').append(e)}
    $('prev').disabled=!offset;$('next').disabled=data.items.length<=10;
    $('page').textContent='第 '+(offset/10+1)+' 页';$('message').textContent=message;
  }catch(e){if(id===sequence||!token)$('message').textContent=e.message}
}
function login(value){
  $('signin').reset();
  if(!/^[a-f0-9]{64}$/.test(value.trim())){$('message').textContent='请选择正确的密钥文件。';return}
  token=value.trim();expire();load();
}
$('choose').onclick=()=>$('file').click();
$('file').onchange=async()=>{const f=$('file').files[0];if(f&&f.size<256)login(await f.text())};
$('signin').onsubmit=e=>{e.preventDefault();login($('key').value)};
$('search').onsubmit=e=>{e.preventDefault();offset=0;load()};
$('refresh').onclick=()=>load();
$('prev').onclick=()=>{offset-=10;load()};
$('next').onclick=()=>{offset+=10;load()};
$('logout').onclick=exit;
