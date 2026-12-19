import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import multer from 'multer';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import mammoth from 'mammoth';
import readXlsxFile from 'read-excel-file/node';
import AdmZip from 'adm-zip';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { getStore, updateStore } from './store.js';
const app=express(); const PORT=Number(process.env.PORT||5003); const here=path.dirname(fileURLToPath(import.meta.url));
app.use(helmet({crossOriginResourcePolicy:{policy:'cross-origin'}}));
app.use(cors({origin:(origin,cb)=>{const allowed=(process.env.FRONTEND_ORIGIN||'http://localhost:5500').split(','); if(!origin||allowed.includes(origin)||/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return cb(null,true); cb(new Error('Origin not allowed'));}}));
app.use(express.json({limit:'2mb'})); app.use(morgan('dev'));
const upload=multer({dest:path.join(here,'../uploads'),limits:{fileSize:Number(process.env.MAX_UPLOAD_MB||15)*1024*1024},fileFilter:(req,file,cb)=>{const ok=/\.(pdf|txt|md|docx|pptx|xlsx|csv|png|jpe?g|webp|mp3|wav|m4a|webm|mp4)$/i.test(file.originalname); cb(ok?null:new Error('Unsupported file type'),ok);}});
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const cleanTopic=t=>({...t, id:`${t.profile_id}_${t.subject}_${t.chapter_order}_${t.topic_order}`.replace(/[^a-zA-Z0-9_-]/g,'_')});
const grouped=s=>{const map=new Map(); for(const raw of s.topics){const t=cleanTopic(raw); const key=t.subject; if(!map.has(key)) map.set(key,{id:key.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name:key,folder:t.folder,type:t.subject_type,topics:[],chapters:[]}); const sub=map.get(key); sub.topics.push(t); if(!sub.chapters.includes(t.chapter)) sub.chapters.push(t.chapter);} return [...map.values()].map(x=>({...x,topicCount:x.topics.length,completed:x.topics.filter(t=>t.learning_status==='completed').length,progress:x.topics.length?Math.round(x.topics.reduce((a,t)=>a+Number(t.progress_percent||0),0)/x.topics.length):0}));};
app.get('/api/health',asyncRoute(async(req,res)=>res.json({ok:true,service:'VisionIQ API',timestamp:new Date().toISOString(),aiConfigured:Boolean(process.env.GEMINI_API_KEY)})));
app.get('/api/demo/profiles',asyncRoute(async(req,res)=>{const s=await getStore();res.json([{...s.profile,subjectCount:grouped(s).length,topicCount:s.topics.length}]);}));
app.post('/api/demo/select',asyncRoute(async(req,res)=>{const s=await getStore(); if(req.body.profileId!=='profile_001') return res.status(404).json({error:'Demo profile not found'}); res.json({selected:true,profile:s.profile});}));
app.get('/api/profile',asyncRoute(async(req,res)=>res.json((await getStore()).profile)));
app.patch('/api/profile',asyncRoute(async(req,res)=>{const p=await updateStore(s=>{s.profile={...s.profile,...req.body,id:'profile_001'};return s.profile;});res.json(p);}));
app.get('/api/dashboard',asyncRoute(async(req,res)=>{const s=await getStore(),subs=grouped(s),topics=s.topics;res.json({profile:s.profile,subjects:subs,stats:{subjects:subs.length,totalTopics:topics.length,completed:topics.filter(t=>t.learning_status==='completed').length,inProgress:topics.filter(t=>t.learning_status==='in_progress').length,notStarted:topics.filter(t=>t.learning_status==='not_started').length,overallProgress:topics.length?Math.round(topics.reduce((a,t)=>a+Number(t.progress_percent||0),0)/topics.length):0},recent:topics.filter(t=>t.learning_status!=='not_started').slice(0,8)});}));
app.get('/api/subjects',asyncRoute(async(req,res)=>{const s=await getStore();res.json(grouped(s).map(({topics,...sub})=>sub));}));
app.get('/api/subjects/:id',asyncRoute(async(req,res)=>{const s=await getStore(),sub=grouped(s).find(x=>x.id===req.params.id||x.name.toLowerCase()===decodeURIComponent(req.params.id).toLowerCase());if(!sub)return res.status(404).json({error:'Subject not found'});res.json(sub);}));
app.get('/api/topics',asyncRoute(async(req,res)=>{const s=await getStore();let rows=s.topics.map(cleanTopic);if(req.query.subject) rows=rows.filter(t=>t.subject.toLowerCase()===String(req.query.subject).toLowerCase());if(req.query.status) rows=rows.filter(t=>t.learning_status===req.query.status);res.json(rows);}));
app.patch('/api/topics/:id',asyncRoute(async(req,res)=>{const allowed=['learning_status','progress_percent','notes','explanation','priority','last_studied','completion_note'];const result=await updateStore(s=>{const t=s.topics.map(cleanTopic).find(x=>x.id===req.params.id);if(!t)return null;const raw=s.topics.find(x=>cleanTopic(x).id===req.params.id);for(const k of allowed) if(req.body[k]!==undefined) raw[k]=req.body[k];if(req.body.learning_status==='completed'){raw.progress_percent=100;raw.last_studied=new Date().toISOString().slice(0,10);}if(req.body.learning_status==='in_progress'&&Number(raw.progress_percent)===0)raw.progress_percent=1;return cleanTopic(raw);});if(!result)return res.status(404).json({error:'Topic not found'});res.json(result);}));
app.get('/api/flashcards',asyncRoute(async(req,res)=>{const s=await getStore();const out=[];for(const raw of s.topics){const t=cleanTopic(raw);if(req.query.subject&&t.subject.toLowerCase()!==String(req.query.subject).toLowerCase())continue;for(let i=1;i<=2;i++){const q=raw[`flashcard_${i}_front`],a=raw[`flashcard_${i}_back`];if(q&&a)out.push({id:`${t.id}_fc${i}`,subject:t.subject,chapter:t.chapter,topic:t.topic,front:q,back:a});}}res.json(out);}));
app.post('/api/revisions',asyncRoute(async(req,res)=>{const item={id:randomUUID(),topicId:req.body.topicId||null,title:req.body.title||'Revision session',scheduledAt:req.body.scheduledAt||new Date().toISOString(),status:'scheduled',createdAt:new Date().toISOString()};await updateStore(s=>s.revisions.push(item));res.status(201).json(item);}));
app.get('/api/revisions',asyncRoute(async(req,res)=>res.json((await getStore()).revisions)));
app.patch('/api/revisions/:id',asyncRoute(async(req,res)=>{const item=await updateStore(s=>{const x=s.revisions.find(x=>x.id===req.params.id);if(x)x.status=req.body.status||'completed';return x;});if(!item)return res.status(404).json({error:'Revision not found'});res.json(item);}));
app.post('/api/sessions',asyncRoute(async(req,res)=>{const item={id:randomUUID(),type:req.body.type||'practice',score:Number(req.body.score||0),total:Number(req.body.total||0),durationSeconds:Number(req.body.durationSeconds||0),subject:req.body.subject||null,createdAt:new Date().toISOString()};await updateStore(s=>s.sessions.push(item));res.status(201).json(item);}));
app.get('/api/analytics',asyncRoute(async(req,res)=>{const s=await getStore(),topics=s.topics;res.json({progress:topics.map(t=>({subject:t.subject,topic:t.topic,status:t.learning_status,progress:Number(t.progress_percent||0)})),sessions:s.sessions,revisions:s.revisions,summary:{completed:topics.filter(t=>t.learning_status==='completed').length,inProgress:topics.filter(t=>t.learning_status==='in_progress').length,total:topics.length,practiceSessions:s.sessions.length}});}));
app.post('/api/ai/summary',asyncRoute(async(req,res)=>{if(!process.env.GEMINI_API_KEY)return res.status(503).json({error:'AI is not configured. Add GEMINI_API_KEY to backend/.env.'});const {text,level='student',format='structured'}=req.body;if(!text||typeof text!=='string'||text.length>50000)return res.status(400).json({error:'Provide document text (maximum 50,000 characters).'});const prompt=`You are VisionIQ, a careful study assistant. Create a ${format} study summary for a ${level}. Include key concepts, simple explanations, a step-by-step learning flow, 5 recall flashcards and 5 practice questions. Do not invent facts beyond the source; flag uncertainty.\n\nSOURCE:\n${text}`;const model=process.env.GEMINI_MODEL||'gemini-2.5-flash';const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.35,maxOutputTokens:5000}})});const data=await r.json();if(!r.ok)return res.status(502).json({error:data.error?.message||'AI provider request failed'});res.json({summary:data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('\n')||'',model});}));
// Universal document/audio material analysis for VisionIQ.
function xmlText(xml){return xml.replace(/<a:br\s*\/?\s*>/g,'\n').replace(/<\/a:p>/g,'\n').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();}
async function extractMaterial(file){
  const ext=path.extname(file.originalname).toLowerCase();
  if(['.txt','.md','.csv'].includes(ext)) return {text:await fs.readFile(file.path,'utf8'),kind:'document'};
  if(ext==='.pdf') { const b=await fs.readFile(file.path); const out=await pdfParse(b); return {text:out.text||'',kind:'document',pageCount:out.numpages}; }
  if(ext==='.docx') { const out=await mammoth.extractRawText({path:file.path}); return {text:out.value,kind:'document'}; }
  if(ext==='.xlsx') { const rows=await readXlsxFile(file.path); const text=rows.map(row=>row.map(value=>String(value??'')).join(',')).join('\n'); return {text,kind:'document'}; }
  if(ext==='.pptx') { const zip=new AdmZip(file.path); const slides=zip.getEntries().filter(e=>/^ppt\/slides\/slide\d+\.xml$/.test(e.entryName)).sort((a,b)=>Number(a.entryName.match(/slide(\d+)/)[1])-Number(b.entryName.match(/slide(\d+)/)[1])); const text=slides.map((e,i)=>`SLIDE ${i+1}: ${xmlText(e.getData().toString('utf8'))}`).join('\n\n'); return {text,kind:'document'}; }
  if(['.png','.jpg','.jpeg','.webp'].includes(ext)) return {kind:'image',mimeType:file.mimetype};
  if(['.mp3','.wav','.m4a','.webm','.mp4'].includes(ext)) return {kind:'audio',mimeType:file.mimetype||'audio/mpeg'};
  throw new Error('Unsupported file type. Upload PDF, DOCX, PPTX, XLSX, CSV, TXT, MD, PNG, JPG, MP3, WAV, M4A, WEBM or MP4.');
}
app.post('/api/materials/analyze',upload.single('file'),asyncRoute(async(req,res)=>{
  if(!req.file)return res.status(400).json({error:'Choose a file first.'});
  try {
    if(!process.env.GEMINI_API_KEY)return res.status(503).json({error:'AI is not configured. Add GEMINI_API_KEY to backend/.env.'});
    const extracted=await extractMaterial(req.file);
    const isAudio=extracted.kind==='audio';
    const prompt=isAudio
      ? `You are VisionIQ, an educational transcription and study assistant. Transcribe this lecture recording into timestamped segments (use approximate mm:ss timestamps and do not invent speech). Then create a concise summary, detailed notes, important topics, key definitions, a step-by-step learning flow, 8 flashcards and 8 practice questions with answers and explanations. Return ONLY valid JSON with keys transcript (array of {timestamp,text}), conciseSummary, detailedNotes, importantTopics (array), keyDefinitions (array of {term,definition}), learningFlow (array), flashcards (array of {front,back}), practiceQuestions (array of {question,options,answerIndex,explanation}). If timing cannot be determined, mark timestamps approximate.`
      : `You are VisionIQ, an educational document understanding assistant. Read the supplied study material and create a concise summary, detailed notes, important topics, key definitions, a step-by-step learning flow, 8 flashcards and 8 practice questions with answers and explanations. Preserve technical accuracy, formulas and important qualifications. Do not invent information absent from the source. Return ONLY valid JSON with keys transcript (empty array), conciseSummary, detailedNotes, importantTopics (array), keyDefinitions (array of {term,definition}), learningFlow (array), flashcards (array of {front,back}), practiceQuestions (array of {question,options,answerIndex,explanation}).`;
    const parts=[{text:prompt}];
    if(extracted.kind==='image'||isAudio){const bytes=await fs.readFile(req.file.path);parts.push({inlineData:{mimeType:extracted.mimeType,data:bytes.toString('base64')}});}
    else {const text=String(extracted.text||'').slice(0,90000);if(!text.trim()&&path.extname(req.file.originalname).toLowerCase()!=='.pdf')return res.status(422).json({error:'No readable text was found in this file.'});if(text.trim())parts.push({text:`SOURCE MATERIAL:\n${text}`});else {const bytes=await fs.readFile(req.file.path);parts.push({inlineData:{mimeType:'application/pdf',data:bytes.toString('base64')}});}}
    const model=process.env.GEMINI_MODEL||'gemini-2.5-flash';
    const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts}],generationConfig:{temperature:0.25,maxOutputTokens:8000,responseMimeType:'application/json'}})});
    const payload=await response.json();if(!response.ok) return res.status(502).json({error:payload.error?.message||'Gemini could not process this file.'});
    const raw=payload.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('\n')||'{}';
    let result;try{result=JSON.parse(raw.replace(/^```json\s*/i,'').replace(/```$/,'').trim());}catch{return res.status(502).json({error:'AI returned an unreadable response. Please retry with a smaller or clearer file.'});}
    res.json({fileName:req.file.originalname,fileType:extracted.kind,subject:req.body.subject||'Unassigned',model,...result});
  } finally { await fs.unlink(req.file.path).catch(()=>{}); }
}));
app.post('/api/materials/save',asyncRoute(async(req,res)=>{
  const {title,subject,result}=req.body||{};if(!title||!subject||!result)return res.status(400).json({error:'title, subject and result are required'});
  const item={id:randomUUID(),title:String(title).slice(0,180),subject:String(subject).slice(0,100),result,createdAt:new Date().toISOString()};
  await updateStore(s=>{s.materials=s.materials||[];s.materials.unshift(item);});res.status(201).json(item);
}));
app.get('/api/materials',asyncRoute(async(req,res)=>{const s=await getStore();res.json(s.materials||[]);}));

app.post('/api/uploads',upload.single('file'),asyncRoute(async(req,res)=>{if(!req.file)return res.status(400).json({error:'Choose a supported file.'});res.status(201).json({id:path.basename(req.file.filename),name:req.file.originalname,mimeType:req.file.mimetype,size:req.file.size,message:'File received. Text extraction must be performed before sending content to the AI summary endpoint.'});}));
app.use((err,req,res,next)=>{console.error(err);res.status(err.status||500).json({error:err.message||'Internal server error'});});
app.listen(PORT,()=>console.log(`VisionIQ API running at http://localhost:${PORT}`));
