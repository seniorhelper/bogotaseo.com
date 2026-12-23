/* Coli: the Bogotá SEO guide. Scripted assistant: fixed answers, no outside services.
   The only network call is the lead send through window.BSLead (defined in site.js). */
(function(){
  'use strict';

  /* =====================================================================
     1. ROUTING ENGINE (pure: no DOM, so it can be tested on its own)
     ===================================================================== */

  /* lower case, no accents, punctuation to spaces; common spellings of WhatsApp folded into one */
  function norm(s){
    s=String(s==null?'':s).toLowerCase();
    if(s.normalize)s=s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    s=s.replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').replace(/^ | $/g,'');
    return s.replace(/\b(whats app|wh?ats?s?app?|wasap|guasap|wpp|wsp)\b/g,'whatsapp').replace(/\b[qk]\b/g,'que');
  }

  var PRICE=/\b(cuanto (?:cuesta|cuestan|vale|valen|cobran|cobra|sale|saldria|costaria|seria|es|me (?:cuesta|vale|cobran|sale|costaria)|(?:toca|hay que|debo|tengo que|se debe) (?:pagar|invertir|poner))|cuanto por|que (?:vale|valen|cuesta|cuestan|cobran)|inversion|invertir|que (?:precio|precios|valor|costo|costos|tarifa|tarifas)|precios?|costos?|tarifas?|cuesta|cuestan|cobran|mensualidad(?:es)?|planes|paquetes?|presupuesto|economic[oa]s?|barat[oa]s?|car[oa]s?|how much|prices?|pricing|costs?|rates|fees?|budget|cheap|affordable|expensive|packages?|plans)\b|^cuanto$/;
  var STOREPAY=/\b(nequi|daviplata|pse|bre b|breb|pasarelas?|wompi|payu|mercado ?pago|epayco|addi|sistecredito|contra ?entrega|datafono|llaves? (?:bre|de pago)|pagos? (?:en linea|online|digitales|en mi|en la tienda)|recibir pagos|recibo pagos|cobrar (?:por|en|con)|payment gateways?|online payments?|accept payments|take payments|cash on delivery)\b/;
  var STORECTX=/\b(mi tienda|mi pagina|mi sitio|mis clientes|mi negocio|mi ecommerce|mi e commerce|mi web|tienda virtual|tienda online|checkout|carrito|my store|my shop|my site|my website|my customers|my business|online store)\b/;
  var PAYUS=/\b((?:como|donde|cuando|puedo|se puede|toca|debo|hay que) (?:les |le |se )?(?:pago|pagar|pagarles|paga)|pagarles|les pago|formas? de pago|medios? de pago|metodos? de pago|pago (?:mensual|anticipado|por adelantado|inicial)|anticipos?|cuotas|financia\w*|tarjeta de credito|factura\w*|iva|nit|rut|retencion\w*|cuenta de cobro|en dolares|en pesos|moneda|aceptan|reciben (?:tarjetas?|nequi|pse|transferencias?|daviplata|bancolombia|pagos?)|how (?:do|can|would) i pay|payment (?:methods?|options?|terms|plans?)|pay you|invoic\w*|billing|vat|tax\w*|installments?|currency|in dollars|in pesos|do you (?:accept|take))\b/;

  var ASKDEF=/\b(que es|que son|que significa\w*|que quiere decir|definicion\w*|para que sirve\w*|what is|what are|what does|what s|define)\b/;
  var TERMS=/\b(ctr|cpc|cpm|cpa|roi|roas|kpi|kpis|leads?|landing|backlinks?|serp|conversion(?:es)?|embudo|funnel|cms|ssl|https|h1|meta ?descripcion|meta description|schema|datos estructurados|structured data|indexa\w*|long tail|tasa de rebote|bounce rate|remarketing|retargeting|cta|llamado a la accion|call to action|alcance|impresiones|impressions|engagement|hosting|dominio|domain|sitemap|canonical|anchor|snippet|fragmento|keyword\w*|palabras? claves?|trafico organico|organic traffic|pixel|utm|a b test\w*|responsive|ux|ui|copy|inbound|outbound|branding|buyer persona|lead magnet|nap|e e a t|eeat)\b/;

  /* Rules run from specific to generic; the first match is the answer. Every pattern is tested against
     norm(text), so \b is a real word boundary: "ia" no longer fires inside "agencia" or "Colombia". */
  var RULES=[
    /* whole-message replies */
    ['si',/^(si+|claro|claro que si|si claro|de una|por favor|si por favor|hagale|listo si|yes|yeah|yep|yup|sure|please|yes please|of course|absolutely)$/],
    ['no',/^(no|nop|nope|no gracias|ahora no|not now|no thanks|no thank you|todavia no|aun no|mas tarde|luego|despues|later)$/],
    ['ok',/^(ok|okay|okey|oki|listo|dale|bueno|perfecto|entiendo|entendido|ya|vale|de acuerdo|genial|super|excelente|chevere|bacano|great|got it|cool|perfect|nice|alright|i see|understood|sounds good)$/],
    /* who is answering */
    ['bot',function(n){return /\b(eres|es usted|usted es|sos|estoy hablando|hablo|hablando|me atiende|me responde|me contesta|esto es|are you|am i|is this|is that)\b.{0,30}\b(bots?|robots?|chatbot|persona|humano|humana|maquina|automatic[oa]|programa|ia|ai|inteligencia artificial|real|human|person|machine|computer|automated|virtual|alguien)\b/.test(n)||/\b(con quien (?:estoy )?habl\w*|quien eres|quien es usted|que eres|como te llamas|como se llama usted|quien (?:me )?(?:responde|contesta|escribe)|who are you|what are you|who am i (?:talking|speaking|chatting)|what s your name|what is your name)\b/.test(n)||/\bcoli\b/.test(n);}],
    ['privacidad',/\b(privacidad|datos personales|mis datos|habeas data|ley 1581|tratamiento de datos|proteccion de datos|que hacen con (?:mis|los) datos|venden (?:mis|los) datos|privacy|my data|personal data|data protection|gdpr|cookies?)\b/],
    ['ley2300',/\b(ley 2300|dejen de fregar|law 2300|horas? (?:permitid|legal)\w*|horarios? (?:permitid\w*|legal\w*|para (?:escribir|contactar|enviar|mandar|llamar)\w*|de (?:contacto|envio))|(?:a que hora|a que horas|cuando|hasta que hora|que dias|puedo|se puede|es legal|esta permitido|permitido|me multan).{0,45}(?:escribir|enviar|mandar|contactar|llamar)\w*.{0,45}(?:clientes?|promocion\w*|mensajes?|publicidad|ofertas?|cobros?|difusion)|(?:mensajes?|promocion\w*|publicidad|ofertas?|difusion(?:es)?|masivos?|mandar\w*|enviar\w*|escribirles?).{0,60}(?:cualquier hora|toda hora|domingos?|festivos?|de noche|por la noche|madrugada|fuera de horario)|mensajes masivos|listas? de difusion|difusiones|spam|contact hours|messaging hours|when can i (?:message|text|contact|send)|allowed to (?:message|text|send|contact))\b/],
    ['sector-turismo-medico',/\b(turismo (?:medico|de salud|odontologico|dental|estetico)|pacientes? (?:internacional\w*|extranjer\w*|del exterior|de afuera|de estados unidos)|medical tourism|dental tourism|health tourism|international patients?|foreign patients?|patients? from (?:the )?(?:us|usa|abroad|united states|canada))\b/],
    ['garantia',/\b(garanti\w*|asegur(?:an|a|en|ar) (?:los |el |mis |mas )?(?:resultados|primer|puesto|ventas|clientes)|promet\w*|guarante\w*|promis\w*)\b/],
    ['contrato',function(n){
      if(/\b(permanencia|clausulas?|cancelacion|cancelar (?:el |mi |la |los )?(?:servicios?|contrato|plan|suscripcion)|puedo cancelar|si (?:quiero |decido )?cancel\w*|cancelar cuando|retirarme|salirme|terminar el contrato|minimo de (?:meses|tiempo)|tiempo minimo|firmar|firmo|firma de (?:un )?contrato|(?:a|por) un ano|anualidad|me amarran|amarrad[oa]|letra (?:pequena|menuda)|renovacion|devolucion|devuelven (?:la |el )?(?:plata|dinero)|reembols\w*|contracts?|cancel\w*|commitment|lock ?in|locked in|minimum term|month to month|terms|refunds?|money back)\b/.test(n))return true;
      return /\bcontratos?\b/.test(n)&&!/\b(si|cuando|apenas|donde|como|y) (?:lo |la |los |las |el |un |una )?contrato\b/.test(n);
    }],
    ['tiempos',function(n){return /\b(cuanto (?:se )?(?:demora|demoran|tarda|tardan|toma|dura|duran)|cuanto tiempo|en cuanto tiempo|cuantos (?:meses|dias)|cuantas semanas|que tan rapido|cuando (?:veo|vere|se ven|empiezo a ver|voy a ver|tendre|tengo|salgo|aparezco|empiezan|estaria|esta list[oa])|resultados? (?:rapido|rapidos|pronto|inmediatos?)|demora|demoran|se demora|tarda|tardan|plazos?|tiempos? de entrega|how long|how soon|how fast|how quickly|when will|when do i|when can i expect|timeline|time ?frame|take to)\b/.test(n)&&!/\b(llevan|existen|de experiencia)\b/.test(n);}],
    ['vale-la-pena',/\b(vale la pena|si sirve|de verdad sirve|realmente sirve|sirve de algo|si funciona|realmente funciona|de verdad funciona|(?:si|verdad|realmente) (?:funciona|sirve)|worth it|is (?:seo|it) worth|does (?:seo|it) (?:really |actually )?work)\b/],
    ['pagos-tienda',function(n){return STOREPAY.test(n)&&(STORECTX.test(n)||!PAYUS.test(n));}],
    ['pago',function(n){return PAYUS.test(n);}],
    ['oficina',/\b((?:tienen|tiene|hay|su|sus) (?:una |alguna )?(?:oficinas?|sedes?|local|punto fisico)|(?:la|las|una) oficinas? (?:de ustedes|en bogota|en colombia|fisica|presencial)|oficinas? (?:fisica|presencial)|donde (?:estan|quedan|se encuentran|queda|los encuentro|atienden|es la oficina)|ubicad[oa]s|su ubicacion|su direccion|direccion de (?:la oficina|ustedes)|presencial(?:mente)?|en persona|visitar(?:los|me|nos)?|(?:van|vienen|pasan) (?:hasta|al|a mi|por)|de donde son|son de (?:bogota|colombia|aca|aqui|estados unidos)|denver|gringos?|empresa (?:gringa|extranjera|americana|colombiana)|son colombianos|us based|american company|estan en (?:bogota|colombia|denver|estados unidos)|(?:do you have|your|an?) offices?|where are you|where is your|where you are|located|your location|your address|in person|headquarter\w*|based in|are you (?:in|from) (?:bogota|colombia))\b/],
    ['horario',/\b(horarios?|a que horas?|que horas?|hasta que hora|atienden (?:los )?(?:sabados|domingos|festivos|fines de semana)|abren|abierto|cierran|24 horas|24 7|business hours|hours|what time|open (?:on|today|now)|are you open|weekends?)\b/],
    ['idioma',/\b(ingles|english|en espanol|spanish|bilingues?|bilingual|hablan espanol|speak (?:english|spanish))\b/],
    ['stephany',/\b(ste(?:ph|f)an(?:y|ie|i)|estefan(?:y|i|ia)|steph|quien (?:atiende|me atiende|me va a atender|esta detras|lidera)|con quien (?:voy a hablar|trabajaria|me entiendo|trato)|duen[oa]s?|fundador(?:a|es)?|who is behind|who runs|who will i|who would i|who do i (?:talk|speak|work)|owner|founder)\b/],
    ['chatbot',/\b(chat ?bots?|bots?|whatsapp business|whatsapp api|whatsapp marketing|(?:automatiz\w*|automatic\w*).{0,25}whatsapp|whatsapp.{0,30}(?:automatic\w*|automatiz\w*|agentes?|ia|ai|24|solo)|respuestas? automaticas?|agentes? (?:de ia |virtual(?:es)? )?(?:para|en|por) whatsapp|asistentes? virtual(?:es)? para|demostracion|demo|probar el agente|pruebe el agente|whatsapp para (?:mi |el |la )?(?:negocio|empresa|ventas|vender)|contest\w* (?:el |mi |los )?whatsapp|respond\w* (?:el |mi |los )?whatsapp|auto ?reply|whatsapp (?:agent|automation))\b/],
    ['humano',/\b(hablar (?:con|por|a)|hablo con|hablemos|hablamos|correo|e ?mail|comunicarme|contactar\w*|contacto|escribirles|escribirle|les escribo|llamar\w*|llamo|llamada|llamen|llameme|me llaman|me llamen|telefono|(?:su|el|un) numero|numero de (?:telefono|contacto|whatsapp|celular)|asesor(?:a|es)?|humano|humana|una persona|alguien (?:real|del equipo)|atencion al cliente|servicio al cliente|su whatsapp|whatsapp de ustedes|tienen whatsapp|por whatsapp|al whatsapp|talk (?:to|with)|speak (?:to|with)|call (?:you|me)|phone|contact|reach (?:you|out)|human|real person|someone|representative|sales rep|customer service|your whatsapp|message you)\b/],
    ['precio-seo',function(n){return PRICE.test(n)&&/\b(seo|posicionamiento|posicionar\w*|google|search engine|rankings?)\b/.test(n);}],
    ['precio-web',function(n){return PRICE.test(n)&&/\b(paginas?|sitios?|web|websites?|site|landing|tiendas? (?:virtual(?:es)?|online|en linea)|e ?commerce|online stores?|wordpress|shopify)\b/.test(n);}],
    ['precio',function(n){return PRICE.test(n);}],
    ['cotizar',/\b(cotizacion(?:es)?|cotizar\w*|cotizo|coticen|coticeme|propuesta|quiero (?:empezar|iniciar|arrancar|contratar\w*|el servicio|trabajar con)|contratar(?:los)?|empecemos|como empiezo|agendar|agendemos|una (?:cita|reunion|videollamada)|asesoria|quote|proposal|get started|sign me up|sign up|hire you|book (?:a )?(?:call|meeting)|schedule (?:a )?(?:call|meeting)|consultation)\b/],
    ['glosario',function(n){return /\b(glosario|diccionario|glossary|significado de|meaning of|terminos? de marketing|marketing terms?)\b/.test(n)||(ASKDEF.test(n)&&TERMS.test(n));}],
    /* trades with their own page */
    ['sector-odontologos',/\b(odontolog\w*|dentistas?|dental(?:es)?|ortodon\w*|endodon\w*|diseno de sonrisa|blanqueamiento|dentists?|orthodont\w*)\b/],
    ['sector-clinicas',/\b(clinicas?|centros? (?:de )?(?:estetic[oa]|medic[oa]|belleza)|esteticas?|medic[oa]s?|doctor(?:a|es|as)?|cirujan[oa]s?|cirugias? (?:plasticas?|esteticas?)|dermatolog\w*|ginecolog\w*|pediatr\w*|psicolog\w*|fisioterap\w*|consultorios?|ips|spa|salud|botox|depilacion|clinics?|med ?spa|aesthetic\w*|plastic surge\w*|doctors?|physicians?|healthcare|medical (?:practice|office|center))\b/],
    ['sector-inmobiliarias',/\b(inmobiliari[ao]s?|finca raiz|bienes raices|propiedad raiz|arriendos?|arrendamientos?|apartamentos?|apartaestudios?|constructoras?|proyectos? de vivienda|vivienda|avaluos?|real estate|realtors?|realty|propert(?:y|ies)|apartments?|rentals?|housing)\b/],
    ['sector-restaurantes',/\b(restaurantes?|comidas? rapidas?|domicilios?|cafeterias?|cafes?|panaderias?|pastelerias?|reposterias?|bar|bares|gastrobar\w*|pizzerias?|asaderos?|hamburgues\w*|heladerias?|cocinas? ocultas?|comida|almuerzos?|corrientazos?|restaurants?|food|bakery|bakeries|coffee shops?|catering|pizza|burgers?)\b/],
    ['sector-abogados',/\b(abogad[oa]s?|bufetes?|firmas? (?:de abogados|legal\w*|juridic\w*)|juridic[oa]s?|notarias?|litig\w*|asesoria legal|servicios legales|derecho (?:laboral|penal|de familia|comercial|civil)|lawyers?|attorneys?|law firms?|law office|legal services|legal practice)\b/],
    ['sector-moda',/\b(ropa|calzado|zapatos?|zapateri\w*|tenis|moda|boutiques?|jeans|marroquineri\w*|cuero|textil\w*|confeccion\w*|prendas|vestidos?|bolsos?|joyeri\w*|bisuteri\w*|lenceri\w*|pijamas?|uniformes|clothing|clothes|shoes?|footwear|fashion|apparel|leather|sneakers|jewelry)\b/],
    /* places */
    ['zona-chapinero',/\b(chapinero|zona t|zona g|zona rosa|chico|el nogal|la cabrera|quinta camacho|rosales|parque (?:de la )?93|calle (?:72|82|85|100)|unilago|distrito ch)\b/],
    ['zona-centro',/\b(san victorino|sanvictorino|santa fe|santafe|martires|plaza espana|paloquemao|ricaurte|san andresito|gran san|madrugon|centro de (?:la ciudad|bogota)|centro historico|centro internacional|(?:en|del) (?:el )?centro(?! comercial| medico| odontologico| de estetica| de belleza| empresarial)|downtown)\b/],
    ['zona-soacha',/\b(soacha|ciudad verde)\b/],
    ['zona-sabana',/\b(chia|cajica|zipaquira|zipa|cota|sopo|tocancipa|sabana (?:norte|centro)|la sabana)\b/],
    ['zonas',/\b(usaquen|cedritos|santa barbara|toberin|suba|niza|kennedy|corabastos|patio bonito|engativa|fontibon|zona franca|teusaquillo|barrios unidos|7 de agosto|siete de agosto|bosa|ciudad bolivar|usme|tunjuelito|puente aranda|antonio narino|restrepo|rafael uribe|san cristobal|20 de julio|candelaria|sumapaz|mosquera|funza|madrid|facatativa|la calera|sibate|tabio|tenjo|localidad(?:es)?|barrios?|zonas?|sector de|codigos? postal(?:es)?|municipios?|sabana|cundinamarca|en que (?:zonas|partes|lugares)|donde (?:trabajan|prestan|cubren)|cubren|cobertura|neighborhoods?|districts?|areas? (?:you|do you) (?:serve|cover)|which areas|what areas|service areas?|zip codes?|postal codes?|suburbs?)\b/],
    /* services */
    ['otro-servicio',/\b(aplicacion(?:es)?|apps?|software|logos?|logotipos?|branding|identidad (?:visual|corporativa)|imagen corporativa|fotograf\w*|videos?|impres\w*|volantes|tarjetas de presentacion|email marketing|correos? masivos?|sms|influencers?|print|flyers?|photography|video production)\b/],
    ['auditoria',/\b(auditorias?|auditar|diagnosticos?|revis(?:en|ar|e|an|ion) (?:mi|la|el|nuestr[oa]|mis)|analisis (?:de mi|seo|gratis|de la)|analicen|chequeo|que le falta a mi|que esta mal|audits?|checkup|check my|review my|analy[sz]e my|site review|seo report|free review)\b/],
    ['herramientas',/\b(herramientas?|calculadoras?|generador(?:es)?|creador de enlaces?|enlace de whatsapp|link de whatsapp|tools?|calculators?|generator|link builder)\b/],
    ['ia-visibilidad',/\b(chatgpt|chat gpt|gemini|perplexity|copilot|modo ia|ai mode|ai overviews?|vision(?:es)? general(?:es)?|resumen(?:es)? de ia|posicionamiento en (?:la )?(?:ia|inteligencia artificial)|visibilidad en (?:la )?ia|(?:aparecer|aparezca|salir|salga|aparezco|salgo) en (?:la |las )?(?:ia|inteligencia artificial|respuestas de ia)|que la ia (?:me |nos )?(?:recomiende|mencione|cite)|recomiend\w* (?:la ia|las ia)|busquedas? (?:con|por|en) ia|geo|aio|aeo|llms?|ai visibility|ai search|answer engine|generative engine|show up in ai|cited by ai|list[ao]s? para agentes|agent ready|agentic\w*|agentic[oa]s?)\b/],
    ['maps',/\b(perfil de empresa|google mi negocio|mi negocio en google|google my business|google business|business profile|gmb|gbp|ficha (?:de|en) google|google maps|maps|mapas?|resenas?|reviews?|opiniones|estrellas|cerca de mi|near me|seo local|local seo|waze)\b/],
    ['pauta',/\b(pauta|pautar|pauto|anuncios?|google ads|adwords|facebook ads|meta ads|instagram ads|tiktok ads|publicidad|campanas?|ppc|sem|remarketing|ads|advertis\w*|paid (?:ads|media|search|social)|campaigns?)\b/],
    ['redes',/\b(redes|instagram|facebook|tiktok|tik tok|linkedin|youtube|community manager|reels?|publicaciones|seguidores|social media|social|followers)\b/],
    ['tienda',/\b(tiendas? (?:virtual(?:es)?|online|en linea|en internet)|e ?commerce|comercio electronico|shopify|woocommerce|tiendanube|tienda nube|vtex|mercado ?libre|vender (?:por|en) (?:internet|linea)|ventas? (?:por|en) (?:internet|linea)|vender online|carrito|catalogo|online stores?|online shop|sell online|web ?shop|storefront)\b/],
    ['automatizacion',/\b(automatiza\w*|automatizo|automatice\w*|procesos|tareas repetitivas|flujos? de trabajo|crm|integraci\w+|zapier|n8n|automation|automate|workflows?|repetitive tasks)\b/],
    ['chatbot',/\bwhatsapp\b/],
    ['agentes',/\b(agentes?|ia|ai|inteligencia artificial|artificial intelligence|asistentes? virtual(?:es)?|robots?|automatic[oa]s?|gpt|agents?)\b/],
    ['seo',/\b(seo|posicionamiento|posicionar\w*|posicionad\w*|buscador(?:es)?|google|aparecer|aparezca|aparezco|salir en|salgo en|me encuentren|nos encuentren|encontrarme|encontrarnos|primer(?:os)? (?:puestos?|lugar|lugares|resultados?)|primera (?:pagina|posicion)|numero (?:uno|1)|top (?:1|3|10)|palabras? claves?|keywords?|trafico|organic[oa]|visitas|rank\w*|search|found|visibility|traffic|backlinks?|link ?building|serp|indexa\w*|search console)\b/],
    ['web',/\b(paginas?|sitios?|web|webs|landing|wordpress|wix|diseno|redisen\w*|hosting|dominios?|websites?|site|web ?design|redesign|web ?page|homepage|domain)\b/],
    ['pymes',/\b(pymes?|mipymes?|emprend\w*|negocios? pequenos?|pequen[oa]s? (?:negocio|empresa)s?|microempresa\w*|small business\w*|startups?|entrepreneur\w*)\b/],
    ['marketing',/\b(marketing|mercadeo|agencias? (?:de )?(?:publicidad|digital(?:es)?)|estrategias?)\b/],
    ['sectores',/\b(sectores|industrias?|tipos? de (?:negocios?|empresas?|clientes)|clase de (?:negocios|empresas|clientes)|nichos?|gremios?|industries|kinds? of business\w*|types? of business\w*|sectors?|verticals?|niches?)\b/],
    ['como-funciona',/\b(como funciona\w*|como trabajan|como es el proceso|proceso|pasos|metodologia|como empez\w*|por donde empez\w*|que sigue|how (?:does|do) (?:it|this|you|that) work|how it works|process|steps|how do (?:we|i) (?:start|begin)|next steps?)\b/],
    ['nosotros',/\b(cuanto tiempo llevan|cuantos anos (?:llevan|tienen)|anos de experiencia|quienes son|quien(?:es)? estan? detras|sobre ustedes|acerca de|la empresa|experiencia|trayectoria|desde cuando|hace cuanto|confiables?|confianza|referencias|casos de exito|portafolio|testimonios|about (?:you|us|the company)|experience|track record|case stud\w*|portfolio|testimonials?|references|trust\w*|legit\w*|years in business)\b/],
    ['faq',/\b(preguntas frecuentes|faqs?|dudas|otras preguntas|frequently asked)\b/],
    ['blog',/\b(blog|articulos?|guias?|leer mas|aprender|tutorial\w*|recursos|articles?|guides?|resources|learn)\b/],
    ['encontrar',/\b(mas clientes|clientes nuevos|nuevos clientes|no (?:me |nos )?llegan clientes|conseguir clientes|vender mas|mas ventas|aumentar (?:las |mis )?ventas|subir (?:las |mis )?ventas|crecer|more customers|more clients|more sales|grow my|get (?:more )?(?:clients|customers)|more leads)\b/],
    ['colombia',/\b(todo colombia|toda colombia|en colombia|de colombia|nivel nacional|todo el pais|otras ciudades|otra ciudad|fuera de bogota|medellin|cali|barranquilla|cartagena|bucaramanga|pereira|manizales|cucuta|ibague|villavicencio|santa marta|armenia|eje cafetero|antioquia|valle del cauca|nationwide|all of colombia|other cities|outside (?:of )?bogota|anywhere in colombia|colombia)\b/],
    ['zonas',/\bbogota\b/],
    ['servicios',/\b(info|informacion|mas informacion|detalles|information|more info|details|servicios?|que hacen|que ofrecen|que mas (?:hacen|ofrecen|tienen)|a que se dedican|en que (?:me |nos )?(?:pueden |puede )?ayud\w*|ayuda|opciones|menu|what do you (?:guys |all )?(?:do|offer)|services?|what can you do|help|options)\b/],
    ['gratis',/\b(gratis|gratuit[oa]s?|free|sin costo|no cuesta)\b/],
    ['mi-negocio',/\b(tengo|tenemos|soy|somos|mi (?:negocio|empresa|emprendimiento|local|marca|tienda|consultorio|oficina)|nuestro negocio|vendo|vendemos|me dedico|i have|i own|i run|we are|i m an?|i am an?|my (?:business|company|shop|store|brand|practice)|we sell|i sell)\b/],
    ['gracias',/\b(gracias|muy amable|thanks?|thank you|thx|appreciate)\b/],
    ['chao',/\b(chao|chau|adios|hasta luego|nos vemos|bye|goodbye|see you)\b/],
    ['hola',/\b(hola|holi|buenas|buenos dias|buen dia|buenas tardes|buenas noches|quiubo|que hubo|que mas|que tal|saludos|hello|hi|hey|good (?:morning|afternoon|evening)|howdy)\b/]
  ];

  /* answers that explain a term better than the glossary does */
  var EXPLAINS={seo:1,maps:1,'ia-visibilidad':1,chatbot:1,agentes:1,automatizacion:1,pauta:1,tienda:1,ley2300:1,'pagos-tienda':1,web:1,redes:1};

  /* every intent that matches, best first (no duplicates) */
  function detect(text){
    var n=norm(text),out=[],seen={},i,r,hit;
    if(!n)return out;
    for(i=0;i<RULES.length;i++){
      r=RULES[i];hit=typeof r[1]==='function'?r[1](n):r[1].test(n);
      if(hit&&!seen[r[0]]){seen[r[0]]=1;out.push(r[0]);}
    }
    /* "¿qué es el SEO?": the service answer explains it; the glossary becomes an extra link */
    if(out[0]==='glosario'){for(i=1;i<out.length;i++){if(EXPLAINS[out[i]]){out.splice(0,0,out.splice(i,1)[0]);break;}}}
    else if(out.length&&EXPLAINS[out[0]]&&!seen.glosario&&ASKDEF.test(n))out.push('glosario');
    return out;
  }
  function intent(text){var a=detect(text);return a.length?a[0]:'fallback';}

  if(typeof module==='object'&&module.exports){module.exports={norm:norm,detect:detect,intent:intent};}
  if(typeof document==='undefined')return;

  /* =====================================================================
     2. CONTENT
     ===================================================================== */
  var d=document, LANG=(d.documentElement.lang||'es').indexOf('en')===0?'en':'es', ES=LANG==='es';
  var WA='17202496588', TEL='+18004818638', TELTXT='1-800-481-8638';

  var URL_ES={home:'/',seo:'/posicionamiento-web-bogota/',local:'/seo-local-bogota/',gbp:'/perfil-de-empresa-en-google/',web:'/diseno-de-paginas-web-bogota/',shop:'/tiendas-virtuales/',ads:'/pauta-digital/',social:'/manejo-de-redes-sociales/',agents:'/agentes-de-ia-para-empresas/',wa:'/chatbot-para-whatsapp/',auto:'/automatizacion-de-procesos/',ai:'/posicionamiento-en-ia/',audit:'/auditoria-seo-gratis/',how:'/como-funciona/',steph:'/stephany/',tools:'/herramientas-gratis/',contact:'/contacto/',privacy:'/politica-de-privacidad/',about:'/quienes-somos/',faq:'/preguntas-frecuentes/',blog:'/blog/',mkt:'/marketing-digital-bogota/',pymes:'/marketing-digital-para-pymes/',
    prices:'/precios-marketing-digital-colombia/',pweb:'/cuanto-cuesta-una-pagina-web-en-colombia/',pseo:'/cuanto-cuesta-el-seo-en-colombia/',col:'/agencia-seo-colombia/',glos:'/glosario-marketing-digital/',
    zonas:'/zonas-de-bogota/',zchap:'/zonas-de-bogota/chapinero/',zcen:'/zonas-de-bogota/san-victorino-y-centro/',zsoa:'/zonas-de-bogota/soacha/',zchia:'/zonas-de-bogota/chia-y-sabana-norte/',
    iclin:'/seo-para-clinicas-y-estetica-bogota/',idont:'/marketing-para-odontologos-bogota/',iinmo:'/marketing-para-inmobiliarias-bogota/',irest:'/marketing-para-restaurantes-bogota/',iabog:'/marketing-para-abogados-bogota/',imoda:'/marketing-para-tiendas-de-moda-y-calzado-bogota/',imed:'/marketing-turismo-medico-colombia/',
    b2300:'/blog/whatsapp-marketing-ley-2300-horarios/',bpagos:'/blog/pagos-tienda-virtual-pse-nequi-bre-b/',bmodo:'/blog/modo-ia-google-colombia/',bagent:'/blog/pagina-web-lista-para-agentes-de-ia/',bgbp26:'/blog/perfil-de-empresa-google-cambios-2026/',bgmn:'/blog/google-mi-negocio/',bmaps:'/blog/como-poner-mi-negocio-en-google-maps/',bweb:'/blog/como-hacer-una-pagina-web-para-mi-negocio/',bbot:'/blog/chatbot-whatsapp-business/'};
  /* English pages that exist; anything missing here falls back to the Spanish page */
  var URL_EN={home:'/en/',seo:'/en/bogota-seo/',local:'/en/local-seo-bogota/',gbp:'/en/google-business-profile/',web:'/en/web-design-bogota/',shop:'/en/online-stores/',ads:'/en/google-and-facebook-ads/',social:'/en/social-media-management/',agents:'/en/ai-agents-for-business/',wa:'/en/whatsapp-chatbot/',auto:'/en/business-process-automation/',ai:'/en/ai-search-visibility/',audit:'/en/free-seo-audit/',how:'/en/how-it-works/',steph:'/en/stephany/',tools:'/en/free-tools/',contact:'/en/contact/',privacy:'/en/privacy-policy/',about:'/en/about/',faq:'/en/faq/',blog:'/en/blog/',mkt:'/en/digital-marketing-bogota/',pymes:'/en/marketing-for-small-business/',col:'/en/seo-agency-colombia/',imed:'/en/medical-tourism-marketing-colombia/',bgmn:'/en/blog/google-business-profile-guide/',bmaps:'/en/blog/how-to-put-my-business-on-google-maps/',bweb:'/en/blog/how-to-make-a-website-for-my-business/',bbot:'/en/blog/whatsapp-business-chatbot/'};
  function url(k){return ES?URL_ES[k]:(URL_EN[k]||URL_ES[k]);}

  var LABEL={
    es:{home:'Inicio',seo:'Posicionamiento web',local:'SEO local y Google Maps',gbp:'Perfil de Empresa en Google',web:'Diseño de páginas web',shop:'Tiendas virtuales',ads:'Pauta digital',social:'Redes sociales',agents:'Agentes de IA',wa:'Chatbot para WhatsApp',auto:'Automatización de procesos',ai:'Posicionamiento en IA',audit:'Auditoría SEO gratis',how:'Cómo funciona',steph:'Conozca a Stephany',tools:'Herramientas gratis',contact:'Contacto',privacy:'Política de privacidad',about:'Quiénes somos',faq:'Preguntas frecuentes',blog:'Blog',mkt:'Marketing digital en Bogotá',pymes:'Marketing para pymes',
      prices:'Guía de precios en Colombia',pweb:'¿Cuánto cuesta una página web?',pseo:'¿Cuánto cuesta el SEO?',col:'Agencia SEO para toda Colombia',glos:'Glosario de marketing digital',
      zonas:'Zonas de Bogotá',zchap:'Chapinero',zcen:'San Victorino y el Centro',zsoa:'Soacha',zchia:'Chía y Sabana Norte',
      iclin:'Clínicas y estética',idont:'Odontólogos',iinmo:'Inmobiliarias',irest:'Restaurantes',iabog:'Abogados',imoda:'Moda y calzado',imed:'Turismo médico',
      b2300:'WhatsApp y Ley 2300: horarios',bpagos:'Pagos: PSE, Nequi y Bre-B',bmodo:'Modo IA de Google en Colombia',bagent:'Página lista para agentes de IA',bgbp26:'Perfil de Empresa: cambios de 2026',bgmn:'Guía de Google Mi Negocio',bmaps:'Cómo salir en Google Maps',bweb:'Cómo hacer la página de su negocio',bbot:'Chatbot en WhatsApp Business'},
    en:{home:'Home',seo:'Bogotá SEO',local:'Local SEO & Google Maps',gbp:'Google Business Profile',web:'Web design',shop:'Online stores',ads:'Google & Facebook ads',social:'Social media',agents:'AI agents',wa:'WhatsApp chatbot',auto:'Process automation',ai:'AI search visibility',audit:'Free SEO audit',how:'How it works',steph:'Meet Stephany',tools:'Free tools',contact:'Contact',privacy:'Privacy policy',about:'About us',faq:'FAQ',blog:'Blog',mkt:'Digital marketing in Bogotá',pymes:'Marketing for small business',
      prices:'Colombia price guide',pweb:'What a website costs in Colombia',pseo:'What SEO costs in Colombia',col:'SEO agency for all of Colombia',glos:'Digital marketing glossary',
      zonas:'Bogotá areas',zchap:'Chapinero',zcen:'San Victorino & downtown',zsoa:'Soacha',zchia:'Chía & Sabana Norte',
      iclin:'Clinics & aesthetics',idont:'Dentists',iinmo:'Real estate',irest:'Restaurants',iabog:'Lawyers',imoda:'Fashion & footwear',imed:'Medical tourism',
      b2300:'WhatsApp & Law 2300 contact hours',bpagos:'Payments: PSE, Nequi & Bre-B',bmodo:'Google AI Mode in Colombia',bagent:'Agent-ready websites',bgbp26:'Business Profile: 2026 changes',bgmn:'Google Business Profile guide',bmaps:'How to get on Google Maps',bweb:'How to make a business website',bbot:'WhatsApp Business chatbot'}
  }[LANG];
  function link(k){return{t:LABEL[k]+(!ES&&!URL_EN[k]?' (in Spanish)':'')+' →',h:url(k)};}

  /* extra link offered when a second topic shows up in the same message */
  var EXTRA={seo:'seo',maps:'gbp',web:'web',tienda:'shop',chatbot:'wa',agentes:'agents','ia-visibilidad':'ai',pauta:'ads',redes:'social',auditoria:'audit',glosario:'glos',colombia:'col',zonas:'zonas','zona-chapinero':'zchap','zona-centro':'zcen','zona-soacha':'zsoa','zona-sabana':'zchia','sector-clinicas':'iclin','sector-odontologos':'idont','sector-inmobiliarias':'iinmo','sector-restaurantes':'irest','sector-abogados':'iabog','sector-moda':'imoda','sector-turismo-medico':'imed'};

  var BIRD='<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M21 39l-13 7 4-11z" fill="#3B6BE0"/><path d="M19 38c4-10 14-15 22-13 4 1 6 4 5 7-1 5-8 9-16 10-5 1-9 0-11-4z" fill="#1D3FA6"/><path d="M39 27.5c3.5-.5 6.5 1.5 7 4.5-2.5 2-5.5 2-8.5.6z" fill="#D2283C"/><circle cx="44" cy="25" r="6.2" fill="#1D3FA6"/><path d="M49.5 23.4L63 19.5l-12.6 6.7z" fill="#172033"/><circle cx="45.6" cy="23.8" r="1.8" fill="#fff"/><circle cx="46" cy="23.8" r=".9" fill="#172033"/><path class="wing" d="M29 32c-5-10-3-21 6-27 2.5 10 .5 19-6 27z" fill="#F6C21B"/></svg>';

  /* Market reference prices: what Colombian agencies publish, NOT this agency's prices.
     These figures repeat the quick answers of /cuanto-cuesta-el-seo-en-colombia/ and
     /cuanto-cuesta-una-pagina-web-en-colombia/ (sources and dates live there). Change them together. */
  var REF={
    es:{seo:'Como referencia del mercado (no son nuestras tarifas): según precios publicados por agencias colombianas a finales de 2026, el SEO para un negocio local está entre $650.000 y $3.000.000 COP al mes, y sube cuando se compite en todo el país. En la guía están las fuentes y qué hace subir o bajar el precio.',
        web:'Como referencia del mercado (no son nuestras tarifas): según precios publicados en Colombia a finales de 2026, una landing está entre $1.000.000 y $3.500.000 COP, una página corporativa entre $2.500.000 y $9.000.000, y una tienda virtual entre $3.500.000 y $18.000.000 o más. En la guía están las fuentes y qué incluye cada rango.'},
    en:{seo:'As a market reference (not our rates): going by prices Colombian agencies published in late 2026, SEO for a local business runs from COP 650,000 to 3,000,000 a month, and more when you compete nationwide. The guide lists the sources and what moves the price up or down.',
        web:'As a market reference (not our rates): going by prices published in Colombia in late 2026, a landing page runs from COP 1,000,000 to 3,500,000, a corporate site from COP 2,500,000 to 9,000,000, and an online store from COP 3,500,000 to 18,000,000 or more. The guide lists the sources and what each range includes.'}
  }[LANG];

  /* f flags: w = WhatsApp chip, c = call chip, q = quote form chip, n = no "proposal" chip */
  var S={
    es:{
      name:'Coli',role:'Asistente virtual de Bogotá SEO',online:'Asistente automático · Responde al instante',
      hint:'¿Le muestro cómo conseguir más clientes?',
      ph:'Escriba su pregunta…',send:'Enviar',mic:'Hablar',speak:'Leer en voz alta',close:'Cerrar',
      note:'Coli es un asistente virtual con respuestas preparadas, no una persona. Para su caso puntual, Stephany atiende por WhatsApp.',
      hello:'¡Hola! Soy Coli, el asistente virtual de Bogotá SEO. No soy una persona: le respondo al instante con lo que está publicado en el sitio y, cuando haga falta, le dejo el WhatsApp de Stephany.\n¿En qué le ayudo?',
      again:'¿En qué más le ayudo?',
      menu:[['Que me encuentren en Google','i:encontrar'],['Página web o tienda virtual','i:web'],['WhatsApp y agentes de IA','i:agentes'],['Precios de referencia','i:precio'],['Mi zona de Bogotá','i:zonas'],['Mi sector','i:sectores'],['Hablar con Stephany','i:stephany']],
      yes:'Pedir mi propuesta gratis',no:'Ahora no',wa:'Escribir por WhatsApp',call:'Llamar al '+TELTXT,form:'Formulario de cotización',mainmenu:'Ver opciones',
      A:{
        encontrar:{t:'Que lo encuentren es el primer paso. Trabajamos tres frentes:\n• Perfil de Empresa en Google (lo que mucha gente todavía llama «Google Mi Negocio»), para salir en Maps.\n• Posicionamiento web (SEO), para que su página aparezca cuando buscan lo que usted vende.\n• Visibilidad en IA, para que ChatGPT o Gemini puedan mencionarlo.\nNo prometemos el primer puesto: nadie honesto puede.',l:['seo','local','gbp','ai']},
        seo:{t:'El posicionamiento web (SEO) es mejorar su página para que Google la muestre cuando alguien busca lo que usted vende: corregir lo técnico, publicar contenido que responde preguntas reales y ganar reputación. Se mide en meses, no en días, y nadie puede garantizar el primer lugar. Lo que sí recibe es un informe mensual con datos reales.',l:['seo','audit','pseo']},
        maps:{t:'El Perfil de Empresa en Google (antes «Google Mi Negocio») es la ficha gratuita que muestra su negocio en Google Maps y en el buscador. Lo creamos, ayudamos a verificarlo, lo optimizamos y lo mantenemos activo con publicaciones y respuestas a las reseñas.',l:['gbp','local','bmaps','bgbp26']},
        'ia-visibilidad':{t:'El posicionamiento en IA busca que ChatGPT, Gemini, Perplexity y el Modo IA de Google entiendan su negocio y lo mencionen. Nadie controla esas respuestas, pero la información clara, los datos estructurados y las menciones confiables aumentan las posibilidades.',l:['ai','bmodo','bagent']},
        web:{t:'Su página tiene que mostrar en segundos por qué su negocio vale la pena: su historia, fotos reales, lo que lo diferencia y un botón de WhatsApp a la mano. Hacemos desde páginas sencillas hasta tiendas virtuales y desarrollos a la medida, pensadas primero para el celular.',l:['web','shop','pweb','bweb']},
        tienda:{t:'Diseñamos tiendas virtuales con catálogo claro, pagos locales según la pasarela que usted elija, envíos o domicilios bien explicados y pedidos por WhatsApp.',l:['shop','bpagos','pweb']},
        chatbot:{t:'Un agente de IA en WhatsApp le contesta al instante a cada cliente, resuelve las preguntas de siempre, agenda citas, toma los datos para cotizar y le pasa la conversación a una persona de su equipo cuando el caso lo necesita.\nEn la página puede probar una demostración por tipo de negocio: restaurante, consultorio odontológico, tienda de ropa o inmobiliaria.',l:['wa','bbot','b2300']},
        agentes:{t:'Los agentes de IA se encargan del trabajo repetitivo para que usted tenga tiempo para lo importante:\n• Responden de inmediato por WhatsApp y le pasan los casos a una persona.\n• Organizan archivos, arman reportes y hacen seguimiento a las cotizaciones.\n• Piden reseñas y le mandan un resumen diario.\nSiempre con reglas claras: usted aprueba antes de que salga algo importante.',l:['agents','wa','auto']},
        automatizacion:{t:'La automatización pone a un programa a hacer las tareas repetitivas (archivos, reportes, facturas, correos) siguiendo reglas que usted aprueba y con una persona revisando lo importante. El consejo: empiece por la tarea que más tiempo le quita.',l:['auto','agents']},
        pauta:{t:'Manejamos pauta en Google, Facebook e Instagram, siempre conectada a su WhatsApp y a su página para medir qué anuncio trae clientes de verdad.',l:['ads','social','prices']},
        redes:{t:'Manejamos sus redes sociales con contenido constante y conectado a su WhatsApp y a su página, para que los «me gusta» se vuelvan clientes.',l:['social','ads']},
        auditoria:{t:'Con gusto. La auditoría SEO es gratis y sin compromiso: revisamos cómo aparece su negocio en Google, en Maps y en la IA, qué tan rápida es su página en el celular y si está convirtiendo las visitas en mensajes.',l:['audit']},
        herramientas:{t:'Tenemos herramientas gratis que funcionan en su navegador: un diagnóstico de visibilidad, una calculadora de clientes perdidos por WhatsApp, un generador de mensajes para WhatsApp Business y un creador de enlaces de WhatsApp.',l:['tools']},
        'como-funciona':{t:'Así funciona, en 4 pasos:\n1. Encontrado: aparece en Google, en Maps y en la IA.\n2. Impresiona: su página muestra lo que lo hace especial.\n3. Convierte: la visita se vuelve un WhatsApp, una llamada o una cotización.\n4. Tiempo libre: los agentes de IA se encargan de lo repetitivo.\n¿Quiere que revisemos en qué paso está su negocio?',l:['how','audit'],ask:1},
        precio:{t:'No le doy un precio nuestro sin conocer su negocio: cada cotización se arma a la medida, es gratis, sin compromiso y en pesos colombianos.\nPara que tenga una referencia del mercado, armamos una guía con lo que publican las agencias en Colombia, con fuentes y fecha.',l:['prices','pseo','pweb'],f:'w'},
        'precio-seo':{t:'No le doy un precio nuestro sin conocer su negocio: la cotización es gratis, a la medida y en pesos colombianos.\n'+REF.seo,l:['pseo','prices'],f:'w'},
        'precio-web':{t:'No le doy un precio nuestro sin conocer su negocio: la cotización es gratis, a la medida y en pesos colombianos.\n'+REF.web,l:['pweb','prices'],f:'w'},
        tiempos:{t:'Depende del servicio, de su competencia y del punto de partida:\n• Perfil de Empresa en Google o pauta: se puede notar en semanas.\n• Posicionamiento orgánico (SEO): suele tomar varios meses.\n• Página web: normalmente se entrega en algunas semanas.\nNo prometemos fechas ni primeros puestos; sí le mostramos el avance cada mes y le damos tiempos estimados desde la cotización.',l:['seo','faq']},
        'vale-la-pena':{t:'Vale la pena cuando sus clientes ya buscan en Google lo que usted vende y hoy encuentran a otros. No es inmediato (el SEO se mide en meses) y nadie honesto le garantiza el primer puesto.\nLa forma de saberlo en su caso es mirar los datos: la auditoría es gratis y sin compromiso.',l:['audit','seo']},
        garantia:{t:'No. Nadie honesto puede garantizar el primer puesto en Google ni un número de ventas, porque dependen de factores que nadie controla del todo. Nuestro compromiso es trabajo serio, honestidad y un informe mensual que le muestra qué se hizo y qué se movió.',l:['faq','seo']},
        contrato:{t:'Le cuento lo que está publicado: los términos dependen del servicio y se le explican por escrito antes de empezar, en lenguaje claro. Algunos trabajos, como el SEO, necesitan meses para dar fruto, así que conviene pensarlo a mediano plazo. Usted sabe siempre qué está pagando y qué recibe.\nLas condiciones exactas de permanencia o cancelación para su caso se las confirma Stephany; prefiero no inventarle.',l:['faq'],f:'wn'},
        pago:{t:'Las cotizaciones son gratis y se hacen en pesos colombianos. Los medios de pago y la facturación dependen del servicio y prefiero no inventarle: Stephany se los confirma por escrito antes de empezar.',l:[],f:'wn'},
        'pagos-tienda':{t:'Para vender en línea en Colombia, una tienda pequeña debería recibir como mínimo PSE, tarjetas y Nequi o Daviplata por medio de una pasarela, y tener una llave Bre-B para cobrar por WhatsApp. Contra entrega ayuda cuando el cliente todavía no lo conoce. En el artículo comparamos las pasarelas, con tarifas y fuentes.\nSi su pregunta es cómo pagarnos a nosotros, eso se lo confirma Stephany.',l:['bpagos','shop']},
        ley2300:{t:'La Ley 2300 de 2023 («Dejen de fregar») solo permite escribirle a un cliente para cobranza o publicidad de lunes a viernes de 7:00 a. m. a 7:00 p. m. y los sábados de 8:00 a. m. a 3:00 p. m.; domingos y festivos, no. Además, la persona debe haber autorizado ese canal.\nContestar lo que un cliente le preguntó está exceptuado. En el artículo está el detalle con la fuente. Es información general, no asesoría legal.',l:['b2300','wa']},
        privacidad:{t:'Sus datos se tratan según la Ley 1581 de 2012: se usan para responderle y preparar lo que usted solicite, no se venden, y usted puede pedir que se actualicen, se corrijan o se eliminen. El detalle está en la política de privacidad.',l:['privacy'],f:'n'},
        oficina:{t:'Nuestra sede principal está en Denver, Colorado, y desde ahí hacemos crecer negocios en todo el mundo. A los negocios de Bogotá y de toda Colombia los atendemos por WhatsApp y videollamada, en español, con Stephany, que nació en Bogotá.',l:['steph','about'],f:'w'},
        horario:{t:'Yo le respondo a cualquier hora. Para hablar con Stephany, déjele el mensaje por WhatsApp o en el formulario y ella le escribe tan pronto pueda.\nSi lo que busca es en qué horario puede escribirles usted a sus clientes, eso lo explica el artículo sobre la Ley 2300.',l:['b2300'],f:'wq'},
        idioma:{t:'Sí: atendemos en español y en inglés, y este sitio también está en inglés.',l:[],f:'w'},
        stephany:{t:'Stephany es la persona con la que usted habla en Bogotá SEO. Nació en Bogotá, es ciudadana colombiana y tiene un deseo profundo de ayudar a los negocios colombianos a destacarse y a ser tan buenos como puedan ser.\nElla atiende en español, por WhatsApp.',l:['steph'],f:'w'},
        humano:{t:'Claro. Stephany atiende en español por WhatsApp. Si prefiere, deje sus datos aquí y ella le escribe, o llame al '+TELTXT+'.',l:[],f:'wcq'},
        bot:{t:'Soy Coli, un asistente virtual: un programa con respuestas preparadas, no una persona. Le ayudo con lo que está publicado en el sitio. Si quiere hablar con una persona, Stephany atiende por WhatsApp.',l:['steph'],f:'w'},
        zonas:{t:'Bogotá se organiza en 20 localidades y alrededor están los municipios de la Sabana. Tenemos una guía por zonas y cuatro páginas con más detalle: Chapinero, San Victorino y el Centro, Soacha, y Chía con la Sabana Norte.\n¿En qué zona queda su negocio?',l:['zonas','zchap','zcen','zsoa','zchia']},
        'zona-chapinero':{t:'Chapinero tiene su propia página. La idea central: trabajar para la gente que llega a la localidad a trabajar, a comer o a una cita, además de los residentes. Se empieza por la ubicación exacta y los horarios reales en Google, los servicios y precios escritos en su página y las reservas por WhatsApp.',l:['zchap','zonas']},
        'zona-centro':{t:'Para San Victorino y el Centro hay una página pensada en el comercio mayorista: catálogo con referencias, compra mínima, tallas, precio por cantidad y envíos claros. Después vienen el WhatsApp que consulta inventario y una tienda virtual para los pedidos repetidos.',l:['zcen','zonas']},
        'zona-soacha':{t:'Soacha tiene su propia página. Lo primero: que su ficha de Google diga Soacha, Cundinamarca, y no Bogotá, con teléfono atendido, fotos propias y los barrios que cubre. Después, WhatsApp Business y una página sencilla.',l:['zsoa','zonas']},
        'zona-sabana':{t:'Chía, Cajicá, Zipaquirá, Cota, Sopó y Tocancipá están en la página de Chía y Sabana Norte. La clave en la Sabana es separar dos públicos: los residentes que buscan servicios sin bajar a Bogotá y los visitantes de fin de semana.',l:['zchia','zonas']},
        colombia:{t:'Sí: trabajamos con negocios de Bogotá y de toda Colombia. Si usted atiende en una sola ciudad, lo primero es el Perfil de Empresa y una página que hable de su zona; si despacha a todo el país, lo primero son las categorías, los envíos y los pagos.',l:['col','zonas']},
        sectores:{t:'Tenemos guías por sector: clínicas y estética, odontólogos, inmobiliarias, restaurantes, abogados, tiendas de moda y calzado, y turismo médico. Si el suyo no está, cuénteme a qué se dedica.',l:['iclin','idont','iinmo','irest','iabog','imoda','imed']},
        'sector-clinicas':{t:'Para clínicas, consultorios y centros de estética hay una página aparte: Perfil de Empresa por sede, páginas claras por tratamiento, reseñas reales, la habilitación a la vista y un WhatsApp que agenda valoraciones sin dar consejo médico.',l:['iclin','imed']},
        'sector-odontologos':{t:'Para odontólogos hay una guía aparte. Empieza por el Perfil de Empresa en Google del consultorio, sigue con una página para cada tratamiento que usted de verdad quiere atender y termina en un WhatsApp que agenda y recuerda las citas. No prometemos posiciones ni una cantidad de pacientes.',l:['idont','iclin']},
        'sector-inmobiliarias':{t:'Para inmobiliarias la idea es sumarles a los portales un canal propio: Perfil de Empresa por oficina, una página rápida con fichas y botón de WhatsApp, páginas útiles por barrio y proyecto, y un agente que responda y califique a los interesados al instante.',l:['iinmo']},
        'sector-restaurantes':{t:'Para restaurantes hay una guía aparte. El marketing de un restaurante se gana en cuatro sitios: Google Maps (fotos, horario y reseñas), una carta en texto que abra rápido en el celular, los domicilios (aplicación y canal propio) y un WhatsApp que tome bien el pedido. La pauta viene después.',l:['irest','gbp']},
        'sector-abogados':{t:'Para abogados hay una guía aparte, porque la publicidad de los abogados tiene límites propios (Ley 1123 de 2007; el detalle y la fuente están en la guía). Lo que mejor encaja: una página sobria por cada asunto, un Perfil de Empresa con datos exactos y una recepción por WhatsApp que ordena la consulta sin dar conceptos.',l:['iabog']},
        'sector-moda':{t:'Para tiendas de ropa y calzado hay una guía aparte. Lo primero es quitarle dudas al comprador: talla en centímetros, material, precio, tiempo de entrega y cómo se hace un cambio. Con eso escrito, el mismo producto sirve para Google, Instagram y WhatsApp.',l:['imoda','shop']},
        'sector-turismo-medico':{t:'Para clínicas y odontólogos que atienden pacientes del exterior hay una guía de turismo médico. Se trata de resolver, en el idioma del paciente, lo que le preocupa de tratarse lejos de casa: quién lo atiende, si la sede está habilitada, qué incluye el valor, cuántos días debe quedarse y quién le responde al volver. No hacemos promesas médicas.',l:['imed','iclin','idont']},
        'mi-negocio':{t:'¡Qué bien! Para la mayoría de negocios recomendamos avanzar en orden: Perfil de Empresa en Google, WhatsApp, página web, contenido, pauta y automatización.\nCuénteme a qué se dedica y en qué zona queda, y le muestro lo que le sirve.',l:['pymes','audit']},
        pymes:{t:'Para conseguir clientes con poco presupuesto, una pyme debe avanzar en orden: Perfil de Empresa en Google, WhatsApp, página web, contenido, pauta y automatización. Le ayudamos a armar un plan de 90 días y a medir qué funciona.',l:['pymes','tools']},
        marketing:{t:'Hacemos marketing digital completo: que lo encuentren en Google y en Maps, una página que convierta, pauta, redes y agentes de IA que atiendan su WhatsApp.',l:['mkt','how']},
        nosotros:{t:'Bogotá SEO ayuda a negocios de Bogotá y de toda Colombia a crecer en internet. La relación con cada cliente la lleva Stephany, en español; la sede principal queda en Denver y desde ahí hacemos crecer negocios en todo el mundo.',l:['about','steph']},
        faq:{t:'En las preguntas frecuentes están los tiempos, las cotizaciones, los contratos, la inteligencia artificial y el manejo de sus datos.',l:['faq']},
        blog:{t:'En el blog hay guías prácticas para negocios en Colombia. Las más recientes:',l:['b2300','bpagos','bmodo','blog']},
        glosario:{t:'En el glosario explicamos los términos de marketing digital en español de verdad: pauta, SEO, lead, conversión y los demás, con ejemplos de acá.',l:['glos']},
        servicios:{t:'Esto es lo que hacemos: que lo encuentren en Google, en Maps y en la IA; páginas web y tiendas virtuales; pauta y redes; y agentes de IA que atienden su WhatsApp y automatizan lo repetitivo.',menu:1},
        gratis:{t:'Son gratis y sin compromiso: la cotización, la auditoría SEO y las herramientas del sitio.',l:['audit','tools']},
        'otro-servicio':{t:'Ese servicio no lo veo publicado en el sitio, así que prefiero no decirle ni que sí ni que no. Stephany se lo confirma por WhatsApp.',l:[],f:'wn'},
        gracias:{t:'¡Con mucho gusto!',menu:1},
        chao:{t:'¡Hasta pronto! Aquí quedo por si necesita algo más.',l:[],f:'wn'},
        ok:{t:'Listo. ¿Le ayudo con algo más?',menu:1},
        si:{t:'¡Listo! ¿Sobre qué le cuento?',menu:1},
        no:{t:'Listo, sin problema. Aquí quedo por si necesita algo.',menu:1},
        fallback:{t:'Esa no la tengo todavía y prefiero no inventarle. Stephany se la resuelve por WhatsApp, o puede dejar sus datos en el formulario de cotización.',l:[],f:'wq'}
      },
      capGo:'Con gusto. Son 5 datos y al final usted decide si lo envío. Puede escribir «cancelar» cuando quiera.',
      q:[['nombre','¿Cómo se llama usted?'],['negocio','¿Cómo se llama su negocio y a qué se dedica?'],['whatsapp','¿A qué número de WhatsApp o celular le escribimos? (con indicativo; por ejemplo, +57 300…)'],['zona','¿En qué ciudad o localidad queda su negocio? (por ejemplo: Chapinero, Suba, Soacha, Medellín)'],['necesidad','Último: ¿qué le gustaría lograr? (más clientes, página nueva, WhatsApp automático…)']],
      badname:'¿Me regala su nombre, por favor?',
      badphone:'Ese número se ve incompleto. ¿Me lo escribe de nuevo con el indicativo?',
      back:'Sigamos con sus datos.',
      recap:'Le confirmo lo que voy a enviar:',
      rl:{nombre:'Nombre',negocio:'Negocio',whatsapp:'WhatsApp',zona:'Ciudad o zona',necesidad:'Qué busca'},
      consentText:'Autorizo el tratamiento de mis datos personales según la política de privacidad de Bogotá SEO (Ley 1581 de 2012), para responder mi solicitud y preparar mi cotización.',
      consentAsk:'Para enviarlo necesito su autorización: «{c}»\nPuede leer la política en el enlace de abajo. ¿Autoriza y lo envío?',
      readPolicy:'Leer la política de privacidad',
      sendit:'Sí, autorizo y enviar',cancel:'Cancelar',
      consentAgain:'Para enviarlo necesito que toque «Sí, autorizo y enviar» o que escriba «sí». Si prefiere no enviarlo, toque «Cancelar».',
      cancelled:'Listo: no envié nada y borré esos datos de este chat.',
      retry:'Intentar de nuevo',
      sent:'¡Listo! Ya le llegó al equipo. Stephany o alguien del equipo le escribe por WhatsApp tan pronto pueda.\nSi quiere adelantar, escríbanos ahora:',
      fail:'Uy, no pude confirmar el envío. Llámenos al '+TELTXT+' o escríbanos directo por WhatsApp:',
      wamsg:'Hola Stephany, vengo de bogotaseo.com (chat Coli) y quiero más información.',
      noMic:'Su navegador no permite dictar por voz. Puede escribir su pregunta.',
      who:{b:'Coli: ',m:'Usted: '},
      lead:{biz:'Negocio: ',zone:'Ciudad o zona: ',need:'Qué busca: ',topics:'Temas consultados en el chat: ',auth:'Autorización de datos: Sí. Texto aceptado: "',when:'Fecha y hora (UTC): ',src:'(Chat Coli)'}
    },
    en:{
      name:'Coli',role:'Bogotá SEO virtual assistant',online:'Automated assistant · Replies instantly',
      hint:'Want me to show you how to get more customers?',
      ph:'Type your question…',send:'Send',mic:'Speak',speak:'Read aloud',close:'Close',
      note:'Coli is a virtual assistant with prepared answers, not a person. For your specific case, Stephany answers on WhatsApp.',
      hello:"Hi! I'm Coli, the Bogotá SEO virtual assistant. I'm not a person: I answer right away with what is published on this site and, when you need more, I'll point you to Stephany on WhatsApp.\nHow can I help?",
      again:'What else can I help with?',
      menu:[['Get found on Google','i:encontrar'],['Website or online store','i:web'],['WhatsApp & AI agents','i:agentes'],['Reference prices','i:precio'],['My area of Bogotá','i:zonas'],['My industry','i:sectores'],['Talk to Stephany','i:stephany']],
      yes:'Get my free proposal',no:'Not now',wa:'Message on WhatsApp',call:'Call '+TELTXT,form:'Quote form',mainmenu:'See options',
      A:{
        encontrar:{t:'Getting found is step one. We work on three fronts:\n• Google Business Profile (many people in Colombia still call it "Google Mi Negocio"), so you show up on Maps.\n• Website SEO, so your site appears when people search for what you sell.\n• AI visibility, so ChatGPT or Gemini can mention you.\nWe never promise the #1 spot: no honest agency can.',l:['seo','local','gbp','ai']},
        seo:{t:'SEO is the work of improving your site so Google shows it when someone searches for what you sell: fixing the technical side, publishing content that answers real questions and earning reputation. It is measured in months, not days, and nobody can guarantee first place. What you do get is a monthly report with real data.',l:['seo','audit','pseo']},
        maps:{t:'Google Business Profile (formerly "Google My Business") is the free listing that shows your business on Google Maps and in Search. We create it, help verify it, optimize it and keep it active with posts and review replies.',l:['gbp','local','bmaps','bgbp26']},
        'ia-visibilidad':{t:'AI visibility is about helping ChatGPT, Gemini, Perplexity and Google AI Mode understand and mention your business. Nobody controls those answers, but clear information, structured data and trustworthy mentions improve the odds.',l:['ai','bmodo','bagent']},
        web:{t:'Your site has to show in seconds why your business is worth it: your story, real photos, what makes you different and a WhatsApp button within reach. We build everything from simple sites to online stores and custom builds, designed phone-first.',l:['web','shop','pweb','bweb']},
        tienda:{t:'We design online stores with a clear catalog, local payment methods through the gateway you choose, shipping or delivery explained plainly, and orders by WhatsApp.',l:['shop','bpagos','pweb']},
        chatbot:{t:'An AI agent on WhatsApp answers every customer right away, handles the everyday questions, books appointments, collects the details for a quote and hands the conversation to a person on your team when the case calls for it.\nOn the page you can try a demo by type of business: restaurant, dental office, clothing store or real estate agency.',l:['wa','bbot','b2300']},
        agentes:{t:'AI agents take over the repetitive work so you have time for what matters:\n• They reply instantly on WhatsApp and hand cases to a person.\n• They organize files, build reports and follow up on quotes.\n• They request reviews and send you a daily summary.\nAlways with clear rules: you approve before anything important goes out.',l:['agents','wa','auto']},
        automatizacion:{t:'Automation puts a program in charge of repetitive tasks (files, reports, invoices, emails), following rules you approve and with a person reviewing what matters. Our advice: start with the task that eats the most time.',l:['auto','agents']},
        pauta:{t:'We manage ads on Google, Facebook and Instagram, always connected to your WhatsApp and your site so you can see which ad brings real customers.',l:['ads','social','prices']},
        redes:{t:'We manage your social media with steady content connected to your WhatsApp and your site, so likes turn into customers.',l:['social','ads']},
        auditoria:{t:'Happy to. The SEO audit is free and comes with no obligation: we review how your business shows up on Google, Maps and AI, how fast your site loads on a phone, and whether visits are turning into messages.',l:['audit']},
        herramientas:{t:'We have free tools that run in your browser: a visibility checkup, a lost-customers-on-WhatsApp calculator, a WhatsApp Business message generator and a WhatsApp link builder.',l:['tools']},
        'como-funciona':{t:"Here's how it works, in 4 steps:\n1. Found: you show up on Google, Maps and AI.\n2. Wow: your site shows what makes you special.\n3. Convert: the visit becomes a WhatsApp chat, a call or a quote request.\n4. Free time: AI agents handle the repetitive work.\nWant us to check which step your business is on?",l:['how','audit'],ask:1},
        precio:{t:"I won't quote one of our prices without knowing your business: every quote is custom, free, with no obligation, and in Colombian pesos.\nFor a market reference, we put together a guide with what agencies in Colombia publish, with sources and dates.",l:['prices','pseo','pweb'],f:'w'},
        'precio-seo':{t:"I won't quote one of our prices without knowing your business: the quote is free, custom and in Colombian pesos.\n"+REF.seo,l:['pseo','prices'],f:'w'},
        'precio-web':{t:"I won't quote one of our prices without knowing your business: the quote is free, custom and in Colombian pesos.\n"+REF.web,l:['pweb','prices'],f:'w'},
        tiempos:{t:'It depends on the service, your competition and your starting point:\n• Google Business Profile or ads: you can notice changes in weeks.\n• Organic rankings (SEO): usually several months.\n• A website: normally delivered in a few weeks.\nWe do not promise dates or first places; we do show you progress every month and give estimated timelines with the quote.',l:['seo','faq']},
        'vale-la-pena':{t:'It is worth it when your customers already search Google for what you sell and find someone else today. It is not instant (SEO is measured in months) and no honest agency guarantees first place.\nThe way to know for your case is to look at the data: the audit is free, with no obligation.',l:['audit','seo']},
        garantia:{t:'No. No honest agency can guarantee the top spot on Google or a number of sales, because they depend on factors nobody fully controls. What we commit to is serious work, honesty and a monthly report that shows what was done and what moved.',l:['faq','seo']},
        contrato:{t:"Here is what is published: terms depend on the service and are explained to you in writing before starting, in plain language. Some work, like SEO, needs months to pay off, so it is best to think mid-term. You always know what you are paying for and what you get.\nThe exact commitment or cancellation terms for your case come from Stephany; I'd rather not guess.",l:['faq'],f:'wn'},
        pago:{t:"Quotes are free and written in Colombian pesos. Payment methods and invoicing depend on the service, and I'd rather not guess: Stephany confirms them in writing before anything starts.",l:[],f:'wn'},
        'pagos-tienda':{t:'To sell online in Colombia, a small store should take at least PSE bank debit, cards and Nequi or Daviplata through a payment gateway, and have a Bre-B key to collect over WhatsApp. Cash on delivery helps when the customer does not know you yet. The article compares gateways, with fees and sources.\nIf your question is how to pay us, Stephany confirms that.',l:['bpagos','shop']},
        ley2300:{t:'Colombia\'s Law 2300 of 2023 (known as "Dejen de fregar") only allows contacting a customer for collections or advertising Monday to Friday 7:00 a.m. to 7:00 p.m. and Saturdays 8:00 a.m. to 3:00 p.m.; never on Sundays or public holidays. The person must also have authorized that channel.\nAnswering what a customer asked you is exempt. The article has the details and the source. This is general information, not legal advice.',l:['b2300','wa']},
        privacidad:{t:'Your data is handled under Colombian Law 1581 of 2012: it is used to answer you and prepare what you request, it is not sold, and you can ask to have it updated, corrected or deleted. The details are in the privacy policy.',l:['privacy'],f:'n'},
        oficina:{t:'We are headquartered in Denver, Colorado, growing businesses worldwide. Businesses in Bogotá and across Colombia work with us by WhatsApp and video call, in Spanish or English, with Stephany, who was born in Bogotá.',l:['steph','about'],f:'w'},
        horario:{t:'I answer at any hour. To talk to Stephany, leave a message on WhatsApp or in the form and she will write back as soon as she can.\nIf you are asking when you may message your own customers in Colombia, the Law 2300 article covers that.',l:['b2300'],f:'wq'},
        idioma:{t:'Yes: we work in English and Spanish, and this site is available in both.',l:[],f:'w'},
        stephany:{t:'Stephany is the person you talk to at Bogotá SEO. She was born in Bogotá, is a Colombian citizen, and has a deep desire to help Colombian businesses excel and be as good as they can be.\nShe answers on WhatsApp, in Spanish or English.',l:['steph'],f:'w'},
        humano:{t:'Of course. Stephany answers on WhatsApp. If you prefer, leave your details here and she will write to you, or call '+TELTXT+'.',l:[],f:'wcq'},
        bot:{t:"I'm Coli, a virtual assistant: a program with prepared answers, not a person. I can help with what is published on this site. If you would like to talk to a person, Stephany answers on WhatsApp.",l:['steph'],f:'w'},
        zonas:{t:'Bogotá is organized into 20 localidades (districts), with the Sabana towns around it. We have an area guide and four detailed pages: Chapinero, San Victorino and downtown, Soacha, and Chía with Sabana Norte.\nWhich area is your business in?',l:['zonas','zchap','zcen','zsoa','zchia']},
        'zona-chapinero':{t:'Chapinero has its own page. The core idea: work for the people who come to the district to work, eat or keep an appointment, as well as residents. It starts with an exact location and real hours on Google, services and prices written on your site, and bookings by WhatsApp.',l:['zchap','zonas']},
        'zona-centro':{t:'For San Victorino and downtown there is a page built around wholesale trade: a catalog with item codes, minimum order, sizes, price by quantity and clear shipping. Then come a WhatsApp line that checks stock and an online store for repeat orders.',l:['zcen','zonas']},
        'zona-soacha':{t:'Soacha has its own page. First step: your Google listing should say Soacha, Cundinamarca, not Bogotá, with a phone someone answers, your own photos and the neighborhoods you cover. Then WhatsApp Business and a simple website.',l:['zsoa','zonas']},
        'zona-sabana':{t:'Chía, Cajicá, Zipaquirá, Cota, Sopó and Tocancipá are covered on the Chía and Sabana Norte page. The key there is to separate two audiences: residents who want services without driving into Bogotá, and weekend visitors.',l:['zchia','zonas']},
        colombia:{t:'Yes: we work with businesses in Bogotá and across Colombia. If you serve one city, the Business Profile and a page about your area come first; if you ship nationwide, categories, shipping and payments come first.',l:['col','zonas']},
        sectores:{t:'We have guides by industry: clinics and aesthetics, dentists, real estate, restaurants, lawyers, fashion and footwear stores, and medical tourism. If yours is not listed, tell me what you do.',l:['iclin','idont','iinmo','irest','iabog','imoda','imed']},
        'sector-clinicas':{t:'For clinics, medical practices and aesthetic centers there is a dedicated page: a Business Profile per location, clear pages per treatment, real reviews, your license visible, and a WhatsApp line that books consultations without giving medical advice.',l:['iclin','imed']},
        'sector-odontologos':{t:'For dentists there is a dedicated guide. It starts with the office\'s Google Business Profile, continues with a page for each treatment you really want to offer, and ends with a WhatsApp line that books and reminds patients of appointments. We do not promise rankings or a number of patients.',l:['idont','imed']},
        'sector-inmobiliarias':{t:'For real estate agencies the idea is to add a channel of your own next to the portals: a Business Profile per office, a fast site with listings and a WhatsApp button, useful pages by neighborhood and project, and an agent that answers and qualifies leads right away.',l:['iinmo']},
        'sector-restaurantes':{t:'For restaurants there is a dedicated guide. Restaurant marketing is won in four places: Google Maps (photos, hours and reviews), a text menu that opens fast on a phone, delivery (apps and your own channel) and a WhatsApp line that takes the order properly. Ads come after that.',l:['irest','gbp']},
        'sector-abogados':{t:'For lawyers there is a dedicated guide, because legal advertising in Colombia has its own limits (Law 1123 of 2007; details and source are in the guide). What fits best: a sober page per practice area, a Business Profile with exact details and a WhatsApp intake that organizes the inquiry without giving legal opinions.',l:['iabog']},
        'sector-moda':{t:'For clothing and footwear stores there is a dedicated guide. The first job is to remove the buyer\'s doubts: size in centimeters, material, price, delivery time and how exchanges work. Once that is written, the same product works on Google, Instagram and WhatsApp.',l:['imoda','shop']},
        'sector-turismo-medico':{t:'For clinics and dentists who treat patients from abroad there is a medical tourism guide. It is about answering, in the patient\'s language, what worries them about treatment far from home: who treats them, whether the facility is licensed, what the price includes, how many days they must stay and who answers once they are back. We make no medical promises.',l:['imed','iclin','idont']},
        'mi-negocio':{t:'Great! For most businesses we recommend moving in order: Google Business Profile, WhatsApp, website, content, ads and automation.\nTell me what you do and where you are, and I will show you what fits.',l:['pymes','audit']},
        pymes:{t:'To win customers on a small budget, a small business should move in order: Google Business Profile, WhatsApp, website, content, ads and automation. We help you build a 90-day plan and measure what works.',l:['pymes','tools']},
        marketing:{t:'We do full digital marketing: getting you found on Google and Maps, a site that converts, ads, social media and AI agents that answer your WhatsApp.',l:['mkt','how']},
        nosotros:{t:'Bogotá SEO helps businesses in Bogotá and across Colombia grow online. Stephany leads the relationship with every client; we are headquartered in Denver, growing businesses worldwide.',l:['about','steph']},
        faq:{t:'The FAQ covers timelines, quotes, contracts, artificial intelligence and how your data is handled.',l:['faq']},
        blog:{t:'The blog has practical guides for businesses in Colombia. Some of the latest:',l:['b2300','bpagos','bmodo','blog']},
        glosario:{t:'The glossary (in Spanish) explains digital marketing terms in plain words: pauta, SEO, lead, conversion and the rest, with Colombian examples.',l:['glos']},
        servicios:{t:'Here is what we do: get you found on Google, Maps and AI; websites and online stores; ads and social media; and AI agents that answer your WhatsApp and automate repetitive work.',menu:1},
        gratis:{t:'These are free, with no obligation: the quote, the SEO audit and the tools on this site.',l:['audit','tools']},
        'otro-servicio':{t:"I don't see that service published on the site, so I'd rather not say yes or no. Stephany can confirm on WhatsApp.",l:[],f:'wn'},
        gracias:{t:'My pleasure!',menu:1},
        chao:{t:"See you soon! I'm here if you need anything else.",l:[],f:'wn'},
        ok:{t:'Got it. Anything else I can help with?',menu:1},
        si:{t:'Great! What would you like to know about?',menu:1},
        no:{t:"No problem. I'm here if you need anything.",menu:1},
        fallback:{t:"I don't have that one yet and I'd rather not guess. Stephany can answer it on WhatsApp, or you can leave your details in the quote form.",l:[],f:'wq'}
      },
      capGo:'Happy to. It takes 5 details and you decide at the end whether I send it. Type "cancel" at any time.',
      q:[['nombre',"What's your name?"],['negocio',"What's your business called and what does it do?"],['whatsapp','Which WhatsApp or phone number should we message? (with country code, e.g. +57 300…)'],['zona','Which city or area is your business in? (for example: Chapinero, Suba, Soacha, Medellín)'],['necesidad','Last one: what would you like to achieve? (more customers, a new site, automated WhatsApp…)']],
      badname:'Could you tell me your name, please?',
      badphone:'That number looks incomplete. Could you type it again with the country code?',
      back:"Let's continue with your details.",
      recap:'Here is what I am about to send:',
      rl:{nombre:'Name',negocio:'Business',whatsapp:'WhatsApp',zona:'City or area',necesidad:'Goal'},
      consentText:'I authorize the processing of my personal data under the Bogotá SEO privacy policy (Colombian Law 1581 of 2012), to answer my request and prepare my quote.',
      consentAsk:'To send it I need your authorization: "{c}"\nYou can read the policy at the link below. Do you authorize it and want me to send it?',
      readPolicy:'Read the privacy policy',
      sendit:'Yes, I authorize and send',cancel:'Cancel',
      consentAgain:'To send it, tap "Yes, I authorize and send" or type "yes". If you would rather not send it, tap "Cancel".',
      cancelled:'Done: I sent nothing and cleared those details from this chat.',
      retry:'Try again',
      sent:"Done! The team has it. Stephany or someone on the team will message you on WhatsApp as soon as they can.\nIf you'd like to get started now, message us:",
      fail:"Oops, I couldn't confirm that it was sent. Please call "+TELTXT+' or message us directly on WhatsApp:',
      wamsg:'Hi Stephany, I found you on bogotaseo.com (Coli chat) and would like more information.',
      noMic:"Your browser doesn't support voice input. You can type your question.",
      who:{b:'Coli: ',m:'You: '},
      lead:{biz:'Business: ',zone:'City or area: ',need:'Goal: ',topics:'Topics asked in the chat: ',auth:'Data authorization: Yes. Accepted text: "',when:'Date and time (UTC): ',src:'(Coli chat)'}
    }
  }[LANG];

  var waLink='https://wa.me/'+WA+'?text='+encodeURIComponent(S.wamsg);
  function formHref(){return d.getElementById('cotizar')?'#cotizar':url('contact');}

  /* =====================================================================
     3. STATE (kept in sessionStorage so the chat survives a page change)
     ===================================================================== */
  var KEY='coli_v2', T0=Date.now();
  var st={open:false,started:false,cap:-1,lead:{},speak:false,expect:'',chips:null,log:[],topics:[],lang:LANG};
  function save(){
    try{sessionStorage.setItem(KEY,JSON.stringify({open:st.open,started:st.started,cap:st.cap,lead:st.lead,expect:st.expect,chips:st.chips,log:st.log.slice(-60),topics:st.topics,lang:LANG}));}catch(e){}
  }
  function load(){
    try{var o=JSON.parse(sessionStorage.getItem(KEY)||'null');if(!o||typeof o!=='object'||!o.started||!(Array.isArray(o.log)))return null;return o;}catch(e){return null;}
  }

  /* =====================================================================
     4. INTERFACE
     ===================================================================== */
  function el(tag,cls,text){var e=d.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function attrs(e,o){for(var k in o){if(Object.prototype.hasOwnProperty.call(o,k))e.setAttribute(k,o[k]);}return e;}
  var ICON={
    spk:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12"/></svg>',
    mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>',
    send:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 20.5l18-8.5L3 3.5l2.5 7L15 12l-9.5 1.5z"/></svg>'
  };

  /* collapsed tab: keeps the hummingbird's own shape */
  var tab=attrs(el('button'),{id:'coli-tab',type:'button','aria-label':S.name+': '+S.role,'aria-expanded':'false','aria-controls':'coli'});
  tab.innerHTML=BIRD;var dot=el('span','dot');tab.appendChild(dot);
  var hint=attrs(el('div',null,S.hint),{id:'coli-hint'});
  var box=attrs(el('section'),{id:'coli',role:'dialog','aria-modal':'false','aria-label':S.name+': '+S.role});

  var head=el('div','coli__head');head.innerHTML=BIRD;
  var hd=el('div');hd.appendChild(el('b',null,S.name+' · '+S.role));
  var sm=el('small');sm.appendChild(el('i'));sm.appendChild(d.createTextNode(S.online));hd.appendChild(sm);head.appendChild(hd);
  var toolsEl=el('div','coli__tools');
  var spkBtn=attrs(el('button','spk'),{type:'button','aria-pressed':'false',title:S.speak,'aria-label':S.speak});spkBtn.innerHTML=ICON.spk;
  var xBtn=attrs(el('button','x','×'),{type:'button','aria-label':S.close});
  toolsEl.appendChild(spkBtn);toolsEl.appendChild(xBtn);head.appendChild(toolsEl);

  var progWrap=attrs(el('div','coli__prog'),{'aria-hidden':'true'}), prog=el('i');progWrap.appendChild(prog);
  var msgs=attrs(el('div','coli__msgs'),{role:'log','aria-live':'polite','aria-relevant':'additions'});

  /* not a <form>: nothing here is a page form submit, so analytics never counts a chat line as a lead */
  var foot=attrs(el('div','coli__foot'),{role:'group','aria-label':S.ph});
  var honey=attrs(el('input','vh'),{type:'text',name:'_honey',tabindex:'-1',autocomplete:'off','aria-hidden':'true'});
  var lab=attrs(el('label','vh',S.ph),{'for':'coli-in'});
  var inp=attrs(el('input'),{id:'coli-in',type:'text',autocomplete:'off',maxlength:'300',placeholder:S.ph,enterkeyhint:'send'});
  var micBtn=attrs(el('button','mic'),{type:'button','aria-label':S.mic,title:S.mic});micBtn.innerHTML=ICON.mic;
  var sendBtn=attrs(el('button'),{type:'button','aria-label':S.send});sendBtn.innerHTML=ICON.send;
  foot.appendChild(honey);foot.appendChild(lab);foot.appendChild(inp);foot.appendChild(micBtn);foot.appendChild(sendBtn);

  box.appendChild(head);box.appendChild(progWrap);box.appendChild(msgs);box.appendChild(foot);box.appendChild(el('div','coli__note',S.note));
  d.body.appendChild(hint);d.body.appendChild(box);d.body.appendChild(tab);

  function scroll(){msgs.scrollTop=msgs.scrollHeight;}
  function bubble(text,who){
    var m=el('div','m m--'+who);
    m.appendChild(el('span','vh',who==='bot'?S.who.b:S.who.m));
    m.appendChild(d.createTextNode(text));
    msgs.appendChild(m);scroll();return m;
  }
  function add(text,who){st.log.push({w:who==='bot'?'b':'m',t:text});save();return bubble(text,who);}
  function say(text,delay){
    /* logged first, so a page change while "typing" does not lose the line */
    st.log.push({w:'b',t:text});save();
    return new Promise(function(res){
      var t=el('div','typing');t.appendChild(el('span'));t.appendChild(el('span'));t.appendChild(el('span'));msgs.appendChild(t);scroll();
      setTimeout(function(){if(t.parentNode)t.parentNode.removeChild(t);bubble(text,'bot');speakOut(text);res();},delay==null?Math.min(450+text.length*5,1300):delay);
    });
  }

  /* chips are plain data ({t,h}=link, {t,a}=action) so the last row can be rebuilt after a page change */
  var liveRow=null;
  function retire(){
    if(!liveRow)return;
    var bs=liveRow.querySelectorAll('button'),i;
    for(i=bs.length-1;i>=0;i--)bs[i].parentNode.removeChild(bs[i]);
    if(!liveRow.querySelector('a')&&liveRow.parentNode)liveRow.parentNode.removeChild(liveRow);
    liveRow=null;
  }
  function drawRow(list){
    var c=el('div','chips');
    list.forEach(function(it){
      var e;
      if(it.h){
        e=el('a',it.wa?'wa':null,it.t);e.href=it.h;
        if(it.nw){e.target='_blank';e.rel='noopener';}
        else e.addEventListener('click',function(){
          if(it.tel)return;
          if(it.h.charAt(0)==='#'){close(true);}
          else if(window.innerWidth<900){st.open=false;}
          save();
        });
      }else{
        e=attrs(el('button',null,it.t),{type:'button'});
        e.addEventListener('click',function(){archive();add(it.t,'me');act(it.a);});
      }
      c.appendChild(e);
    });
    msgs.appendChild(c);scroll();return c;
  }
  /* the row stops being live: its buttons go, its links stay in the history */
  function archive(){
    retire();
    if(st.chips){var old=st.chips.filter(function(x){return x.h;});if(old.length)st.log.push({w:'c',c:old});}
    st.chips=null;
  }
  function chips(list){archive();st.chips=list;save();liveRow=drawRow(list);}
  var C={
    wa:function(){return{t:S.wa,h:waLink,wa:1,nw:1};},
    call:function(){return{t:S.call,h:'tel:'+TEL,tel:1};},
    form:function(){return{t:S.form+' →',h:formHref()};},
    cap:function(){return{t:S.yes,a:'cap'};},
    menu:function(){return{t:S.mainmenu,a:'menu'};}
  };
  function menuChips(){return S.menu.map(function(m){return{t:m[0],a:m[1]};});}
  function menu(){chips(menuChips());}

  function note(id){if(id&&st.topics.indexOf(id)<0&&!/^(si|no|ok|hola|gracias|chao|fallback|servicios|bot)$/.test(id)){st.topics.push(id);if(st.topics.length>8)st.topics.shift();}}

  /* answer one intent; ids = everything detected in the message (for extra links) */
  function respond(id,ids){
    if(id==='hola'){st.expect='';return say(S.hello).then(menu);}
    if(id==='cotizar'){return startCap();}
    var a=S.A[id]||S.A.fallback, f=a.f||'';
    note(id);st.expect=a.ask?'offer':'';save();
    return say(a.t).then(function(){
      if(a.menu){menu();return;}
      var row=(a.l||[]).map(link), have={}, n=0;
      (a.l||[]).forEach(function(k){have[k]=1;});
      (ids||[]).forEach(function(x){var k=EXTRA[x];if(x!==id&&k&&!have[k]&&n<2){have[k]=1;n++;row.push(link(k));}});
      if(id==='idioma')row.push({t:(ES?'English version':'Versión en español')+' →',h:ES?'/en/':'/'});
      if(f.indexOf('w')>=0)row.push(C.wa());
      if(f.indexOf('c')>=0)row.push(C.call());
      if(f.indexOf('q')>=0)row.push(C.form());
      if(f.indexOf('n')<0)row.push(C.cap());
      row.push(C.menu());
      chips(row);
    });
  }

  /* ---------- lead capture ---------- */
  function setProg(){prog.style.width=(st.cap<0?(st.cap===-2?100:0):Math.round(st.cap/S.q.length*100))+'%';}
  function startCap(){
    st.cap=0;st.lead={};st.expect='';archive();setProg();save();
    return say(S.capGo,500).then(function(){return say(S.q[0][1],500);});
  }
  function cancelCap(){
    st.cap=-1;st.lead={};st.expect='';setProg();save();
    return say(S.cancelled).then(menu);
  }
  function askConsent(){
    var L=st.lead, r=S.recap;
    S.q.forEach(function(q){r+='\n• '+S.rl[q[0]]+': '+(L[q[0]]||'');});
    return say(r,500).then(function(){return say(S.consentAsk.replace('{c}',S.consentText),600);}).then(function(){
      chips([{t:S.readPolicy+' ↗',h:url('privacy'),nw:1},{t:S.sendit,a:'send'},{t:S.cancel,a:'cancel'}]);
    });
  }
  function capture(v){
    var k=S.q[st.cap][0];
    if(k==='nombre'&&!/[a-zA-Z\u00C0-\u024F]{2}/.test(v)){say(S.badname);return;}
    if(k==='whatsapp'&&v.replace(/\D/g,'').length<7){say(S.badphone);return;}
    st.lead[k]=v.slice(0,300);st.cap++;setProg();save();
    if(st.cap<S.q.length){say(S.q[st.cap][1]);return;}
    st.cap=-2;setProg();save();askConsent();
  }
  function fakeOk(){st.lead={};save();return say(S.sent).then(function(){chips([C.wa(),C.menu()]);});}
  function failed(retry){return say(S.fail).then(function(){var r=[C.wa(),C.call()];if(retry)r.push({t:S.retry,a:'send'});r.push(C.menu());chips(r);});}
  function submitLead(){
    var L=st.lead, stamp=new Date().toISOString();
    st.cap=-1;st.expect='';save();
    /* quiet traps for robots: hidden field filled, or spam words in what was typed */
    if(honey.value)return fakeOk();
    var sp=window.BSLeadSpam;
    if(sp&&(sp(L.nombre||'')||sp(L.negocio||'')||sp(L.zona||'')||sp(L.necesidad||'')))return fakeOk();
    if(!window.BSLead)return failed();
    var lines=[S.lead.biz+(L.negocio||''),S.lead.zone+(L.zona||''),S.lead.need+(L.necesidad||'')];
    if(st.topics.length)lines.push(S.lead.topics+st.topics.join(', '));
    /* proof of authorization (Ley 1581): the sentence accepted and when, inside the lead itself */
    lines.push(S.lead.auth+S.consentText+'" '+S.lead.when+stamp);
    lines.push(S.lead.src);
    var payload={name:L.nombre||'',phone:L.whatsapp||'',email:'',message:lines.join('\n')};
    var wait=Math.max(0,3200-(Date.now()-T0)); /* a page that just loaded waits a moment before sending */
    var tmsg=el('div','typing');tmsg.appendChild(el('span'));tmsg.appendChild(el('span'));tmsg.appendChild(el('span'));msgs.appendChild(tmsg);scroll();
    function done(){if(tmsg.parentNode)tmsg.parentNode.removeChild(tmsg);}
    return new Promise(function(res){setTimeout(res,wait);})
      .then(function(){return window.BSLead(payload);})
      .then(function(){done();st.lead={};prog.style.width='100%';save();return say(S.sent,200);})
      .then(function(){chips([C.wa(),C.menu()]);})
      .catch(function(){done();save();return failed(true);});
  }

  function act(a){
    if(a==='cap')return startCap();
    if(a==='menu')return say(S.again,300).then(menu);
    if(a==='send')return submitLead();
    if(a==='cancel')return cancelCap();
    if(a==='decline')return respond('no');
    if(a&&a.indexOf('i:')===0)return respond(a.slice(2));
  }

  /* ---------- free text ---------- */
  var EXIT=/^(cancelar|cancela|cancel|salir|exit|stop|parar|no quiero|ya no|olvidelo|never mind|nevermind|menu)$/;
  function route(v){
    var n=norm(v), ids;
    if(st.cap>=0){
      if(EXIT.test(n)){cancelCap();return;}
      /* a real question in the middle of the form gets its answer, then the form continues
         (not on the two open questions, where a question mark can be part of the answer) */
      if(/[?¿]/.test(v)&&!/^(negocio|necesidad)$/.test(S.q[st.cap][0])){
        ids=detect(v);
        if(ids.length&&!/^(si|no|ok|hola|gracias|chao|cotizar|mi-negocio)$/.test(ids[0])){
          var a=S.A[ids[0]]||S.A.fallback;note(ids[0]);
          say(a.t).then(function(){return say(S.back+' '+S.q[st.cap][1],500);});
          return;
        }
      }
      capture(v);return;
    }
    if(st.cap===-2){
      ids=detect(v);
      if(ids[0]==='si'||/^(si |yes |autorizo|enviar|envie|envialo|envielo|send|i authorize)/.test(n+' ')){archive();submitLead();return;}
      if(ids[0]==='no'||EXIT.test(n)){archive();cancelCap();return;}
      say(S.consentAgain);return;
    }
    ids=detect(v);
    if(st.expect==='offer'){
      if(ids[0]==='si'){startCap();return;}
      if(ids[0]==='no'){respond('no');return;}
    }
    respond(ids.length?ids[0]:'fallback',ids);
  }
  function sendTyped(){var v=inp.value.replace(/^\s+|\s+$/g,'');if(!v)return;inp.value='';if(st.cap!==-2)archive();add(v,'me');route(v);}
  sendBtn.addEventListener('click',sendTyped);
  inp.addEventListener('keydown',function(e){if(e.key==='Enter'||e.keyCode===13){e.preventDefault();sendTyped();}});

  /* ---------- voice out ---------- */
  function pickVoice(){
    if(!('speechSynthesis' in window))return null;
    var vs=speechSynthesis.getVoices(),want=ES?['es-CO','es-US','es-MX','es-419','es']:['en-US','en'];
    for(var i=0;i<want.length;i++){for(var j=0;j<vs.length;j++){if(vs[j].lang&&vs[j].lang.replace('_','-').indexOf(want[i])===0)return vs[j];}}
    return null;
  }
  function speakOut(t){
    if(!st.speak||!('speechSynthesis' in window))return;
    try{speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t.replace(/[•→↗«»]/g,''));var v=pickVoice();if(v)u.voice=v;u.lang=v?v.lang:(ES?'es-CO':'en-US');u.rate=1.02;speechSynthesis.speak(u);}catch(e){}
  }
  spkBtn.addEventListener('click',function(){st.speak=!st.speak;spkBtn.setAttribute('aria-pressed',st.speak?'true':'false');if(!st.speak&&'speechSynthesis' in window)speechSynthesis.cancel();});

  /* ---------- voice in ---------- */
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition, rec=null;
  micBtn.addEventListener('click',function(){
    if(!SR){say(S.noMic);return;}
    if(rec){try{rec.stop();}catch(e){}return;}
    rec=new SR();rec.lang=ES?'es-CO':'en-US';rec.interimResults=false;rec.maxAlternatives=1;
    micBtn.classList.add('rec');
    rec.onresult=function(e){var t=e.results[0][0].transcript;inp.value=t;sendTyped();};
    rec.onend=function(){micBtn.classList.remove('rec');rec=null;};
    rec.onerror=function(){micBtn.classList.remove('rec');rec=null;};
    try{rec.start();}catch(e){micBtn.classList.remove('rec');rec=null;}
  });

  /* ---------- open / close ---------- */
  function open(quiet){
    st.open=true;box.classList.add('open');tab.setAttribute('aria-expanded','true');hint.classList.remove('on');dot.classList.remove('on');
    if(!st.started){st.started=true;say(S.hello,600).then(menu);}
    save();scroll();
    if(!quiet)setTimeout(function(){try{inp.focus({preventScroll:true});}catch(e){inp.focus();}},250);
  }
  function close(quiet){
    st.open=false;box.classList.remove('open');tab.setAttribute('aria-expanded','false');
    if('speechSynthesis' in window)speechSynthesis.cancel();
    save();if(!quiet)tab.focus();
  }
  tab.addEventListener('click',function(){if(st.open)close();else open();});
  xBtn.addEventListener('click',function(){close();});
  d.addEventListener('keydown',function(e){if(e.key==='Escape'&&st.open)close();});
  var openers=d.querySelectorAll('[data-open-coli]');
  for(var oi=0;oi<openers.length;oi++){openers[oi].addEventListener('click',function(e){e.preventDefault();open();});}

  /* ---------- pick the conversation back up after a page change ---------- */
  (function restore(){
    var o=load();if(!o)return;
    st.started=true;st.cap=typeof o.cap==='number'?o.cap:-1;st.lead=o.lead&&typeof o.lead==='object'?o.lead:{};
    st.expect=o.expect||'';st.topics=Array.isArray(o.topics)?o.topics:[];st.log=o.log;
    if(st.cap>=S.q.length)st.cap=-1;
    st.log.forEach(function(x){
      if(!x)return;
      if(x.w==='c'&&Array.isArray(x.c))drawRow(x.c.filter(function(c){return c&&c.h;}));
      else if(typeof x.t==='string')bubble(x.t,x.w==='b'?'bot':'me');
    });
    setProg();
    if(o.lang!==LANG){
      /* the visitor switched language: keep the history, continue in the page's language */
      st.chips=null;
      if(st.cap>=0)bubble(S.back+' '+S.q[st.cap][1],'bot');
      else if(st.cap===-2){st.chips=[{t:S.readPolicy+' ↗',h:url('privacy'),nw:1},{t:S.sendit,a:'send'},{t:S.cancel,a:'cancel'}];liveRow=drawRow(st.chips);}
      else{st.chips=menuChips();liveRow=drawRow(st.chips);}
    }else if(st.cap<0||st.cap===-2){
      st.chips=Array.isArray(o.chips)&&o.chips.length?o.chips:(st.cap===-2?[{t:S.readPolicy+' ↗',h:url('privacy'),nw:1},{t:S.sendit,a:'send'},{t:S.cancel,a:'cancel'}]:menuChips());
      liveRow=drawRow(st.chips);
    }
    save();
    if(o.open&&window.innerWidth>=900)open(true);
    else if(st.cap>=0||st.cap===-2)dot.classList.add('on'); /* closed with a form half done: the dot reminds the visitor */
  })();

  /* gentle nudge after 14s, once per session, only if the chat was never opened */
  try{if(!st.started&&!sessionStorage.getItem('coli_hint')){setTimeout(function(){if(!st.open&&!st.started){hint.classList.add('on');dot.classList.add('on');try{sessionStorage.setItem('coli_hint','1');}catch(e){}setTimeout(function(){hint.classList.remove('on');},9000);}},14000);}}catch(e){}
  hint.addEventListener('click',function(){open();});
})();
