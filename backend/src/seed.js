import { getStore } from './store.js';
const s=await getStore();
console.log(`VisionIQ demo data ready: ${s.topics.length} topic rows for ${s.profile.name}.`);
