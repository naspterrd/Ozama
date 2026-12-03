import {createClient} from '@supabase/supabase-js';
import {createService} from './service.js';
import {mountApp} from './ui.js';
import {SUPABASE_URL,SUPABASE_PUBLIC_KEY} from './config.js';
const client=createClient(SUPABASE_URL,SUPABASE_PUBLIC_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'ozama-auth'}});
mountApp(document.getElementById('app'),createService(client));
