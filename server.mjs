import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
const scrypt = promisify(scryptCb);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;
const env = process.env;
const production = env.NODE_ENV === 'production';
const port = Number(env.PORT || 3000);
const secret = env.SESSION_SECRET || '';
const origin = env.APP_ORIGIN || `http://localhost:${port}`;
if (production && Buffer.byteLength(secret) < 32) throw new Error('SESSION_SECRET must contain at least 32 bytes in production.');
if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
const pool = new Pool({ connectionString: env.DATABASE_URL, max: 10, ssl: env.PGSSL === 'true' ? { rejectUnauthorized: true } : undefined });
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.svg':'image/svg+xml' };
const s = (v, max=5000) => String(v ?? '').trim().slice(0,max);
const attempts = new Map();
function rateLimited(key, limit=8, windowMs=15*60*1000) { const now=Date.now(); const old=attempts.get(key)||[]; const fresh=old.filter(t=>now-t<windowMs); fresh.push(now); attempts.set(key,fresh); return fresh.length>limit; }
const hash = v => createHash('sha256').update(v).digest('hex');
const cookie = (req, name) => (req.headers.cookie || '').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1) || '';
const send = (res, status, data, headers={}) => { res.writeHead(status, { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store', 'x-content-type-options':'nosniff', 'referrer-policy':'no-referrer', ...headers }); res.end(JSON.stringify(data)); };
const parseBody = async req => { let raw=''; for await (const chunk of req) { raw += chunk; if(raw.length > 20000) throw new Error('Request too large'); } return raw ? JSON.parse(raw) : {}; };
const pwHash = async password => { const salt=randomBytes(16); const key=await scrypt(password,salt,64); return `${salt.toString('hex')}:${Buffer.from(key).toString('hex')}`; };
const pwVerify = async (password, stored) => { const [saltHex,keyHex]=String(stored).split(':'); if(!saltHex||!keyHex) return false; const actual=Buffer.from(await scrypt(password,Buffer.from(saltHex,'hex'),64)); const expected=Buffer.from(keyHex,'hex'); return actual.length===expected.length && timingSafeEqual(actual,expected); };
async function audit(actor, action, targetType='', targetId='', metadata={}, ip='') { await pool.query('INSERT INTO audit_logs(actor_id,action,target_type,target_id,metadata,ip_hash) VALUES($1,$2,$3,$4,$5,$6)',[actor||null,action,targetType,targetId,metadata,ip?hash(ip):'']); }
async function bootstrap() {
  await pool.query(await readFile(path.join(__dirname,'db/schema.sql'),'utf8'));
  await pool.query(`INSERT INTO plans(name,description,duration_days,min_demo_units,max_demo_units,status) VALUES
    ('Trial','Sandbox walkthrough plan',7,0,300,'published'),('Bronze','Illustrative sandbox tier',15,0,1000,'draft'),('Silver','Illustrative sandbox tier',30,0,2500,'draft'),('Gold','Illustrative sandbox tier',30,0,5000,'draft'),('Diamond','Illustrative sandbox tier',90,0,10000,'draft') ON CONFLICT(name) DO NOTHING`);
  await pool.query(`INSERT INTO content_pages(slug,title,body) VALUES
    ('how-it-works','How the sandbox works','This environment demonstrates account and administration workflows only. No money is accepted, held, invested, converted or paid out.'),
    ('risk-notice','Important notice','All displayed units and plan examples are fictional. Nothing on this site is a solicitation, investment offer, guarantee or promise of returns.') ON CONFLICT(slug) DO NOTHING`);
  if (env.ADMIN_USERNAME && env.ADMIN_EMAIL && env.ADMIN_PASSWORD && !env.ADMIN_PASSWORD.startsWith('REPLACE_')) {
    const username=s(env.ADMIN_USERNAME,32).toLowerCase(), email=s(env.ADMIN_EMAIL,254).toLowerCase();
    const exists=await pool.query('SELECT id FROM users WHERE role=$1 LIMIT 1',['admin']);
    if(!exists.rowCount) await pool.query('INSERT INTO users(username,email,password_hash,role) VALUES($1,$2,$3,$4)',[username,email,await pwHash(env.ADMIN_PASSWORD),'admin']);
  }
}
async function sessionUser(req) {
  const token=cookie(req,'ppd_session'); if(!token) return null;
  const result=await pool.query(`SELECT u.id,u.username,u.email,u.role,u.status,s.id AS session_id,s.csrf_token FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND s.expires_at>NOW()`,[token]);
  const u=result.rows[0]; if(!u || u.status!=='active') return null; return u;
}
const requireCsrf=(req,user)=> { const header=req.headers['x-csrf-token']; if(!user || !header) return false; const a=Buffer.from(String(header)), b=Buffer.from(user.csrf_token); return a.length===b.length && timingSafeEqual(a,b); };
async function route(req,res) {
  const url=new URL(req.url,origin); const p=url.pathname; const ip=req.socket.remoteAddress||'';
  if(req.method==='GET' && p==='/health') return send(res,200,{ok:true,mode:'sandbox',realMoneyEnabled:false});
  if(req.method==='GET' && p==='/api/status') return send(res,200,{product:'P2P Panel Desk',environment:env.NODE_ENV||'development',sandbox:true,realMoneyEnabled:false,features:{deposits:false,withdrawals:false,yield:false,blockchain:false,payouts:false}});
  if(req.method==='GET' && !p.startsWith('/api/')) { const file=p==='/'?'index.html':p.slice(1); if(file.includes('..')) return send(res,400,{error:'Bad path'}); try { const data=await readFile(path.join(__dirname,'public',file)); res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'referrer-policy':'no-referrer'}); return res.end(data); } catch { return send(res,404,{error:'Not found'}); } }
  if(!p.startsWith('/api/')) return send(res,404,{error:'Not found'});
  let body={}; try { if(['POST','PUT','PATCH'].includes(req.method)) body=await parseBody(req); } catch(e) { return send(res,400,{error:e.message==='Request too large'?'Request too large':'Invalid JSON'}); }
  try {
    if(req.method==='POST' && p==='/api/register') {
      if(rateLimited(`register:${ip}`,5)) return send(res,429,{error:'Too many attempts. Try again later.'},{'retry-after':'900'});
      const username=s(body.username,32).toLowerCase(), email=s(body.email,254).toLowerCase(), password=String(body.password||'');
      if(!/^[a-z0-9_]{3,32}$/.test(username)||!/^\S+@\S+\.\S+$/.test(email)||password.length<12||password.length>128) return send(res,400,{error:'Use a 3–32 character username, valid email, and password of 12–128 characters.'});
      const r=await pool.query('INSERT INTO users(username,email,password_hash) VALUES($1,$2,$3) RETURNING id,username,email,role',[username,email,await pwHash(password)]);
      await audit(r.rows[0].id,'user.register','user',String(r.rows[0].id),{},ip); return send(res,201,{user:r.rows[0],message:'Account created. Sign in to continue.'});
    }
    if(req.method==='POST' && p==='/api/login') {
      if(rateLimited(`login:${ip}`,8)) return send(res,429,{error:'Too many attempts. Try again later.'},{'retry-after':'900'});
      const login=s(body.login,254).toLowerCase(), password=String(body.password||'');
      const r=await pool.query('SELECT * FROM users WHERE username=$1 OR email=$1 LIMIT 1',[login]); const u=r.rows[0];
      if(!u || u.status!=='active' || !(await pwVerify(password,u.password_hash))) return send(res,401,{error:'Invalid credentials or account unavailable.'});
      const sid=randomBytes(32).toString('hex'), csrf=randomBytes(24).toString('hex');
      await pool.query('INSERT INTO sessions(id,user_id,csrf_token,expires_at) VALUES($1,$2,$3,NOW()+INTERVAL \'8 hours\')',[sid,u.id,csrf]);
      await audit(u.id,'user.login','user',String(u.id),{},ip);
      return send(res,200,{user:{id:u.id,username:u.username,email:u.email,role:u.role},csrfToken:csrf},{'set-cookie':`ppd_session=${sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${production?'; Secure':''}`});
    }
    const user=await sessionUser(req);
    if(req.method==='POST' && p==='/api/logout') { if(user && !requireCsrf(req,user)) return send(res,403,{error:'CSRF validation failed.'}); if(user) await pool.query('DELETE FROM sessions WHERE id=$1',[user.session_id]); return send(res,200,{ok:true},{'set-cookie':'ppd_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'}); }
    if(req.method==='GET' && p==='/api/me') return user?send(res,200,{user:{id:user.id,username:user.username,email:user.email,role:user.role},csrfToken:user.csrf_token}):send(res,200,{user:null});
    if(!user) return send(res,401,{error:'Sign in required.'});
    if(!['GET'].includes(req.method) && !requireCsrf(req,user)) return send(res,403,{error:'CSRF validation failed.'});
    if(req.method==='GET' && p==='/api/plans') { const r=await pool.query(`SELECT id,name,description,duration_days,min_demo_units,max_demo_units,status,disclaimer FROM plans WHERE status='published' ORDER BY id`); return send(res,200,{plans:r.rows}); }
    if(req.method==='GET' && p==='/api/dashboard') { const r=await pool.query('SELECT kind,amount,note,created_at FROM demo_transactions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20',[user.id]); const total=await pool.query(`SELECT COALESCE(SUM(CASE WHEN kind='demo_credit' THEN amount WHEN kind='demo_debit' THEN -amount ELSE 0 END),0) AS demo_balance FROM demo_transactions WHERE user_id=$1`,[user.id]); return send(res,200,{sandbox:true,demoBalance:total.rows[0].demo_balance,transactions:r.rows,notice:'Fictional demo units only. No monetary value.'}); }
    if(user.role!=='admin') return send(res,403,{error:'Administrator permission required.'});
    if(req.method==='GET' && p==='/api/admin/users') { const r=await pool.query('SELECT id,username,email,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 200'); return send(res,200,{users:r.rows}); }
    if(req.method==='GET' && p==='/api/admin/plans') { const r=await pool.query('SELECT * FROM plans ORDER BY id'); return send(res,200,{plans:r.rows}); }
    if(req.method==='POST' && p==='/api/admin/plans') {
      const name=s(body.name,60), description=s(body.description,2000), days=Number(body.durationDays), min=Number(body.minDemoUnits), max=Number(body.maxDemoUnits), status=['draft','published','archived'].includes(body.status)?body.status:'draft';
      if(!name||!Number.isInteger(days)||days<1||days>365||!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<min) return send(res,400,{error:'Invalid plan fields.'});
      const r=await pool.query('INSERT INTO plans(name,description,duration_days,min_demo_units,max_demo_units,status) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[name,description,days,min,max,status]); await audit(user.id,'plan.create','plan',String(r.rows[0].id),{name},ip); return send(res,201,{plan:r.rows[0]});
    }
    const planMatch=p.match(/^\/api\/admin\/plans\/(\d+)$/);
    if(req.method==='PUT' && planMatch) { const id=Number(planMatch[1]), status=['draft','published','archived'].includes(body.status)?body.status:'draft'; const r=await pool.query('UPDATE plans SET name=$1,description=$2,duration_days=$3,min_demo_units=$4,max_demo_units=$5,status=$6,updated_at=NOW() WHERE id=$7 RETURNING *',[s(body.name,60),s(body.description,2000),Number(body.durationDays),Number(body.minDemoUnits),Number(body.maxDemoUnits),status,id]); if(!r.rowCount)return send(res,404,{error:'Plan not found'}); await audit(user.id,'plan.update','plan',String(id),{},ip); return send(res,200,{plan:r.rows[0]}); }
    if(req.method==='GET' && p==='/api/admin/audit') { const r=await pool.query('SELECT id,actor_id,action,target_type,target_id,metadata,created_at FROM audit_logs ORDER BY created_at DESC LIMIT 250'); return send(res,200,{logs:r.rows}); }
    if(req.method==='POST' && p==='/api/admin/demo-transaction') { const target=Number(body.userId), amount=Number(body.amount), kind=body.kind; if(!Number.isInteger(target)||!Number.isFinite(amount)||amount<0||amount>1000000||!['demo_credit','demo_debit','note'].includes(kind)) return send(res,400,{error:'Invalid demo transaction.'}); const r=await pool.query('INSERT INTO demo_transactions(user_id,kind,amount,note,created_by) VALUES($1,$2,$3,$4,$5) RETURNING id',[target,kind,amount,s(body.note,500),user.id]); await audit(user.id,'demo.transaction','user',String(target),{kind,amount},ip); return send(res,201,{id:r.rows[0].id,sandbox:true}); }
    if(req.method==='POST' && p==='/api/admin/announcements') { const title=s(body.title,160), content=s(body.body,3000); if(!title||!content)return send(res,400,{error:'Title and body required.'}); const r=await pool.query('INSERT INTO announcements(title,body,published,created_by) VALUES($1,$2,$3,$4) RETURNING id',[title,content,Boolean(body.published),user.id]); await audit(user.id,'announcement.create','announcement',String(r.rows[0].id),{},ip); return send(res,201,{id:r.rows[0].id}); }
    if(req.method==='GET' && p==='/api/admin/announcements') { const r=await pool.query('SELECT * FROM announcements ORDER BY created_at DESC LIMIT 100'); return send(res,200,{announcements:r.rows}); }
    return send(res,404,{error:'Endpoint not found.'});
  } catch(e) {
    if(e.code==='23505') return send(res,409,{error:'Username, email or plan name already exists.'});
    if(e.code==='23503') return send(res,400,{error:'Referenced record does not exist.'});
    if(!production) console.error(e);
    return send(res,500,{error:'Internal server error.'});
  }
}
await bootstrap();
const server=http.createServer((req,res)=>{
  if(req.method!=='GET' && req.headers.origin && req.headers.origin!==origin) return send(res,403,{error:'Origin not allowed.'});
  route(req,res).catch(()=>send(res,500,{error:'Internal server error.'}));
});
server.listen(port,'0.0.0.0',()=>console.log(`P2P Panel Desk sandbox listening on ${port}`));
process.on('SIGTERM',async()=>{server.close();await pool.end();process.exit(0);});
