import {createClient} from '@supabase/supabase-js';
import {createService} from './service.js';
import {mountApp} from './ui.js';
import {mountPublicRequest} from './public-request.js';
import {parseFormToken} from './requests.js';
import {SUPABASE_URL,SUPABASE_PUBLIC_KEY} from './config.js';
let current=null,client=null;
function route(){
 current?.destroy();client?.auth.stopAutoRefresh();
 const token=parseFormToken(location.hash);const publicForm=token!==null;
 client=createClient(SUPABASE_URL,SUPABASE_PUBLIC_KEY,{auth:{persistSession:!publicForm,autoRefreshToken:!publicForm,detectSessionInUrl:false,storageKey:publicForm?'ozama-form':'ozama-auth'}});
 current=publicForm?mountPublicRequest(document.getElementById('app'),createService(client),{token}):mountApp(document.getElementById('app'),createService(client));
}
document.querySelector('.skip-link')?.addEventListener('click',event=>{event.preventDefault();const main=document.getElementById('main-content');main?.setAttribute('tabindex','-1');main?.focus();});
window.addEventListener('hashchange',()=>{if(location.hash==='#main-content')return;route();});
route();
