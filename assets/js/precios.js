/* Bogotá SEO: estimador de rangos publicados por el mercado. Todo corre en el navegador; no envía datos. */
(function(){
  'use strict';
  var d=document,box=d.getElementById('estimador');
  if(!box)return;
  var tipo=d.getElementById('p-tipo'),res=d.getElementById('p-res');
  /* Millones de pesos: [mínimo, máximo, el máximo queda abierto]. u = pago único, m = mensual. Mismas cifras que las tablas de la página. */
  var N={
    web:{
      local:{t:'Landing page',u:[1,3.5]},
      servicios:{t:'Página corporativa',u:[2.5,9]},
      tienda:{t:'Tienda virtual',u:[3.5,18,1]}
    },
    seo:{
      local:{t:'SEO local',m:[0.65,3]},
      servicios:{t:'SEO para empresa de servicios',m:[1.5,8]},
      tienda:{t:'SEO para tienda virtual',m:[3,8,1]}
    },
    audit:{todos:{t:'Auditoría SEO',u:[0.8,6]}},
    ads:{todos:{t:'Gestión de Google Ads con tarifa fija, sin la inversión en anuncios',m:[1.5,6]}},
    redes:{
      local:{t:'Redes con freelance principiante o junior',m:[0.5,2.5]},
      servicios:{t:'Redes con freelance junior o semi-senior',m:[1.2,5]},
      tienda:{t:'Redes con freelance junior o semi-senior',m:[1.2,5]}
    },
    bot:{
      local:{t:'Agente de WhatsApp que responde y toma datos',u:[0.39,7.5],m:[0.349,0.6]},
      servicios:{t:'Agente de WhatsApp conectado a su agenda o CRM',u:[0.79,14],m:[0.6,1.8]},
      tienda:{t:'Agente de WhatsApp conectado a su inventario o CRM',u:[0.79,14],m:[0.6,1.8]}
    }
  };
  function fmt(n){
    var s=String(Math.round(n*1000000));
    return '$'+s.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  }
  function rango(r){return fmt(r[0])+' a '+fmt(r[1])+(r[2]?' o más':'');}
  function el(tag,txt,cls){var e=d.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;}
  function suma(a,b){return [a[0]+b[0],a[1]+b[1],a[2]||b[2]||0];}
  function run(){
    var k=tipo.value,u=null,m=null,lista=el('ul',null,'p-list'),nombres=[];
    box.querySelectorAll('.p-needs input:checked').forEach(function(c){
      var g=N[c.value],x=g[k]||g.todos,p=[];
      if(x.u){u=u?suma(u,x.u):x.u;p.push(rango(x.u)+(x.m?' de montaje':' una vez'));}
      if(x.m){m=m?suma(m,x.m):x.m;p.push(rango(x.m)+' al mes');}
      lista.appendChild(el('li',x.t+': '+p.join(', y ')+'.'));
      nombres.push(c.parentNode.textContent.trim());
    });
    res.textContent='';
    if(!nombres.length){res.appendChild(el('p','Marque al menos una opción para ver el rango.'));res.classList.add('show');return;}
    var tot=el('div',null,'p-tot'),q;
    if(u){q=el('div','Pago único');q.appendChild(el('b',rango(u)));tot.appendChild(q);}
    if(m){q=el('div','Cada mes');q.appendChild(el('b',rango(m)));tot.appendChild(q);}
    res.appendChild(tot);res.appendChild(lista);
    res.appendChild(el('p','Rangos publicados por el mercado, no es una oferta. Algunas fuentes publican sin IVA y otras no lo aclaran. Pocos negocios necesitan todo al tiempo.'));
    var a=el('a','Pida su cotización gratis','btn btn--primary');a.href='#cotizar';res.appendChild(a);
    var w=el('a','Consultarlo por WhatsApp','btn btn--wa');
    w.href='https://wa.me/17202496588?text='+encodeURIComponent('Hola Stephany, vengo de bogotaseo.com (estimador de precios). '+tipo.options[tipo.selectedIndex].text+'. Me interesa: '+nombres.join(', ')+'.');
    res.appendChild(w);
    res.classList.add('show');
  }
  var medido=false;
  box.addEventListener('change',function(){
    run();
    if(!medido){medido=true;try{gtag('event','estimator_use',{form_id:'precios'});}catch(e){}}
  });
  run();
})();
