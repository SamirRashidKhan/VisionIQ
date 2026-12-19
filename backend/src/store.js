import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, '../data/store.json');
const seedFile = path.join(here, '../data/demo-learning-data.json');
let state;
export async function getStore(){
  if (!state) {
    try { state = JSON.parse(await fs.readFile(file,'utf8')); }
    catch {
      const topics = JSON.parse(await fs.readFile(seedFile,'utf8'));
      state = { profile:{id:'profile_001',name:'Your Student Profile',email:'demo@visioniq.local',avatar:null,goal:'Semester 4 learning'}, topics, revisions:[], sessions:[], notes:[], materials:[], bookmarks:[], createdAt:new Date().toISOString() };
      await saveStore();
    }
  }
  return state;
}
export async function saveStore(){ await fs.writeFile(file, JSON.stringify(state,null,2)); }
export async function updateStore(mutator){ const s=await getStore(); const result=await mutator(s); await saveStore(); return result; }
export function resetStore(){ state=null; }
