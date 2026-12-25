'use strict';
const $=id=>document.getElementById(id);
const tabs={pending:'待审核',revisions:'更新申请',history:'历史人物',reports:'举报',public:'已公开',hidden:'已隐藏'};
let token='',tab='pending',offset=0,timer,sequence=0;
function expire(){
  clearTimeout(timer);
  if(token)timer=setTimeout(exit,900000);
}
function exit(){
  $('editor').close();$('edit').reset();editing=null;sequence++;token='';clearTimeout(timer);tab='pending';offset=0;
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
  const response=await fetch('https://tenddscixirtenjhqkpl.supabase.co/rest/v1/rpc/directory',{
    method:'POST',headers:{apikey:'sb_publishable_vMGBY3cNUBe6Gk__NIylHQ_fNGmba3j','Content-Type':'application/json'},
    body:JSON.stringify({route:'admin',payload:{...body,key:token}}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)
  });
  if(response.status===401){exit();throw Error('密钥无效，请重新登录。')}
  if(!response.ok)throw Error(response.status===409?'记录状态已变，请刷新。':'请求失败，请稍后重试。');
  return response.json();
}
function card(row){
  const item=element('article','');
  if(tab==='revisions'){
    const pair=element('div','','compare');
    const before=JSON.parse(row.original);
    const after=[row.name,row.dynasty,row.role,row.bio,row.birth,row.death];
    pair.append(element('p',['原资料',...before].join('\n')),element('p',['申请更新',...after].join('\n')));
    item.append(element('h2',row.name),pair,element('small','仅更新资料，不改变公开状态。通过后暂停此条的后续归档。'));
    const actions=element('div','','actions');
    for(const [action,label] of [['acceptRevision','通过更新'],['rejectRevision','驳回更新']]){
      const b=element('button',label,action==='acceptRevision'?'primary':'danger');
      b.onclick=async()=>{
        if(!confirm(label+'？'))return;
        try{await api({action,id:row.id,previous:JSON.stringify([...after,row.original])});await load('已处理')}
        catch(e){$('message').textContent=e.message}
      };
      actions.append(b);
    }
    item.append(actions);return item;
  }
  item.append(element('small',row.role+' · 宅院 '+row.house_level+' 级 · 主人 '+row.owner_level+' 级'));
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
  const edit=element('button','编辑');edit.onclick=()=>openEditor(row);actions.append(edit);
  if(row.status==='pending')add('approve','通过并公开','primary');
  if(row.status==='hidden')add('restore','恢复公开','primary');
  else if(tab!=='history')add('hide',row.status==='pending'?'驳回并隐藏':'撤下碑文','danger');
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
let editing=null;
const fields=['name','dynasty','role','bio','house_level','owner_level','birth','death'];
function openEditor(row){
  editing=row;
  $('editTitle').textContent=row?'编辑故人':'新增故人';
  $('publishRow').hidden=!!row;
  $('publish').checked=false;
  $('editError').textContent='';
  const values=row||{name:'',role:'故人',dynasty:'',bio:'',house_level:1,owner_level:1};
  for(const key of fields)$('edit').elements.namedItem(key).value=values[key]??'';
  if(/^(生卒年未填|(?:公元前)?(?:[0-9]+|？)年(?:[0-9]+月)? — (?:公元前)?(?:[0-9]+|？)年(?:[0-9]+月)?)$/.test(values.dynasty))
    $('edit').elements.namedItem('dynasty').value='';
  $('editor').showModal();
}
$('new').onclick=()=>openEditor(null);
$('cancel').onclick=()=>$('editor').close();
$('edit').onsubmit=async e=>{
  e.preventDefault();
  const row=editing;
  const values=Object.fromEntries(fields.map(k=>{
    const field=$('edit').elements.namedItem(k);
    return [k,field.type==='number'?field.valueAsNumber:field.value.trim()];
  }));
  if(!values.name||values.name==='阿绫'||/[|<>\p{C}]/u.test(values.name)){
    $('editError').textContent='请填写有效姓名，阿绫为主线保留名称。';return;
  }
  const status=row?row.status:$('publish').checked?'public':'pending';
  if(status==='public'&&!confirm('保存后将立即公开，确认已获得授权？'))return;
  $('save').disabled=true;
  try{
    await api({action:row?'edit':'create',id:row?.id,status,values,previous:row&&JSON.stringify(fields.map(k=>row[k]))});
    $('editor').close();
    if(!row){tab=status;offset=0;$('q').value=''}
    await load('保存成功');
  }catch(err){$('editError').textContent=err.message}
  finally{$('save').disabled=false}
};
