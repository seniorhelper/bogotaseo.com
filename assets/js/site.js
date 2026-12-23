/* Bogotá SEO — site behavior */
(function(){
  'use strict';
  var d=document, h=d.documentElement;
  h.classList.remove('no-js');
  var LANG=h.lang && h.lang.indexOf('en')===0 ? 'en' : 'es';

  /* mobile drawer */
  var drawer=d.getElementById('drawer'), burger=d.querySelector('.burger');
  function setDrawer(open){
    if(!drawer)return;
    drawer.classList.toggle('open',open);
    if(burger)burger.setAttribute('aria-expanded',open?'true':'false');
    d.body.style.overflow=open?'hidden':'';
    if(open){var c=drawer.querySelector('.drawer__close');if(c)c.focus();}
  }
  if(burger)burger.addEventListener('click',function(){setDrawer(true);});
  if(drawer){
    drawer.addEventListener('click',function(e){
      if(e.target.closest('.drawer__close')||e.target.classList.contains('drawer__bg'))setDrawer(false);
      if(e.target.closest('a'))setDrawer(false);
    });
  }
  d.addEventListener('keydown',function(e){if(e.key==='Escape'){setDrawer(false);closeDrops();}});

  /* desktop dropdowns (click + keyboard) */
  function closeDrops(except){
    d.querySelectorAll('.nav li.open').forEach(function(li){if(li!==except){li.classList.remove('open');var b=li.querySelector('.nav__btn');if(b)b.setAttribute('aria-expanded','false');}});
  }
  d.querySelectorAll('.nav__btn').forEach(function(b){
    b.addEventListener('click',function(e){
      e.stopPropagation();
      var li=b.parentElement, open=!li.classList.contains('open');
      closeDrops(li);li.classList.toggle('open',open);b.setAttribute('aria-expanded',open?'true':'false');
    });
  });
  d.addEventListener('click',function(e){if(!e.target.closest('.nav'))closeDrops();});

  /* remember language choice (no auto-redirect) */
  d.querySelectorAll('.lang a,[data-setlang]').forEach(function(a){
    a.addEventListener('click',function(){try{localStorage.setItem('bs_lang',a.getAttribute('hreflang')||a.dataset.setlang||'');}catch(e){}});
  });

  /* reveal on scroll */
  var els=d.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target);}});},{rootMargin:'0px 0px -8% 0px'});
    els.forEach(function(el){io.observe(el);});
  } else els.forEach(function(el){el.classList.add('in');});

  /* auto-tag cards/sections for reveal */
  d.querySelectorAll('main .card, main .steps>li, main .stat, main .fig, main .journey__step').forEach(function(el,i){
    if(el.classList.contains('reveal'))return;
    el.classList.add('reveal');
    el.style.transitionDelay=Math.min((i%4)*70,210)+'ms';
    if(io)io.observe(el); else el.classList.add('in');
  });

  /* contact email: assembled here so the address never sits in the page source */
  d.querySelectorAll('[data-correo]').forEach(function(el){
    var a=['in','fo'].join('')+String.fromCharCode(64)+['eye','toad','.com'].join('');
    var l=d.createElement('a');l.href=['mail','to:'].join('')+a;l.textContent=a;el.textContent='';el.appendChild(l);
  });

  /* year */
  d.querySelectorAll('[data-year]').forEach(function(el){el.textContent=new Date().getFullYear();});

  /* ---------- Forms -> Lead Net (endpoint assembled at submit time, never in markup) ---------- */
  function endpoint(){return ['https://clients','.eyetoad.com','/lead/','send.php'].join('');}
  /* A web address in a message is fine (people paste their own site): it is sent and the server decides. */
  var SPAM=['viagra','casino','crypto','bitcoin','payday','loan offer','seo services','backlink','link building','guest post','click here','free money','best rates','make money','earn extra','telegram','whatsapp group'];
  function spammy(str){str=str||'';var s=str.toLowerCase();return SPAM.some(function(k){return s.indexOf(k)>-1;})||/\.(ru|cn)(?![a-z0-9])/.test(s)||/[Ѐ-ӿ一-鿿؀-ۿ]/.test(str)||str.length>1500;}
  var T={
    es:{sending:'Enviando…',err:'No pudimos confirmar el envío. Llámenos al 1-800-481-8638 o escríbanos por WhatsApp.',phone:'Revise el número de celular o WhatsApp.',consent:'Por favor acepte el tratamiento de datos.',need:'Complete los campos obligatorios.',ok:'¡Gracias! Recibimos su mensaje. Stephany o alguien del equipo le escribe por WhatsApp o correo muy pronto.'},
    en:{sending:'Sending…',err:'We could not confirm that it was sent. Please call 1-800-481-8638 or message us on WhatsApp.',phone:'Please check the phone or WhatsApp number.',consent:'Please accept the data policy.',need:'Please complete the required fields.',ok:'Thank you! We received your message. Stephany or someone on the team will contact you by WhatsApp or email very soon.'}
  }[LANG];
  var loadT=Date.now();
  /* GA4: count a lead only when the server confirmed it. The inline helper in <head> sends generate_lead on every
     submit attempt (failed validation, calculators, each chat message); those are dropped here. */
  var leadSent=false;
  (function(){var g=window.gtag;if(typeof g!=='function')return;
    window.gtag=function(){if(arguments[0]==='event'&&arguments[1]==='generate_lead'&&!leadSent)return;return g.apply(this,arguments);};
  })();
  function trackLead(){try{leadSent=true;window.gtag('event','generate_lead',{form_id:'lead',page_path:location.pathname,lang:LANG});}catch(e){}leadSent=false;}
  /* shared sender: used by forms and by the Coli chat */
  window.BSLead=function(f){
    var data=new FormData();
    data.append('name',f.name||'');data.append('email',f.email||'');data.append('phone',f.phone||'');data.append('message',f.message||'');
    data.append('site',location.hostname.replace(/^www\./,''));data.append('page',location.pathname.slice(0,300));
    data.append('_subject','New lead - '+location.hostname.replace(/^www\./,''));
    data.append('_honey','');data.append('_t',String(Date.now()-loadT));data.append('js_check','human-js-ok');
    data.append('lead_device',window.innerWidth<760?'phone':'desktop');data.append('lang',LANG);
    return fetch(endpoint(),{method:'POST',body:data,headers:{'Accept':'application/json'},credentials:'omit'})
      .then(function(r){return r.json().catch(function(){return {};}).then(function(o){if(!r.ok||!o||!o.ok)throw new Error('lead');trackLead();return o;});});
  };
  window.BSLeadSpam=spammy;
  d.querySelectorAll('form.js-lead').forEach(function(f){
    var jc=d.createElement('input');jc.type='hidden';jc.name='js_check';jc.value='human-js-ok';f.appendChild(jc);
    f.addEventListener('submit',function(e){
      e.preventDefault();
      var msg=f.querySelector('.form__msg'), btn=f.querySelector('button[type=submit]');
      function say(t,c){if(msg){msg.textContent=t;msg.className='form__msg '+(c||'');}}
      // honeypots + time trap: bots get a silent fake success
      var hp1=f.querySelector('[name=_honey]'), hp2=f.querySelector('[name=website_url]'), jch=f.querySelector('[name=js_check]');
      if((hp1&&hp1.value)||(hp2&&hp2.value)||Date.now()-loadT<3000||!jch||jch.value!=='human-js-ok'){f.reset();say(T.ok,'ok');return;}
      var ok=true,first=null;
      f.querySelectorAll('[required]').forEach(function(i){if(i.type!=='checkbox'&&!i.value.trim()){ok=false;first=first||i;}});
      if(!ok){say(T.need,'err');first.focus();return;}
      var cb=f.querySelector('input[type=checkbox][required]');
      if(cb&&!cb.checked){say(T.consent,'err');cb.focus();return;}
      var ph=f.querySelector('[name=whatsapp]');
      if(ph&&ph.value.replace(/\D/g,'').length<7){say(T.phone,'err');ph.focus();return;}
      function v(n){var el=f.querySelector('[name='+n+']');return el?el.value.trim():'';}
      var parts=[];
      if(v('negocio'))parts.push((LANG==='es'?'Negocio: ':'Business: ')+v('negocio'));
      if(v('ciudad'))parts.push((LANG==='es'?'Ciudad: ':'City: ')+v('ciudad'));
      if(v('servicio'))parts.push((LANG==='es'?'Interés: ':'Interested in: ')+v('servicio'));
      if(v('mensaje'))parts.push(v('mensaje'));
      if(spammy(v('nombre'))||spammy(v('negocio'))||spammy(v('ciudad'))||spammy(v('mensaje'))){f.reset();say(T.ok,'ok');return;}
      /* proof of authorization (Ley 1581): the sentence the person accepted and when, inside the message itself */
      var cs=f.querySelector('.consent span'), ctext=cs?cs.textContent.replace(/\s+/g,' ').trim():'';
      if(cb&&cb.checked)parts.push((LANG==='es'?'Autorización de datos: Sí. Texto aceptado: "':'Data authorization: Yes. Accepted text: "')+ctext+'" '+(LANG==='es'?'Fecha y hora (UTC): ':'Date and time (UTC): ')+new Date().toISOString());
      var payload={name:v('nombre'),email:v('email'),phone:v('whatsapp'),message:parts.join('\n')};
      if(btn){btn.disabled=true;btn.dataset.t=btn.textContent;btn.textContent=T.sending;}
      window.BSLead(payload)
        .then(function(){
          var box=d.createElement('div');box.className='callout form__thanks';box.setAttribute('role','status');
          box.innerHTML='<p class="callout__tag"></p><p></p>';box.lastChild.textContent=T.ok;box.firstChild.textContent=LANG==='es'?'Mensaje enviado':'Message sent';
          f.parentNode.replaceChild(box,f);
        })
        .catch(function(){say(T.err,'err');if(btn){btn.disabled=false;btn.textContent=btn.dataset.t;}});
    });
  });

  /* count-up for stat numbers that declare data-count */
  var cn=d.querySelectorAll('[data-count]');
  if(cn.length&&'IntersectionObserver' in window&&!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)){
    var co=new IntersectionObserver(function(en){en.forEach(function(x){
      if(!x.isIntersecting)return;co.unobserve(x.target);
      var el=x.target,end=parseFloat(el.dataset.count),dec=parseInt(el.dataset.dec||'0',10),orig=el.textContent,t0=null;
      var suffix=orig.replace(/^[0-9.,\s]+/,'');
      function f(n){return n.toLocaleString('es-CO',{minimumFractionDigits:dec,maximumFractionDigits:dec});}
      function step(ts){if(!t0)t0=ts;var p=Math.min((ts-t0)/900,1),e=1-Math.pow(1-p,3);el.textContent=f(end*e)+(suffix?(/^\s?%/.test(suffix)?suffix:''):'');if(p<1)requestAnimationFrame(step);else el.textContent=orig;}
      requestAnimationFrame(step);
    });},{threshold:.4});
    cn.forEach(function(el){co.observe(el);});
  }
})();
