// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · R14 first-party questions and checked-in participant survey.
import {escapeHTML as esc} from './core.mjs';
const id=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
export function publicEventForm(value){if(!value||!Number.isInteger(value.revision)||value.revision<1||!Array.isArray(value.questions)||value.questions.length>30)throw Object.assign(new Error('form'),{code:'form_unavailable'});const seen=new Set(),questions=[];for(const q of value.questions){if(!id(q.id)||seen.has(q.id)||typeof q.label!=='string'||[...q.label].length>180||!['text','textarea','choice','boolean'].includes(q.type)||typeof q.required!=='boolean')throw Object.assign(new Error('form'),{code:'form_unavailable'});seen.add(q.id);const item={id:q.id,label:q.label,type:q.type,required:q.required};if(['text','textarea'].includes(q.type)){if(!Number.isInteger(q.maxLength)||q.maxLength<1||q.maxLength>2000)throw Object.assign(new Error('form'),{code:'form_unavailable'});item.maxLength=q.maxLength;}if(q.type==='choice'){if(!Array.isArray(q.options)||q.options.length<2||q.options.length>20||new Set(q.options.map(o=>o.id)).size!==q.options.length||q.options.some(o=>!id(o.id)||typeof o.label!=='string'))throw Object.assign(new Error('form'),{code:'form_unavailable'});item.options=q.options.map(o=>({id:o.id,label:o.label}));}questions.push(item);}return {revision:value.revision,questions};}
// [codex] Drafts stay in this page only. A changed question must not inherit a different answer.
function questionDraft(controls){
 const draft=new Map();
 for(const [q,field] of controls){
  if(!field.value)continue;
  const option=q.options?.find(o=>o.id===field.value);
  draft.set(q.id,{type:q.type,label:q.label,value:field.value,optionLabel:option?.label});
 }
 return draft;
}
function restoreQuestions(controls,draft){
 let restored=0;
 for(const [q,field] of controls){
  const old=draft.get(q.id);
  if(!old||old.type!==q.type||old.label!==q.label)continue;
  if(q.type==='choice'&&!q.options.some(o=>o.id===old.value&&o.label===old.optionLabel))continue;
  if(q.type==='boolean'&&!['true','false'].includes(old.value))continue;
  if(q.maxLength&&[...old.value].length>q.maxLength)continue;
  field.value=old.value;restored++;
 }
 return restored===draft.size;
}
export function renderEventQuestions(host,value,prefix='event-question'){const form=publicEventForm(value);host.innerHTML=form.questions.map(q=>{const controlId=`${prefix}-${q.id}`,attributes=`id="${esc(controlId)}" name="${esc(controlId)}" ${q.required?'required':''}`;let control;if(q.type==='text')control=`<input type="text" ${attributes} maxlength="${q.maxLength}" autocomplete="off">`;else if(q.type==='textarea')control=`<textarea ${attributes} maxlength="${q.maxLength}" rows="3"></textarea>`;else control=`<select ${attributes}><option value="">Seçiniz</option>${q.type==='boolean'?'<option value="true">Evet</option><option value="false">Hayır</option>':q.options.map(o=>`<option value="${esc(o.id)}">${esc(o.label)}</option>`).join('')}</select>`;return `<div class="event-question"><label for="${esc(controlId)}">${esc(q.label)}${q.required?' <span aria-hidden="true">*</span>':''}</label>${control}</div>`;}).join('');const controls=form.questions.map(q=>[q,host.querySelector('#'+prefix+'-'+q.id)]);
 for(const [question,field] of controls){
  if(!question.required)continue;
  const help=host.ownerDocument.createElement('small');help.id=field.id+'-help';help.hidden=true;
  field.parentElement.append(help);field.setAttribute('aria-describedby',help.id);
  const clear=()=>{field.setCustomValidity('');field.removeAttribute('aria-invalid');help.hidden=true;};
  field.addEventListener('invalid',()=>{if(!field.value.trim()){field.setAttribute('aria-invalid','true');help.textContent=question.label+' alanını yanıtla.';help.hidden=false;}});
  field.addEventListener('input',clear);field.addEventListener('change',clear);
 }
 return {draft:()=>questionDraft(controls),restore:draft=>restoreQuestions(controls,draft),validate(){return controls.every(([q,field])=>{
  if(q.required&&!field.value.trim())field.setCustomValidity(q.label+' alanını yanıtla.');
  if(field.reportValidity())return true;
  field.focus();return false;
 });},read(){const answers={};for(const [q,element]of controls){const value=String(element.value||'').trim();if(!value){if(q.required)throw Object.assign(new Error('required'),{code:'form_answer_required'});continue;}if(q.type==='boolean'){if(!['true','false'].includes(value))throw Object.assign(new Error('invalid'),{code:'invalid_form_answers'});answers[q.id]=value==='true';}else if(q.type==='choice'){if(!q.options.some(o=>o.id===value))throw Object.assign(new Error('invalid'),{code:'invalid_form_answers'});answers[q.id]=value;}else{if([...value].length>q.maxLength)throw Object.assign(new Error('invalid'),{code:'invalid_form_answers'});answers[q.id]=value;}}return {formRevision:form.revision,answers};}};}
