import {ministryInput,makeSlug} from './domain.js';
const result=({data,error})=>{if(error)throw error;return data;};
export function createService(client){return {
 async session(){return result(await client.auth.getSession())?.session??null;},
 async identity(){
  const {user}=result(await client.auth.getUser());if(!user)return null;
  const member=result(await client.from('team_members').select('user_id,display_name,role,active').eq('user_id',user.id).eq('active',true).maybeSingle());
  return member?{user,member}:null;
 },
 async login(email,password){return result(await client.auth.signInWithPassword({email:email.trim(),password}));},
 async logout(){return result(await client.auth.signOut({scope:'local'}));},
 watch(callback){return client.auth.onAuthStateChange((event,session)=>callback(event,session)).data.subscription;},
 async ministries(){return result(await client.from('ministries').select('id,name,description,slug,active,archived_at,responsible_user_id').order('name'));},
 async members(){return result(await client.from('team_members').select('user_id,display_name,active').eq('active',true).order('display_name'));},
 async save(values,id){const data=ministryInput(values);return id?result(await client.from('ministries').update(data).eq('id',id).select().single()):result(await client.from('ministries').insert({...data,slug:makeSlug(data.name)}).select().single());},
 async availability(row){return result(await client.from('ministries').update(row.archived_at?{active:true,archived_at:null}:{active:!row.active}).eq('id',row.id).select().single());},
 async remove(id){return result(await client.rpc('remove_ministry',{p_id:id}));}
};}
