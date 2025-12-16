// ==== Supabase Setup ====
const supabaseUrl = 'https://pcnhhgurbmskmbivmdhl.supabase.co';
const supabaseKey = 'sb_publishable_zLPazDd7LIo7pVmgDzXXHA_JSEk_J2V';
const supabase = supabase.createClient(supabaseUrl, supabaseKey);

// ==== Session Name Handling ====
let username = '';
const nameModal = document.getElementById('nameModal');
async function checkKick(name){
  const { data } = await supabase.from('kicked_users').select().eq('name',name).gte('expires_at', new Date().toISOString());
  return data.length > 0;
}

document.getElementById('nameSubmit').onclick = async () => {
  const input = document.getElementById('usernameInput').value.trim();
  if(!input) return;
  const kicked = await checkKick(input);
  if(kicked){
    alert("You are temporarily kicked from the app.");
    return;
  }
  username = input;
  nameModal.style.display = 'none';
  document.getElementById('app').style.display = 'block';
  loadMessages();
  loadBottles();
  loadPolls();
};

// ==== Admin Setup ====
const adminPassword = 'supersecret123';
let isAdmin = false;

document.getElementById('adminBtn').onclick = () => {
  const pwd = prompt("Enter Admin Password:");
  if(pwd === adminPassword){
    isAdmin = true;
    alert("Admin unlocked!");
    document.getElementById('adminPanel').style.display='block';
    showAdminControls();
  } else {
    alert("Wrong password!");
  }
};

// ==== Censoring ====
let bannedWords = ["badword1","badword2","curse"];
function censor(text){
  bannedWords.forEach(word=>{
    const regex = new RegExp(word,'gi');
    text = text.replace(regex,'****');
  });
  return text;
}

// ==== Admin Functions ====
async function addBannedWord(word){
  if(!isAdmin) return;
  await supabase.from('banned_words').insert({word,added_by:'admin'});
  bannedWords.push(word);
}

async function removeBannedWord(word){
  if(!isAdmin) return;
  await supabase.from('banned_words').delete().eq('word',word);
  bannedWords = bannedWords.filter(w=>w!==word);
}

document.getElementById('addWordBtn').onclick = () => {
  const word = document.getElementById('newBannedWord').value.trim();
  if(word) addBannedWord(word);
  document.getElementById('newBannedWord').value='';
}

document.getElementById('removeWordBtn').onclick = () => {
  const word = document.getElementById('removeBannedWordInput').value.trim();
  if(word) removeBannedWord(word);
  document.getElementById('removeBannedWordInput').value='';
}

// Kick user
document.getElementById('kickUserBtn').onclick = async () => {
  const name = document.getElementById('kickUserName').value.trim();
  const minutes = parseInt(document.getElementById('kickDuration').value);
  const reason = document.getElementById('kickReason').value.trim();
  if(!name || !minutes) return;
  const expires_at = new Date(Date.now() + minutes*60000).toISOString();
  await supabase.from('kicked_users').insert({name,expires_at,reason});
  alert(`${name} has been kicked for ${minutes} minutes.`);
  document.getElementById('kickUserName').value='';
  document.getElementById('kickDuration').value='';
  document.getElementById('kickReason').value='';
};

// ==== Load Functions with Admin Delete Buttons ====
function addAdminDeleteButton(el,table){
  if(el.querySelector('.adminDel')) return;
  const btn = document.createElement('button');
  btn.textContent='❌';
  btn.className='adminDel';
  btn.style.marginLeft='10px';
  btn.onclick = async ()=>{
    const id = el.dataset.id;
    await supabase.from(table).delete().eq('id',id);
    el.remove();
  };
  el.appendChild(btn);
}

function showAdminControls(){
  ['messages','bottles','polls'].forEach(sec=>{
    [...document.getElementById(sec).children].forEach(el=>{
      addAdminDeleteButton(el,sec);
    });
  });
}

// ==== Messages ====
async function loadMessages(){
  const { data } = await supabase.from('messages').select().order('created_at',{ascending:true});
  const container = document.getElementById('messages');
  container.innerHTML='';
  data.forEach(msg=>{
    const div = document.createElement('div');
    div.className='message fade-in';
    div.dataset.id=msg.id;
    div.textContent=`${msg.name}: ${msg.content}`;
    if(isAdmin) addAdminDeleteButton(div,'messages');
    container.appendChild(div);
  });
}

// ==== Bottles ====
async function loadBottles(){
  const { data } = await supabase.from('bottles').select().order('created_at',{ascending:false});
  const container = document.getElementById('bottles');
  container.innerHTML='';
  data.forEach(b=>{
    const div = document.createElement('div');
    div.className='bottle fade-in';
    div.dataset.id=b.id;
    div.textContent=`${b.name}: ${b.content}`;
    if(isAdmin) addAdminDeleteButton(div,'bottles');
    container.appendChild(div);
  });
}

// ==== Polls ====
async function loadPolls(){
  const { data } = await supabase.from('polls').select().order('created_at',{ascending:false});
  const container = document.getElementById('polls');
  container.innerHTML='';
  data.forEach(p=>{
    const div = document.createElement('div');
    div.className='poll fade-in';
    div.dataset.id=p.id;
    div.innerHTML=`<strong>${p.name}:</strong> ${p.question}<br>`+
      p.options.map((o,i)=>`<button onclick="vote('${p.id}',${i})">${o.text} (${o.votes})</button>`).join(' ');
    if(isAdmin) addAdminDeleteButton(div,'polls');
    container.appendChild(div);
  });
}

// Voting
async function vote(pollId,index){
  const { data } = await supabase.from('polls').select().eq('id',pollId).single();
  let options = data.options;
  options[index].votes +=1;
  await supabase.from('polls').update({options}).eq('id',pollId);
  loadPolls();
}

// ==== Send Messages / Bottles ====
document.getElementById('sendMsg').onclick = async () => {
  let text = document.getElementById('chatInput').value.trim();
  if(!text) return;
  text = censor(text);
  await supabase.from('messages').insert({name:username,content:text});
  document.getElementById('chatInput').value='';
  loadMessages();
};

document.getElementById('sendBottle').onclick = async () => {
  let text = document.getElementById('bottleInput').value.trim();
  if(!text) return;
  text = censor(text);
  const expireAt = new Date(Date.now()+5*60000).toISOString(); // 5 min expiry
  await supabase.from('bottles').insert({name:username,content:text,expire_at:expireAt});
  document.getElementById('bottleInput').value='';
  loadBottles();
};

// ==== Polls ====
document.getElementById('createPoll').onclick = async () => {
  let question = document.getElementById('pollQuestion').value.trim();
  let options = document.getElementById('pollOptions').value.trim().split(',').map(o=>({text:o.trim(),votes:0}));
  if(!question || options.length<2) return;
  question = censor(question);
  await supabase.from('polls').insert({name:username,question,options});
  document.getElementById('pollQuestion').value='';
  document.getElementById('pollOptions').value='';
  loadPolls();
};

// ==== Auto Refresh every 5s ====
setInterval(()=>{loadMessages(); loadBottles(); loadPolls();},5000);