export async function setupEventQuestions({document,host=document.querySelector('#event-questions'),preview,request,eventSlug,active=()=>true}){
 const empty={validate:()=>true,read:()=>({})};
 if(!host){
  if(preview)return empty;
  throw Object.assign(new Error('form host'),{code:'form_unavailable'});
 }
 if(preview){host.innerHTML='';host.hidden=true;return empty;}
 if(typeof eventSlug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(eventSlug))throw Object.assign(new Error('event'),{code:'form_unavailable'});
 let data;
 try{data=await request('event-forms/'+encodeURIComponent(eventSlug));}
 catch{throw Object.assign(new Error('form service'),{code:'form_unavailable'});}
 if(!active())return empty;
 const form=data.form===null?null:publicEventForm(data.form);
 if(!form?.questions.length){
  host.innerHTML='';host.hidden=true;
  return form?{validate:()=>true,read:()=>({formRevision:form.revision,answers:{}})}:empty;
 }
 host.hidden=false;
 host.innerHTML='<h3>Etkinliğe özel sorular</h3><p class="event-form-note">Yanıtların yalnız başvurun için saklanır; herkese açık yayımlanmaz.</p><div id="event-question-fields"></div>';
 return renderEventQuestions(host.querySelector('#event-question-fields'),form);
}
const surveyVersions=new WeakMap();
const messages={survey_participation_required:'Anket, etkinliğe giriş kaydı doğrulanan katılımcılara açılır.',survey_already_answered:'Bu bilet için anket yanıtı daha önce alındı.',survey_unavailable:'Bu etkinlik için açık anket bulunmuyor.',form_revision_conflict:'Anket soruları güncellendi. Sayfayı yenileyerek güncel formu açabilirsin.',form_answer_required:'Lütfen zorunlu soruları yanıtla.',invalid_form_answers:'Yanıtlarını kontrol ederek yeniden dene.',rate_limited:'Çok sık deneme yapıldı. Biraz bekleyip yeniden dene.'};
export async function setupTicketSurvey({document,preview,request,session,token,crypto=globalThis.crypto}){const host=document.querySelector('#ticket-survey');if(!host)return null;const generation=(surveyVersions.get(host)||0)+1;surveyVersions.set(host,generation);const active=()=>surveyVersions.get(host)===generation;host.innerHTML='';host.hidden=true;if(preview||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return null;let busy=false,done=false,payload=null,controller=null;async function call(route,body){await session();if(!active())throw Object.assign(new Error('stale'),{code:'survey_stale'});try{return await request(route,body);}catch(error){if(['request_verification','csrf_invalid','invalid_csrf'].includes(error.code)){await session();if(!active())throw Object.assign(new Error('stale'),{code:'survey_stale'});return request(route,body);}throw error;}}
 let data;try{data=await call('event-surveys/prepare',{token});}catch(error){if(!active()||error.code==='survey_participation_required')return null;host.hidden=false;host.innerHTML='<p class="event-survey-status">Anket bağlantısı şu anda kurulamıyor. Daha sonra yeniden deneyebilirsin.</p>';return null;}if(!active())return null;if(data.completed){host.hidden=false;host.innerHTML='<h2>Görüşün bize ulaştı.</h2><p>Bu biletin anket yanıtı daha önce kaydedildi. Teşekkür ederiz.</p>';return null;}if(data.survey===null)return null;let schema;try{schema=publicEventForm(data.survey);}catch{return null;}host.hidden=false;host.innerHTML='<h2>Etkinliği birlikte değerlendirelim.</h2><p>Yanıtların özel olarak saklanır. Ekip yalnız toplu sonuçları görür; bu form herkese açık yorum oluşturmaz.</p><form id="event-survey-form"><fieldset id="event-survey-fields"><legend class="visually-hidden">Etkinlik değerlendirmesi</legend><div id="event-survey-questions"></div><button type="submit" class="button">Değerlendirmeyi gönder</button></fieldset></form><p id="event-survey-status" role="status" tabindex="-1"></p><button id="event-survey-retry" type="button" class="button button-secondary" hidden>Aynı yanıtı yeniden gönder</button>';controller=renderEventQuestions(host.querySelector('#event-survey-questions'),schema,'survey-question');const fields=host.querySelector('#event-survey-fields'),status=host.querySelector('#event-survey-status'),retry=host.querySelector('#event-survey-retry');
 async function submit(){if(preview||busy||done||!payload||!active())return;busy=true;fields.disabled=true;retry.hidden=true;status.textContent='Yanıtın kaydediliyor…';try{const result=await call('event-surveys/submit',payload);if(!active())return;if(result.status!=='received'||typeof result.reference!=='string')throw new Error('invalid response');done=true;payload=null;fields.hidden=true;status.textContent='Değerlendirmen alındı. Teşekkür ederiz. Referans: '+result.reference;}catch(error){if(!active())return;status.textContent=messages[error.code]||'Bağlantı tamamlanamadı. Aynı yanıtı güvenle yeniden deneyebilirsin.';if(!error.status||error.status===408||error.status>=500)retry.hidden=false;else if(!['survey_participation_required','survey_already_answered','survey_unavailable','form_revision_conflict'].includes(error.code)){fields.disabled=false;payload=null;}}finally{busy=false;if(active())status.focus();}}
 host.querySelector('#event-survey-form').addEventListener('submit',event=>{event.preventDefault();if(!active()||busy||done||fields.disabled||!controller.validate())return;try{const values=controller.read(),requestId=crypto?.randomUUID?.();if(!requestId)throw new Error('secure random unavailable');payload={token,revision:values.formRevision,answers:values.answers,requestId};void submit();}catch(error){status.textContent=messages[error.code]||'Yanıtlarını kontrol ederek yeniden dene.';}});retry.addEventListener('click',()=>void submit());return {read:controller.read};}
