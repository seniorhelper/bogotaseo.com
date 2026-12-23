/* "Pruebe el agente": a scripted WhatsApp-style demonstration by type of business.
   Everything runs in the browser: fixed answers, invented sample businesses, nothing is sent or stored. */
(function(){
  'use strict';

  /* =====================================================================
     1. CONVERSATION ENGINE (pure: no DOM, so it can be tested on its own)
     ===================================================================== */
  function norm(s){
    s=String(s==null?'':s).toLowerCase();
    if(s.normalize)s=s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    return s.replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').replace(/^ | $/g,'');
  }

  /* Ley 2300 de 2023, art. 3: commercial contact only Monday to Friday 7:00-19:00 and Saturday 8:00-15:00;
     never on Sundays or public holidays. day: 0 = Sunday ... 6 = Saturday; minutes since midnight. */
  function contactAllowed(day,minutes,holiday){
    if(holiday||day===0)return false;
    if(day===6)return minutes>=480&&minutes<900;
    return minutes>=420&&minutes<1140;
  }
  function nextAllowed(day,minutes){
    if(contactAllowed(day,minutes))return{day:day,minutes:minutes};
    var d=day,i;
    /* later the same day? */
    if(d>=1&&d<=5&&minutes<420)return{day:d,minutes:420};
    if(d===6&&minutes<480)return{day:d,minutes:480};
    for(i=1;i<=7;i++){d=(day+i)%7;if(d===0)continue;return{day:d,minutes:d===6?480:420};}
    return{day:1,minutes:420};
  }

  var CLOCKS={dia:{day:2,minutes:615},noche:{day:0,minutes:1300}}; /* Tuesday 10:15 a.m. / Sunday 9:40 p.m. */

  var YES=/^(si+|claro|dale|de una|listo|ok|okay|autorizo|por favor|hagale|bueno|yes|yeah|yep|sure|please|i authorize|go ahead)\b/;
  var NO=/^(no|nop|todavia no|ahora no|mejor no|nope|not now|no thanks|no gracias)\b/;
  var RX={
    human:/\b(una persona|con alguien|alguien del|humano|humana|asesor(?:a|es)?|encargad[oa]|gerente|duen[oa]|hablar con|llam[ae]me|llamar|llamada|a human|real person|someone|representative|advisor|manager|an? agent|speak (?:to|with)|talk (?:to|with)|call me)\b/,
    isbot:/\b(bot|robot|maquina|ia|ai|automatic[oa]|eres real|es real|are you real|machine|automated)\b/,
    thanks:/\b(gracias|muy amable|thanks?|thank you)\b/,
    hello:/^(hola|buenas|buenos dias|buen dia|buenas tardes|buenas noches|hello|hi|hey|good (?:morning|afternoon|evening))\b/,
    pay:/\b(pag\w+|nequi|pse|bre b|breb|efectivo|tarjetas?|datafono|contra ?entrega|transferencia|pay\w*|cash|cards?|payment)\b/,
    hours:/\b(horarios?|abren|abierto|cierran|a que hora|hasta que hora|sabados?|domingos?|festivos?|atienden|hours?|open|close|saturdays?|sundays?|what time)\b/
  };

  function money(lang,n){
    var s=String(n).replace(/\B(?=(\d{3})+(?!\d))/g,lang==='es'?'.':',');
    return lang==='es'?'$'+s:'COP '+s;
  }
  function clockText(lang,day,minutes){
    var D={es:['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],en:['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']}[lang];
    var h=Math.floor(minutes/60),m=minutes%60,ap=h<12?(lang==='es'?'a. m.':'a.m.'):(lang==='es'?'p. m.':'p.m.');
    h=h%12;if(h===0)h=12;
    return{day:D[day],time:h+':'+(m<10?'0':'')+m+' '+ap};
  }

  /* ---------- copy ---------- */
  var TX={
    es:{
      hello:'¡Hola! Soy el agente virtual de {biz}. ¿En qué le puedo ayudar?',
      helloNight:'¡Hola! Soy el agente virtual de {biz}. A esta hora el equipo ya no está en línea, pero yo le respondo de una vez. ¿En qué le puedo ayudar?',
      isbot:'Soy un agente virtual: un programa que responde con la información de {biz}. Cuando el caso lo necesita, le paso la conversación a una persona del equipo.',
      thanks:'¡Con mucho gusto! ¿Le ayudo con algo más?',
      fallback:'Esa pregunta prefiero pasársela a una persona del equipo para no responderle mal. Mientras tanto, ¿le ayudo con algo de esto?',
      fallback2:'Esa tampoco la tengo, y no quiero inventarle. Se la paso a una persona del equipo.',
      hold:'Esa pregunta se la dejo anotada al equipo para que se la respondan bien.',
      sum:'Cliente por WhatsApp. Temas: {topics}. Último mensaje: «{last}»',
      sumNone:'sin tema definido',
      handNote:'El agente pasó la conversación a una persona del equipo con este resumen: {sum}',
      handTeam:'Hola, le habla una persona del equipo (simulada en esta demostración). Ya leí el resumen, así que no tiene que repetirme nada.',
      handNight:'A esta hora no hay nadie del equipo en línea. Una persona le escribe {opens}; su caso ya quedó anotado con el resumen.',
      handNightNote:'Caso en cola para el equipo con este resumen: {sum}',
      yes:'Sí',no:'No',human:'Quiero hablar con una persona',
      at:' a las ',
      trades:{
        restaurante:{label:'Restaurante con domicilios',biz:'Sabor de Ejemplo',ini:'SE',opens:'mañana desde las 11:30 a. m.',
          sugg:['¿Qué tienen de almuerzo hoy?','¿Hacen domicilios a Chapinero?','Quiero pedir un ajiaco','¿Puedo pagar con Nequi?','Quiero hablar con una persona'],
          topic:{menu:'menú',delivery:'domicilios',order:'pedido',pay:'medios de pago',hours:'horario',reserve:'reserva'},
          items:{ajiaco:['ajiaco santafereño','ajiacos santafereños'],bandeja:['bandeja paisa','bandejas paisas'],almuerzo:['almuerzo del día','almuerzos del día'],limonada:['limonada de coco','limonadas de coco']},
          menu:'Hoy tenemos:\n• Ajiaco santafereño: {ajiaco}\n• Bandeja paisa: {bandeja}\n• Almuerzo del día (sopa, seco y jugo): {almuerzo}\n• Limonada de coco: {limonada}\n¿Le tomo el pedido?',
          delYes:'Sí, hasta {zona} llegamos. El domicilio vale {dom} y se demora de 35 a 50 minutos. ¿Le tomo el pedido?',
          delNo:'Hasta {zona} no alcanzamos a llegar con la comida caliente. Llevamos domicilios a Chapinero, Teusaquillo y Barrios Unidos, o puede recoger en el local.',
          delList:'Llevamos domicilios a Chapinero, Teusaquillo y Barrios Unidos. Vale {dom} y se demora de 35 a 50 minutos. ¿En qué barrio está usted?',
          pay:'Recibimos Nequi, llave Bre-B, tarjeta con datáfono en la puerta y efectivo. Se paga al confirmar el pedido o contra entrega.',
          hours:'Abrimos de lunes a sábado de 11:30 a. m. a 9:00 p. m., y domingos y festivos hasta las 4:00 p. m.',
          oWhat:'¡Claro! ¿Qué le provoca? Puede escribir, por ejemplo: «dos ajiacos y una limonada».',
          oRetry:'No le entendí el plato. Tenemos ajiaco, bandeja paisa, almuerzo del día y limonada de coco. ¿Cuál le anoto?',
          oAgain:'¿Qué le anoto entonces del menú?',
          oAddr:'Anotado: {items}. ¿A qué dirección y barrio se lo llevamos? (Invente una: esto es una demostración.)',
          oPay:'¿Cómo prefiere pagar: Nequi, llave Bre-B, datáfono o efectivo?',
          oDone:'¡Listo! Pedido confirmado:\n{items}\nSubtotal {sub} + domicilio {dom} = {total}\nPago: {pay}\nDirección: {addr}\n{eta}',
          eta:'Llega en 35 a 50 minutos. Ya le pasé el pedido a la cocina.',
          etaNight:'La cocina ya cerró por hoy: su pedido queda de primero para mañana a las 11:30 a. m. y se lo confirmamos antes de salir.',
          oNote:'El pedido le llegó completo al equipo: nadie tuvo que copiarlo a mano.',
          oSugg:['Dos ajiacos y una limonada','Un almuerzo del día','Una bandeja paisa'],
          addrSugg:['Calle 57 # 13-20, Chapinero'],paySugg:['Nequi','Llave Bre-B','Datáfono','Efectivo'],
          payNames:{nequi:'Nequi',breb:'llave Bre-B',card:'datáfono en la puerta',cash:'efectivo'},
          rAsk:'Con gusto. ¿Para cuántas personas, qué día y a qué hora?',
          rAgain:'Para la reserva: ¿cuántas personas, qué día y a qué hora?',
          oAddrAgain:'¿A qué dirección y barrio le llevamos el pedido?',
          rDone:'Anotado: «{txt}». Apenas el equipo confirme la mesa, le escribo por este chat.',
          rNote:'La reserva le llegó al equipo para confirmar.',rSugg:['4 personas, sábado a la 1:00 p. m.']
        },
        odontologia:{label:'Consultorio odontológico',biz:'Sonrisa de Ejemplo',ini:'SE',opens:'el lunes desde las 8:00 a. m.',
          sugg:['Quiero una cita de valoración','¿Cuánto vale una limpieza?','¿Atienden los sábados?','Me duele una muela','Quiero hablar con alguien del consultorio'],
          topic:{book:'cita',price:'precios',pain:'dolor o urgencia',hours:'horario',pay:'medios de pago'},
          slots:['el jueves a las 9:00 a. m.','el viernes a las 3:30 p. m.','el sábado a las 10:00 a. m.'],
          bOffer:'Con gusto. Para valoración tengo estos espacios:\n1. Jueves, 9:00 a. m.\n2. Viernes, 3:30 p. m.\n3. Sábado, 10:00 a. m.\n¿Cuál le queda mejor?',
          bRetry:'No le entendí cuál. Escriba 1, 2 o 3, o el día que prefiere.',
          bAgain:'¿Cuál de los tres espacios le queda mejor: 1, 2 o 3?',
          bName:'Perfecto, {slot} ¿A nombre de quién dejo la cita?',
          nameAgain:'¿A nombre de quién dejo la cita?',
          bDone:'Listo, {name}: su cita queda para {slot} Un día antes le envío el recordatorio por este chat y, si necesita moverla, solo me escribe.',
          bDoneUrg:'Listo, {name}: su espacio de urgencia queda para {slot} Le envío la dirección por este chat. Si el dolor aumenta, escríbame y le paso con una persona del consultorio.',
          bNote:'La cita quedó en la agenda del consultorio y el recordatorio, programado.',
          bSugg:['1','2','3'],nameSugg:['Laura Ejemplo'],
          price:'Valores de referencia:\n• Valoración: {val} (se abona al tratamiento)\n• Limpieza: desde {limp}\n• Blanqueamiento: desde {blan}\nEl valor exacto se lo confirman en la valoración. ¿Le agendo una?',
          pain:'Lamento que esté con dolor. Por chat no puedo darle indicaciones médicas, pero sí darle prioridad: tengo un espacio de urgencia {urg} ¿Se lo separo, o prefiere que le pase de una vez con una persona del consultorio?',
          urg:'hoy a las 4:30 p. m.',urgNight:'mañana a las 8:00 a. m.',
          painSugg:['Sí, sepáreme ese espacio','Páseme con una persona'],
          painAgain:'¿Le separo el espacio de urgencia o le paso con una persona del consultorio?',
          hours:'Atendemos de lunes a viernes de 8:00 a. m. a 6:00 p. m. y los sábados de 8:00 a. m. a 1:00 p. m. Estamos en Chapinero (dirección de ejemplo).',
          pay:'Recibimos tarjeta, Nequi, llave Bre-B y efectivo. Para los tratamientos largos hay plan de pagos; se lo explican en la valoración.'
        },
        moda:{label:'Tienda de ropa y calzado',biz:'Paso de Ejemplo',ini:'PE',opens:'el lunes desde las 10:00 a. m.',
          sugg:['¿Tienen los tenis blancos en talla 38?','¿Cómo puedo pagar?','¿Hacen envíos a Soacha?','¿Puedo cambiar si no me queda?','Quiero hablar con un asesor'],
          topic:{stock:'tallas y existencias',alert:'aviso de llegada',promo:'promociones',pay:'medios de pago',ship:'envíos',exchange:'cambios',buy:'compra',hours:'horario'},
          prods:{tenis:'tenis blancos',botin:'botín de cuero café',chaqueta:'chaqueta impermeable',jean:'jean clásico'},
          catalog:'Esto es lo que tenemos hoy:\n• Tenis blancos: {tenis} (tallas 36, 37, 39 y 40)\n• Botín de cuero café: {botin} (37 a 41)\n• Chaqueta impermeable: {chaqueta} (S, M y L)\n• Jean clásico: {jean} (28, 30, 32 y 34)\n¿Cuál le interesa y en qué talla?',
          sYes:'Sí hay: {prod} en talla {size}, a {price}. ¿Le separo ese pedido?',
          sSoon:'En talla {size} se agotaron los {prod}; llegan el viernes. Hoy hay {sizes}. ¿Le aviso cuando llegue la {size}?',
          sNo:'En talla {size} no tenemos {prod} por ahora. Tallas disponibles: {sizes}. ¿Le aviso si llega la suya?',
          sAsk:'{Prod}: {price}. Tallas disponibles: {sizes}. ¿Cuál es la suya?',
          aAsk:'Con gusto. Ese aviso es un mensaje comercial, así que necesito su autorización para escribirle por este WhatsApp. Y solo escribimos en el horario que permite la Ley 2300: de lunes a viernes de 7:00 a. m. a 7:00 p. m. y los sábados de 8:00 a. m. a 3:00 p. m.; domingos y festivos, nunca. ¿Autoriza?',
          aYes:'Autorización guardada. Apenas haya novedad le escribo; si es fuera de ese horario, el aviso sale cuando vuelva a abrir la franja permitida.',
          aYesNight:'Autorización guardada. Como ahora es {day} y son las {time}, no le envío avisos en este momento: el próximo mensaje permitido sale el {nday} a las {ntime}, no antes.',
          aNo:'Listo, no le envío avisos. Puede preguntarme por aquí cuando quiera.',
          aNo2:'Listo, sin problema. ¿Le ayudo con algo más?',
          hours:'Atendemos por WhatsApp de lunes a sábado de 10:00 a. m. a 7:00 p. m. La tienda queda en el centro de Bogotá (dirección de ejemplo).',
          aNote:'La autorización quedó registrada con fecha y hora. Sin ella, el agente no envía mensajes comerciales.',
          aRetry:'¿Me confirma con un «sí» o un «no» si autoriza que le escribamos?',
          promo:'Esta semana: 15 % de descuento en el segundo par de tenis. ¿Quiere que le avise de las promociones nuevas?',
          pay:'Puede pagar por Nequi, por PSE con un enlace de pago, con llave Bre-B o contra entrega en Bogotá y Soacha. ¿Cuál prefiere?',
          payX:{nequi:'Listo. Le envío el número de Nequi de la tienda y, apenas llegue el pago, le confirmo por aquí. (En la demostración no se mueve plata.)',pse:'Listo. Le envío el enlace de pago por PSE; cuando usted paga, la tienda recibe la confirmación automática. (En la demostración el enlace no existe.)',breb:'Listo. Le envío la llave Bre-B de la tienda; la transferencia llega al instante. (En la demostración no se mueve plata.)',cod:'Listo. Paga al recibir, en efectivo o con datáfono. Aplica en Bogotá y Soacha.'},
          paySugg:['Nequi','PSE','Llave Bre-B','Contra entrega'],
          ship:'Enviamos a todo el país. Bogotá y Soacha: 1 a 2 días hábiles, {s1}. Otras ciudades: 3 a 5 días hábiles con transportadora, desde {s2}.',
          shipSoacha:'Sí, a Soacha llegamos: 1 a 2 días hábiles, {s1}, y puede pagar contra entrega.',
          exchange:'Sí. Tiene 15 días para cambiar por talla o por otro producto, con la prenda sin usar y su etiqueta. El primer cambio por talla no tiene costo de envío en Bogotá.',
          buyAsk:'¿Qué producto y qué talla le separo?',
          buyPay:'Separado: {prod} talla {size}, {price}. ¿Cómo prefiere pagar: Nequi, PSE, llave Bre-B o contra entrega?',
          buyDone:'Su pedido quedó registrado: {prod} talla {size}. Le aviso por este chat cuando salga el envío.',
          buyNote:'La venta quedó registrada con producto, talla y forma de pago.',
          ySugg:['Sí, sepárelo','Avíseme cuando llegue mi talla']
        },
        inmobiliaria:{label:'Inmobiliaria',biz:'Hogar de Ejemplo',ini:'HE',opens:'el lunes desde las 8:00 a. m.',
          sugg:['Busco apartamento en arriendo en Chapinero','¿Qué tienen en venta?','Quiero agendar una visita','¿Qué documentos piden para arrendar?','Quiero hablar con un asesor'],
          topic:{search:'búsqueda de inmueble',visit:'visita',docs:'requisitos',pets:'mascotas',pay:'pagos',hours:'horario'},
          list:{A101:'apartamento de 2 habitaciones, 62 m², Chapinero Alto. Arriendo: {p} + administración {a}',A102:'apartaestudio de 38 m², Teusaquillo. Arriendo: {p}, administración incluida',V201:'apartamento de 3 habitaciones, 96 m², Cedritos. Venta: {p}',V202:'casa de 4 habitaciones, Chía. Venta: {p}'},
          found:'Esto es lo que tengo disponible:',
          none:'Con esas características no tengo nada disponible hoy. Lo más parecido:',
          more:'¿Quiere conocer alguno? Le agendo la visita.',
          slots:['el jueves a las 4:00 p. m.','el viernes a las 10:00 a. m.','el sábado a las 11:00 a. m.'],
          vOffer:'Con gusto. Le agendo la visita al {code} ({short}). Si es otro inmueble, escríbame el código. Tengo estos espacios:\n1. Jueves, 4:00 p. m.\n2. Viernes, 10:00 a. m.\n3. Sábado, 11:00 a. m.\n¿Cuál le queda mejor?',
          short:{A101:'2 habitaciones en Chapinero Alto',A102:'apartaestudio en Teusaquillo',V201:'3 habitaciones en Cedritos',V202:'casa en Chía'},
          bRetry:'No le entendí cuál. Escriba 1, 2 o 3, o el día que prefiere.',
          bAgain:'¿Cuál de los tres espacios le queda mejor: 1, 2 o 3?',
          bName:'Perfecto, {slot} ¿A nombre de quién dejo la visita?',
          nameAgain:'¿A nombre de quién dejo la visita?',
          bDone:'Listo, {name}: visita al {code} {slot} Un asesor le recibe en la portería; ese día le envío la ubicación y un recordatorio.',
          bNote:'La visita quedó en el calendario del asesor con los datos del cliente y lo que busca.',
          bSugg:['1','2','3'],nameSugg:['Camilo Ejemplo'],
          docs:'Para arrendar pedimos, por lo general: documento de identidad, certificación laboral o extractos de los últimos tres meses, y el estudio con la aseguradora, que tarda de 1 a 2 días hábiles. Si usted es independiente, le digo qué soportes sirven.',
          pets:'El A-101 acepta mascotas pequeñas. El A-102 no admite mascotas.',
          pay:'El canon se paga por PSE o transferencia los primeros cinco días del mes. Para separar un inmueble en venta, un asesor le explica el proceso.',
          hours:'Los asesores atienden de lunes a viernes de 8:00 a. m. a 6:00 p. m. y los sábados de 9:00 a. m. a 1:00 p. m. Yo le respondo a cualquier hora.'
        }
      }
    },
    en:{
      hello:"Hi! I'm the virtual agent for {biz}. How can I help?",
      helloNight:"Hi! I'm the virtual agent for {biz}. The team is offline at this hour, but I can answer right now. How can I help?",
      isbot:"I'm a virtual agent: a program that answers with {biz}'s information. When a case calls for it, I hand the conversation to a person on the team.",
      thanks:'My pleasure! Anything else?',
      fallback:"I'd rather pass that question to a person on the team than answer it wrong. Meanwhile, can I help with one of these?",
      fallback2:"I don't have that one either, and I won't make something up. I'm passing it to a person on the team.",
      hold:'I will note that question for the team so they can answer it properly.',
      sum:'WhatsApp customer. Topics: {topics}. Last message: "{last}"',
      sumNone:'no clear topic',
      handNote:'The agent handed the conversation to a person on the team with this summary: {sum}',
      handTeam:'Hi, this is a person from the team (simulated in this demo). I read the summary, so you do not need to repeat anything.',
      handNight:'Nobody from the team is online at this hour. A person will write to you {opens}; your case is already logged with the summary.',
      handNightNote:'Case queued for the team with this summary: {sum}',
      yes:'Yes',no:'No',human:'I want to talk to a person',
      at:' at ',
      trades:{
        restaurante:{label:'Restaurant with delivery',biz:'Sample Flavor',ini:'SF',opens:'tomorrow from 11:30 a.m.',
          sugg:["What's for lunch today?",'Do you deliver to Chapinero?','I want to order an ajiaco','Can I pay with Nequi?','I want to talk to a person'],
          topic:{menu:'menu',delivery:'delivery',order:'order',pay:'payment methods',hours:'hours',reserve:'reservation'},
          items:{ajiaco:['ajiaco santafereño','ajiacos santafereños'],bandeja:['bandeja paisa','bandejas paisas'],almuerzo:['lunch special','lunch specials'],limonada:['coconut lemonade','coconut lemonades']},
          menu:'Today we have:\n• Ajiaco santafereño (chicken and potato soup): {ajiaco}\n• Bandeja paisa: {bandeja}\n• Lunch special (soup, main and juice): {almuerzo}\n• Coconut lemonade: {limonada}\nShall I take your order?',
          delYes:'Yes, we deliver to {zona}. Delivery is {dom} and takes 35 to 50 minutes. Shall I take your order?',
          delNo:"We can't reach {zona} with the food still hot. We deliver to Chapinero, Teusaquillo and Barrios Unidos, or you can pick up at the restaurant.",
          delList:'We deliver to Chapinero, Teusaquillo and Barrios Unidos. It costs {dom} and takes 35 to 50 minutes. Which neighborhood are you in?',
          pay:'We take Nequi, a Bre-B key, card at the door and cash. You pay when the order is confirmed or on delivery.',
          hours:'We open Monday to Saturday 11:30 a.m. to 9:00 p.m., and Sundays and holidays until 4:00 p.m.',
          oWhat:'Sure! What would you like? You can type, for example: "two ajiacos and a lemonade".',
          oRetry:"I didn't catch the dish. We have ajiaco, bandeja paisa, the lunch special and coconut lemonade. Which one shall I note?",
          oAgain:'So, what shall I note from the menu?',
          oAddr:'Noted: {items}. What address and neighborhood should we deliver to? (Make one up: this is a demo.)',
          oPay:'How would you like to pay: Nequi, Bre-B key, card at the door or cash?',
          oDone:'Done! Order confirmed:\n{items}\nSubtotal {sub} + delivery {dom} = {total}\nPayment: {pay}\nAddress: {addr}\n{eta}',
          eta:'It arrives in 35 to 50 minutes. The kitchen already has the order.',
          etaNight:'The kitchen is closed for today: your order is first in line for tomorrow at 11:30 a.m. and we confirm before it leaves.',
          oNote:'The full order reached the team: nobody had to copy it by hand.',
          oSugg:['Two ajiacos and a lemonade','One lunch special','One bandeja paisa'],
          addrSugg:['Calle 57 # 13-20, Chapinero'],paySugg:['Nequi','Bre-B key','Card','Cash'],
          payNames:{nequi:'Nequi',breb:'Bre-B key',card:'card at the door',cash:'cash'},
          rAsk:'Happy to. For how many people, what day and what time?',
          rAgain:'For the reservation: how many people, what day and what time?',
          oAddrAgain:'What address and neighborhood should we deliver to?',
          rDone:'Noted: "{txt}". As soon as the team confirms the table, I will write to you here.',
          rNote:'The reservation reached the team for confirmation.',rSugg:['4 people, Saturday at 1:00 p.m.']
        },
        odontologia:{label:'Dental office',biz:'Sample Smile',ini:'SS',opens:'on Monday from 8:00 a.m.',
          sugg:['I want a first consultation','How much is a cleaning?','Are you open on Saturdays?','I have a toothache','I want to talk to someone at the office'],
          topic:{book:'appointment',price:'prices',pain:'pain or emergency',hours:'hours',pay:'payment methods'},
          slots:['on Thursday at 9:00 a.m.','on Friday at 3:30 p.m.','on Saturday at 10:00 a.m.'],
          bOffer:'Happy to. For a first consultation I have these openings:\n1. Thursday, 9:00 a.m.\n2. Friday, 3:30 p.m.\n3. Saturday, 10:00 a.m.\nWhich works best?',
          bRetry:"I didn't catch which one. Type 1, 2 or 3, or the day you prefer.",
          bAgain:'Which of the three openings works best: 1, 2 or 3?',
          bName:'Great, {slot} What name should I put the appointment under?',
          nameAgain:'What name should I put the appointment under?',
          bDone:'All set, {name}: your appointment is {slot} I will send a reminder here the day before, and if you need to move it, just write to me.',
          bDoneUrg:'All set, {name}: your urgent opening is {slot} I will send the address here. If the pain gets worse, write to me and I will pass you to a person at the office.',
          bNote:"The appointment is on the office's calendar and the reminder is scheduled.",
          bSugg:['1','2','3'],nameSugg:['Laura Sample'],
          price:'Reference prices:\n• First consultation: {val} (credited toward treatment)\n• Cleaning: from {limp}\n• Whitening: from {blan}\nThe exact amount is confirmed at the consultation. Shall I book one?',
          pain:"I'm sorry you are in pain. I can't give medical guidance by chat, but I can give you priority: I have an urgent opening {urg} Shall I hold it for you, or would you rather I pass you to a person at the office right now?",
          urg:'today at 4:30 p.m.',urgNight:'tomorrow at 8:00 a.m.',
          painSugg:['Yes, hold that opening','Pass me to a person'],
          painAgain:'Shall I hold the urgent opening, or pass you to a person at the office?',
          hours:'We are open Monday to Friday 8:00 a.m. to 6:00 p.m. and Saturdays 8:00 a.m. to 1:00 p.m. We are in Chapinero (sample address).',
          pay:'We take cards, Nequi, a Bre-B key and cash. Longer treatments have a payment plan; they explain it at the consultation.'
        },
        moda:{label:'Clothing and footwear store',biz:'Sample Step',ini:'SS',opens:'on Monday from 10:00 a.m.',
          sugg:['Do you have the white sneakers in size 38?','How can I pay?','Do you ship to Soacha?','Can I exchange it if it does not fit?','I want to talk to a sales advisor'],
          topic:{stock:'sizes and stock',alert:'restock alert',promo:'promotions',pay:'payment methods',ship:'shipping',exchange:'exchanges',buy:'purchase',hours:'hours'},
          prods:{tenis:'white sneakers',botin:'brown leather ankle boot',chaqueta:'rain jacket',jean:'classic jeans'},
          catalog:'Here is what we have today:\n• White sneakers: {tenis} (sizes 36, 37, 39 and 40)\n• Brown leather ankle boot: {botin} (37 to 41)\n• Rain jacket: {chaqueta} (S, M and L)\n• Classic jeans: {jean} (28, 30, 32 and 34)\nWhich one are you interested in, and in what size?',
          sYes:'Yes, in stock: {prod} in size {size}, {price}. Shall I set that order aside for you?',
          sSoon:'The {prod} in size {size} sold out; more arrive on Friday. Today we have {sizes}. Shall I let you know when size {size} arrives?',
          sNo:"We don't have the {prod} in size {size} right now. Available sizes: {sizes}. Shall I let you know if yours comes in?",
          sAsk:'{Prod}: {price}. Available sizes: {sizes}. Which is yours?',
          aAsk:'Happy to. That alert is a commercial message, so I need your authorization to write to you on this WhatsApp. And we only write during the hours Colombian Law 2300 allows: Monday to Friday 7:00 a.m. to 7:00 p.m. and Saturdays 8:00 a.m. to 3:00 p.m.; never on Sundays or holidays. Do you authorize it?',
          aYes:'Authorization saved. I will write as soon as there is news; if that falls outside those hours, the alert goes out when the allowed window opens again.',
          aYesNight:'Authorization saved. Since it is {day}, {time}, right now, I will not send alerts at this moment: the next allowed message goes out on {nday} at {ntime}, not before.',
          aNo:'Understood, no alerts. You can ask me here whenever you like.',
          aNo2:'No problem. Anything else I can help with?',
          hours:'We answer on WhatsApp Monday to Saturday 10:00 a.m. to 7:00 p.m. The store is in downtown Bogotá (sample address).',
          aNote:'The authorization was recorded with date and time. Without it, the agent sends no commercial messages.',
          aRetry:'Could you confirm with a "yes" or a "no" whether you authorize us to write to you?',
          promo:'This week: 15% off the second pair of sneakers. Would you like me to let you know about new promotions?',
          pay:'You can pay with Nequi, PSE through a payment link, a Bre-B key, or cash on delivery in Bogotá and Soacha. Which do you prefer?',
          payX:{nequi:"Done. I'll send the store's Nequi number and confirm here as soon as the payment arrives. (No money moves in this demo.)",pse:"Done. I'll send the PSE payment link; when you pay, the store gets the confirmation automatically. (The link does not exist in this demo.)",breb:"Done. I'll send the store's Bre-B key; the transfer arrives instantly. (No money moves in this demo.)",cod:'Done. You pay on delivery, in cash or by card. Available in Bogotá and Soacha.'},
          paySugg:['Nequi','PSE','Bre-B key','Cash on delivery'],
          ship:'We ship nationwide. Bogotá and Soacha: 1 to 2 business days, {s1}. Other cities: 3 to 5 business days by courier, from {s2}.',
          shipSoacha:'Yes, we ship to Soacha: 1 to 2 business days, {s1}, and you can pay on delivery.',
          exchange:'Yes. You have 15 days to exchange for another size or product, with the item unworn and its tag. The first size exchange ships free within Bogotá.',
          buyAsk:'Which product and size shall I set aside?',
          buyPay:'Set aside: {prod}, size {size}, {price}. How would you like to pay: Nequi, PSE, Bre-B key or cash on delivery?',
          buyDone:'Your order is recorded: {prod}, size {size}. I will let you know here when it ships.',
          buyNote:'The sale was recorded with product, size and payment method.',
          ySugg:['Yes, set it aside','Let me know when my size arrives']
        },
        inmobiliaria:{label:'Real estate agency',biz:'Sample Home',ini:'SH',opens:'on Monday from 8:00 a.m.',
          sugg:['I am looking for an apartment to rent in Chapinero','What do you have for sale?','I want to schedule a viewing','What documents do you need to rent?','I want to talk to an advisor'],
          topic:{search:'property search',visit:'viewing',docs:'requirements',pets:'pets',pay:'payments',hours:'hours'},
          list:{A101:'2-bedroom apartment, 62 m², Chapinero Alto. Rent: {p} + building fee {a}',A102:'38 m² studio, Teusaquillo. Rent: {p}, building fee included',V201:'3-bedroom apartment, 96 m², Cedritos. For sale: {p}',V202:'4-bedroom house, Chía. For sale: {p}'},
          found:'Here is what I have available:',
          none:'I have nothing available today with those features. The closest matches:',
          more:'Would you like to see one? I can schedule the viewing.',
          slots:['on Thursday at 4:00 p.m.','on Friday at 10:00 a.m.','on Saturday at 11:00 a.m.'],
          vOffer:'Happy to. I will schedule the viewing for {code} ({short}). If you mean another property, send me its code. I have these openings:\n1. Thursday, 4:00 p.m.\n2. Friday, 10:00 a.m.\n3. Saturday, 11:00 a.m.\nWhich works best?',
          short:{A101:'2 bedrooms in Chapinero Alto',A102:'studio in Teusaquillo',V201:'3 bedrooms in Cedritos',V202:'house in Chía'},
          bRetry:"I didn't catch which one. Type 1, 2 or 3, or the day you prefer.",
          bAgain:'Which of the three openings works best: 1, 2 or 3?',
          bName:'Great, {slot} What name should I put the viewing under?',
          nameAgain:'What name should I put the viewing under?',
          bDone:'All set, {name}: viewing of {code} {slot} An advisor will meet you at the front desk; that day I will send the location and a reminder.',
          bNote:"The viewing is on the advisor's calendar with the customer's details and what they are looking for.",
          bSugg:['1','2','3'],nameSugg:['Camilo Sample'],
          docs:'To rent we usually ask for: ID, proof of employment or the last three months of bank statements, and the screening by the rental insurer, which takes 1 to 2 business days. If you are self-employed, I will tell you which documents work.',
          pets:'A-101 accepts small pets. A-102 does not allow pets.',
          pay:'Rent is paid by PSE or bank transfer in the first five days of the month. To reserve a property for sale, an advisor explains the process.',
          hours:'Advisors work Monday to Friday 8:00 a.m. to 6:00 p.m. and Saturdays 9:00 a.m. to 1:00 p.m. I answer at any hour.'
        }
      }
    }
  };

  /* sample data (invented; the same in both languages) */
  var MENU={ajiaco:28000,bandeja:32000,almuerzo:16000,limonada:9000}, DOM=5000;
  var DENT={val:50000,limp:120000,blan:450000};
  var SHOP={tenis:{p:189000,s:['36','37','39','40'],soon:['38']},botin:{p:259000,s:['37','38','39','40','41']},chaqueta:{p:149000,s:['S','M','L']},jean:{p:119000,s:['28','30','32','34']}};
  var SHIP={s1:8000,s2:14000};
  var HOMES={A101:{op:'rent',zone:'chapinero',rooms:2,p:2900000,a:380000},A102:{op:'rent',zone:'teusaquillo',rooms:1,p:1650000},V201:{op:'sale',zone:'cedritos',rooms:3,p:620000000},V202:{op:'sale',zone:'chia',rooms:4,p:980000000}};
  var COVERED=/\b(chapinero|teusaquillo|barrios unidos|galerias|la soledad|quinta camacho|chapinero alto)\b/;
  var OTHERZ=/\b(cedritos|usaquen|suba|kennedy|bosa|fontibon|engativa|soacha|chia|ciudad bolivar|usme|restrepo|san cristobal|candelaria|puente aranda|tunjuelito)\b/;
  var NUM={un:1,una:1,uno:1,a:1,an:1,one:1,dos:2,two:2,tres:3,three:3,cuatro:4,four:4,cinco:5,five:5};

  function fill(s,o){return s.replace(/\{(\w+)\}/g,function(m,k){return k in o?o[k]:m;});}
  function cap1(s){return s.charAt(0).toUpperCase()+s.slice(1);}
  function code(k){return k.charAt(0)+'-'+k.slice(1);}

  function createEngine(lang){
    lang=lang==='en'?'en':'es';
    var T=TX[lang], M=function(n){return money(lang,n);};

    function lst(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+(lang==='es'?' y ':' and ')+a[a.length-1];}
    function A(t){return{who:'agent',t:t};}
    function N(t){return{who:'note',t:t};}
    function H(t){return{who:'team',t:t};}
    function mark(st,topic){if(st.topics.indexOf(topic)<0)st.topics.push(topic);}
    function left(st){
      var tr=T.trades[st.trade];
      return tr.sugg.filter(function(s){return st.used.indexOf(s)<0;});
    }
    function res(st,out,sugg,end){return{state:st,out:out,sugg:end?[]:(sugg||left(st)),end:!!end};}
    /* fl(): this answer is the pending step itself moving on, not a side answer */
    function fl(r){if(r)r.flow=true;return r;}

    function summary(st){
      var tr=T.trades[st.trade], names=st.topics.map(function(k){return tr.topic[k]||k;});
      return fill(T.sum,{topics:names.length?names.join(', '):T.sumNone,last:st.lastUser.slice(0,80)});
    }
    function handoff(st){
      var tr=T.trades[st.trade], s=summary(st);
      st.flow=null;
      if(st.clock==='noche')return res(st,[A(fill(T.handNight,{opens:tr.opens})),N(fill(T.handNightNote,{sum:s}))],null,true);
      return res(st,[N(fill(T.handNote,{sum:s})),H(T.handTeam)],null,true);
    }

    /* ---------- shared: pick a slot, take a name ---------- */
    function pickSlot(n,slots){
      var m=n.match(/\b([123])\b/);if(m)return +m[1]-1;
      if(/\b(primer[ao]?|first)\b/.test(n))return 0;if(/\b(segund[ao]|second)\b/.test(n))return 1;if(/\b(tercer[ao]?|third|ultim[ao]|last)\b/.test(n))return 2;
      if(/\b(jueves|thursday)\b/.test(n))return 0;if(/\b(viernes|friday)\b/.test(n))return 1;if(/\b(sabado|saturday)\b/.test(n))return 2;
      return -1;
    }
    function booking(st,text,n,tr,kind){
      var f=st.flow,i;
      if(f.step==='slot'){
        if(st.trade==='inmobiliaria'){var c=n.match(/\b([av]) ?(101|102|201|202)\b/);if(c){var k=c[1].toUpperCase()+c[2];if(HOMES[k]){st.home=k;return fl(res(st,[A(fill(tr.vOffer,{code:code(k),short:tr.short[k]}))],tr.bSugg));}}}
        i=pickSlot(n,tr.slots);if(i<0)return null;
        f.slot=tr.slots[i];f.step='name';
        return fl(res(st,[A(fill(tr.bName,{slot:f.slot}))],tr.nameSugg));
      }
      if(f.step==='name'){
        if(!/[a-z]{2}/.test(n)||/[?¿]/.test(text)||YES.test(n)||NO.test(n)||RX.thanks.test(n)||RX.hello.test(n))return null;
        var name=text.replace(/^\s*(a nombre de|soy|me llamo|mi nombre es|it s|i m|i am|my name is|under)\s+/i,'').replace(/[.!]+$/,'').slice(0,40);
        st.flow=null;
        return fl(res(st,[A(fill(f.urg&&tr.bDoneUrg?tr.bDoneUrg:tr.bDone,{name:name,slot:f.slot,code:st.home?code(st.home):''})),N(tr.bNote)],null,true));
      }
      return null;
    }

    /* ---------- restaurant ---------- */
    var DISH={ajiaco:/\b(?:(\w+) )?ajiacos?\b/,bandeja:/\b(?:(\w+) )?bandejas?\b/,almuerzo:/\b(?:(\w+) )?(?:almuerzos?|lunch specials?|lunch|corrientazos?)\b/,limonada:/\b(?:(\w+) )?(?:coconut )?(?:limonadas?|lemonades?)\b/};
    function parseItems(n){
      var found=[],k,m,q;
      for(k in DISH){m=n.match(DISH[k]);if(m){q=m[1]?(NUM[m[1]]||(/^\d$/.test(m[1])?+m[1]:1)):1;found.push([k,Math.max(1,Math.min(q,9))]);}}
      return found;
    }
    function itemsText(tr,items){return items.map(function(it){return it[1]+' '+tr.items[it[0]][it[1]>1?1:0];}).join(', ');}
    function restaurante(st,text,n,tr){
      var f=st.flow,items,pm;
      if(f&&f.name==='order'){
        if(f.step==='what'){
          items=parseItems(n);
          if(items.length){f.items=items;f.step='addr';return fl(res(st,[A(fill(tr.oAddr,{items:itemsText(tr,items)}))],tr.addrSugg));}
        }else if(f.step==='addr'){
          if(n.length>=4&&!/[?¿]/.test(text)&&!YES.test(n)&&!NO.test(n)&&!RX.thanks.test(n)){f.addr=text.slice(0,80);f.step='pay';return fl(res(st,[A(tr.oPay)],tr.paySugg));}
        }else if(f.step==='pay'){
          pm=/\bnequi\b/.test(n)?'nequi':/\b(bre b|breb|llave|key)\b/.test(n)?'breb':/\b(datafono|tarjeta|card|debito|credito)\b/.test(n)?'card':/\b(efectivo|cash|plata)\b/.test(n)?'cash':'';
          if(pm&&!/[?¿]/.test(text)){
            var sub=0;f.items.forEach(function(it){sub+=MENU[it[0]]*it[1];});
            st.flow=null;
            return fl(res(st,[A(fill(tr.oDone,{items:itemsText(tr,f.items),sub:M(sub),dom:M(DOM),total:M(sub+DOM),pay:tr.payNames[pm],addr:f.addr,eta:st.clock==='noche'?tr.etaNight:tr.eta})),N(tr.oNote)],null,true));
          }
        }
      }
      if(f&&f.name==='reserve'&&n.length>=3&&!/[?¿]/.test(text)&&/\d|persona|people|para |for /.test(n)){
        st.flow=null;return fl(res(st,[A(fill(tr.rDone,{txt:text.slice(0,80)})),N(tr.rNote)],null,true));
      }
      if(/\b(reserv\w*|mesa|table|book)\b/.test(n)){mark(st,'reserve');st.flow={name:'reserve'};return fl(res(st,[A(tr.rAsk)],tr.rSugg));}
      items=parseItems(n);
      if(/\b(pedir|pedido|ordenar|quiero (?:un|una|dos|tres|el|la|\d)|me regala|order|i want|i d like|i ll have|tomeme|anote)\b/.test(n)||(items.length&&!/\b(cuanto|precio|vale|cuesta|how much|price)\b/.test(n)&&!/\b(tienen|hay|que tienen)\b/.test(n))){
        mark(st,'order');
        if(items.length){st.flow={name:'order',step:'addr',items:items};return fl(res(st,[A(fill(tr.oAddr,{items:itemsText(tr,items)}))],tr.addrSugg));}
        st.flow={name:'order',step:'what'};return fl(res(st,[A(tr.oWhat)],tr.oSugg));
      }
      if(/\b(domicilios?|llevan|envian|envio|despachan|delivery|deliver\w*|barrio|neighborhood)\b/.test(n)||COVERED.test(n)||OTHERZ.test(n)){
        mark(st,'delivery');
        var z=n.match(COVERED),o=n.match(OTHERZ);
        if(z)return res(st,[A(fill(tr.delYes,{zona:cap1(z[1]),dom:M(DOM)}))]);
        if(o)return res(st,[A(fill(tr.delNo,{zona:cap1(o[1])}))]);
        return res(st,[A(fill(tr.delList,{dom:M(DOM)}))]);
      }
      if(RX.pay.test(n)){mark(st,'pay');return res(st,[A(tr.pay)]);}
      if(/\b(menu|carta|almuerzos?|que tienen|que hay|platos?|comida|lunch|dishes|food|what do you have|specials?|what s for|precios?|prices?)\b/.test(n)||items.length){mark(st,'menu');return res(st,[A(fill(tr.menu,{ajiaco:M(MENU.ajiaco),bandeja:M(MENU.bandeja),almuerzo:M(MENU.almuerzo),limonada:M(MENU.limonada)}))],tr.oSugg);}
      if(RX.hours.test(n)){mark(st,'hours');return res(st,[A(tr.hours)]);}
      return null;
    }
    function repromptRestaurante(st,tr,side){var f=st.flow;if(!f)return null;if(f.name==='reserve')return[tr.rAgain,tr.rSugg];return f.step==='what'?[side?tr.oAgain:tr.oRetry,tr.oSugg]:f.step==='addr'?[tr.oAddrAgain,tr.addrSugg]:[tr.oPay,tr.paySugg];}

    /* ---------- dental office ---------- */
    function odontologia(st,text,n,tr){
      var f=st.flow,r;
      if(f&&f.name==='book'){r=booking(st,text,n,tr);if(r)return r;}
      if(f&&f.name==='pain'){
        if(YES.test(n)||/\b(separ\w+|hold|ese espacio|that opening)\b/.test(n)){st.flow={name:'book',step:'name',urg:1,slot:st.clock==='noche'?tr.urgNight:tr.urg};return fl(res(st,[A(fill(tr.bName,{slot:st.flow.slot}))],tr.nameSugg));}
        if(NO.test(n)||RX.human.test(n)||/\b(pas[ae]me|pass me)\b/.test(n))return handoff(st);
      }
      if(/\b(duele|dolor|muela|hinchad\w*|sangra\w*|urgencia|emergencia|urgente|pain|hurts?|toothache|swollen|bleeding|emergency|urgent)\b/.test(n)){
        mark(st,'pain');st.flow={name:'pain'};
        return fl(res(st,[A(fill(tr.pain,{urg:st.clock==='noche'?tr.urgNight:tr.urg}))],tr.painSugg));
      }
      if(/\b(cuanto|precios?|vale|cuesta|costo|valor|price|cost|how much)\b/.test(n)){mark(st,'price');if(!st.flow)st.lastAsk='book';return res(st,[A(fill(tr.price,{val:M(DENT.val),limp:M(DENT.limp),blan:M(DENT.blan)}))],st.flow?null:[T.yes,tr.sugg[0]]);}
      if(/\b(citas?|agendar?|agendo|valoracion|turno|reservar|reprogramar|cambiar (?:la|mi) cita|mover|appointment|book|schedule|consultation|checkup|reschedule)\b/.test(n)||(st.prevAsk==='book'&&YES.test(n))){
        mark(st,'book');st.flow={name:'book',step:'slot'};return fl(res(st,[A(tr.bOffer)],tr.bSugg));
      }
      if(RX.pay.test(n)){mark(st,'pay');return res(st,[A(tr.pay)]);}
      if(RX.hours.test(n)||/\b(donde|direccion|ubicad\w+|where|address|located)\b/.test(n)){mark(st,'hours');return res(st,[A(tr.hours)]);}
      return null;
    }

    /* ---------- clothing and footwear ---------- */
    function parseProd(n){return /\b(tenis|sneakers?|zapatillas)\b/.test(n)?'tenis':/\b(botin\w*|botas?|boots?)\b/.test(n)?'botin':/\b(chaquetas?|jackets?|impermeable)\b/.test(n)?'chaqueta':/\b(jeans?|pantalon\w*)\b/.test(n)?'jean':'';}
    function parseSize(n){var m=n.match(/\b(2[6-9]|3\d|4[0-4])\b/);if(m)return m[1];m=n.match(/\b(?:talla|size) (xs|s|m|l|xl)\b/)||n.match(/^(xs|s|m|l|xl)$/);return m?m[1].toUpperCase():'';}
    function alertAsk(st,tr,topic){mark(st,topic);st.flow={name:'alert'};return fl(res(st,[A(tr.aAsk)],[T.yes,T.no]));}
    function stock(st,tr,p,s){
      var d=SHOP[p],name=tr.prods[p];st.prod=p;
      if(!s){st.size='';return res(st,[A(fill(tr.sAsk,{Prod:cap1(name),price:M(d.p),sizes:lst(d.s)}))],d.s.slice(0,4));}
      st.size=s;
      if(d.s.indexOf(s)>=0){st.lastAsk='buy';return res(st,[A(fill(tr.sYes,{prod:name,size:s,price:M(d.p)}))],[tr.ySugg[0],tr.sugg[1]]);}
      st.lastAsk='alert';
      if(d.soon&&d.soon.indexOf(s)>=0)return res(st,[A(fill(tr.sSoon,{prod:name,size:s,sizes:lst(d.s)}))],[tr.ySugg[1],d.s[1],d.s[2]]);
      return res(st,[A(fill(tr.sNo,{prod:name,size:s,sizes:lst(d.s)}))],[tr.ySugg[1]].concat(d.s.slice(0,3)));
    }
    function payKind(n){return /\bnequi\b/.test(n)?'nequi':/\bpse\b/.test(n)?'pse':/\b(bre b|breb|llave|key)\b/.test(n)?'breb':/\b(contra ?entrega|on delivery|cod|al recibir)\b/.test(n)?'cod':'';}
    function moda(st,text,n,tr){
      var f=st.flow,p=parseProd(n),s=parseSize(n),pk=payKind(n);
      if(f&&f.name==='alert'){
        if(YES.test(n)){
          st.flow=null;var c=CLOCKS[st.clock],out;
          if(contactAllowed(c.day,c.minutes))out=tr.aYes;
          else{var nx=nextAllowed(c.day,c.minutes),a=clockText(lang,c.day,c.minutes),b=clockText(lang,nx.day,nx.minutes);out=fill(tr.aYesNight,{day:a.day,time:a.time,nday:b.day,ntime:b.time});}
          return fl(res(st,[A(out),N(tr.aNote)],null,true));
        }
        if(NO.test(n)){st.flow=null;return fl(res(st,[A(tr.aNo)]));}
      }
      if(f&&f.name==='buy'){
        if(f.step==='what'){if(p&&s&&SHOP[p].s.indexOf(s)>=0){st.prod=p;st.size=s;f.step='pay';return fl(res(st,[A(fill(tr.buyPay,{prod:tr.prods[p],size:s,price:M(SHOP[p].p)}))],tr.paySugg));}if(p){st.flow=null;return stock(st,tr,p,s);}}
        if(f.step==='pay'&&pk){st.flow=null;return fl(res(st,[A(tr.payX[pk]),A(fill(tr.buyDone,{prod:tr.prods[st.prod],size:st.size})),N(tr.buyNote)],null,true));}
      }
      if(/\b(avis\w+|notifi\w+|cuando llegue\w*|let me know|notify|alert|when it arrives|when they arrive)\b/.test(n)||(st.prevAsk==='alert'&&YES.test(n)))return alertAsk(st,tr,'alert');
      if(!f&&(st.prevAsk==='alert'||st.prevAsk==='buy')&&NO.test(n))return res(st,[A(tr.aNo2)]);
      if(/\b(promocion\w*|ofertas?|descuentos?|rebajas|promos?|promotions?|deals?|discounts?)\b/.test(n)){mark(st,'promo');st.lastAsk='alert';return res(st,[A(tr.promo)],[T.yes,T.no]);}
      if(/\b(comprar|lo quiero|la quiero|los quiero|me lo llevo|me los llevo|separ\w+|apart\w+|buy|i ll take|purchase|set (?:it|that|them) aside)\b/.test(n)||(st.prevAsk==='buy'&&YES.test(n))){
        mark(st,'buy');
        if(p)st.prod=p;if(s)st.size=s;
        if(st.prod&&st.size&&SHOP[st.prod].s.indexOf(st.size)>=0){st.flow={name:'buy',step:'pay'};return fl(res(st,[A(fill(tr.buyPay,{prod:tr.prods[st.prod],size:st.size,price:M(SHOP[st.prod].p)}))],tr.paySugg));}
        st.flow={name:'buy',step:'what'};return fl(res(st,[A(tr.buyAsk),A(fill(tr.catalog,{tenis:M(SHOP.tenis.p),botin:M(SHOP.botin.p),chaqueta:M(SHOP.chaqueta.p),jean:M(SHOP.jean.p)}))],[]));
      }
      if(/\b(cambi\w+|devol\w+|garantia|no me queda\w*|exchange|returns?|refund|does not fit|doesn t fit)\b/.test(n)){mark(st,'exchange');return res(st,[A(tr.exchange)]);}
      if(/\b(envios?|envian|domicilios?|despach\w+|shipping|ship|deliver\w*)\b/.test(n)||/\bsoacha\b/.test(n)){mark(st,'ship');return res(st,[A(/\bsoacha\b/.test(n)?fill(tr.shipSoacha,{s1:M(SHIP.s1)}):fill(tr.ship,{s1:M(SHIP.s1),s2:M(SHIP.s2)}))]);}
      if(pk&&!p){mark(st,'pay');return res(st,[A(tr.payX[pk])]);}
      if(RX.pay.test(n)&&!p){mark(st,'pay');return res(st,[A(tr.pay)],tr.paySugg);}
      if(p){mark(st,'stock');return stock(st,tr,p,s);}
      if(s&&st.prod){mark(st,'stock');return stock(st,tr,st.prod,s);}
      if(/\b(tallas?|numero|tienen|hay|disponible\w*|catalogo|productos?|que venden|stock|sizes?|available|catalog|products?|what do you (?:have|sell))\b/.test(n)){mark(st,'stock');return res(st,[A(fill(tr.catalog,{tenis:M(SHOP.tenis.p),botin:M(SHOP.botin.p),chaqueta:M(SHOP.chaqueta.p),jean:M(SHOP.jean.p)}))],[]);}
      if(RX.hours.test(n)){mark(st,'hours');return res(st,[A(tr.hours)]);}
      return null;
    }

    /* ---------- real estate ---------- */
    function homeLine(tr,k){var h=HOMES[k];return '• '+code(k)+': '+fill(tr.list[k],{p:M(h.p),a:h.a?M(h.a):''});}
    function inmobiliaria(st,text,n,tr){
      var f=st.flow,r,k;
      if(f&&f.name==='book'){r=booking(st,text,n,tr);if(r)return r;}
      var c=n.match(/\b([av]) ?(101|102|201|202)\b/);if(c&&HOMES[c[1].toUpperCase()+c[2]])st.home=c[1].toUpperCase()+c[2];
      if(/\b(visit\w*|conocer\w*|agendar?|agendo|cita|mostrar|viewing|see it|see one|tour|schedule|showing)\b/.test(n)||(st.prevAsk==='visit'&&YES.test(n))){
        mark(st,'visit');if(!st.home)st.home='A101';
        st.flow={name:'book',step:'slot'};return fl(res(st,[A(fill(tr.vOffer,{code:code(st.home),short:tr.short[st.home]}))],tr.bSugg));
      }
      if(/\b(documentos?|requisitos?|papeles|fiador|codeudor|estudio|aseguradora|requirements?|documents?|paperwork|cosigner|guarantor)\b/.test(n)){mark(st,'docs');return res(st,[A(tr.docs)]);}
      if(/\b(mascotas?|perr\w+|gat\w+|pets?|dogs?|cats?)\b/.test(n)){mark(st,'pets');return res(st,[A(tr.pets)]);}
      if(/\b(busco|buscando|buscamos|necesito|apartamentos?|aptos?|casas?|apartaestudios?|arriendos?|arrendar|alquil\w*|ventas?|comprar|habitaciones|alcobas|inmuebles?|que tienen|disponibles?|looking for|apartments?|houses?|studios?|rent|buy|for sale|bedrooms?|propert\w+|listings?|available)\b/.test(n)||c){
        mark(st,'search');
        var op=/\b(arriendos?|arrendar|alquil\w*|rent\w*)\b/.test(n)?'rent':/\b(ventas?|comprar?|compra|buy|sale|purchase)\b/.test(n)?'sale':'';
        var zone=(n.match(/\b(chapinero|teusaquillo|cedritos|chia)\b/)||[])[1]||'';
        var rm=n.match(/\b(\d|una|un|dos|tres|cuatro|one|two|three|four) (?:habitacion\w*|alcobas?|cuartos?|bed\w*)\b/), rooms=rm?(NUM[rm[1]]||+rm[1]):0;
        if(c){st.lastAsk='visit';return res(st,[A(homeLine(tr,st.home).slice(2)),A(tr.more)],[T.yes,tr.sugg[2]]);}
        var all=Object.keys(HOMES), hit=all.filter(function(x){var h=HOMES[x];return(!op||h.op===op)&&(!zone||h.zone===zone)&&(!rooms||h.rooms===rooms);});
        var show=hit.length?hit:all.filter(function(x){return !op||HOMES[x].op===op;});
        show=show.slice(0,3);st.home=show[0];st.lastAsk='visit';
        return res(st,[A((hit.length?tr.found:tr.none)+'\n'+show.map(function(x){return homeLine(tr,x);}).join('\n')+'\n'+tr.more)],[T.yes,tr.sugg[2]]);
      }
      if(RX.pay.test(n)||/\b(canon|administracion)\b/.test(n)){mark(st,'pay');return res(st,[A(tr.pay)]);}
      if(RX.hours.test(n)){mark(st,'hours');return res(st,[A(tr.hours)]);}
      return null;
    }

    var TRADE={restaurante:restaurante,odontologia:odontologia,moda:moda,inmobiliaria:inmobiliaria};

    /* the pending question again: side = after answering something else, otherwise after not understanding */
    function reprompt(st,tr,side){
      var f=st.flow;if(!f)return null;
      if(st.trade==='restaurante')return repromptRestaurante(st,tr,side);
      if(f.name==='book')return f.step==='slot'?[side?tr.bAgain:tr.bRetry,tr.bSugg]:[tr.nameAgain,tr.nameSugg];
      if(f.name==='alert')return[tr.aRetry,[T.yes,T.no]];
      if(f.name==='pain')return[tr.painAgain,tr.painSugg];
      if(f.name==='buy')return f.step==='pay'?[fill(tr.buyPay,{prod:tr.prods[st.prod],size:st.size,price:M(SHOP[st.prod].p)}),tr.paySugg]:[tr.buyAsk,[]];
      return null;
    }

    return{
      lang:lang,
      trades:Object.keys(T.trades).map(function(k){return{id:k,label:T.trades[k].label,biz:T.trades[k].biz,ini:T.trades[k].ini};}),
      text:T,
      start:function(trade,clock){
        if(!T.trades[trade])trade='restaurante';
        clock=clock==='noche'?'noche':'dia';
        var st={trade:trade,clock:clock,flow:null,topics:[],used:[],lastUser:'',lastAsk:'',prevAsk:'',prod:'',size:'',home:'',fb:0,turns:0};
        return res(st,[A(fill(clock==='noche'?T.helloNight:T.hello,{biz:T.trades[trade].biz}))]);
      },
      reply:function(st,text){
        text=String(text||'').slice(0,200);
        var n=norm(text), tr=T.trades[st.trade], r, rp;
        st.turns++;st.lastUser=text;if(tr.sugg.indexOf(text)>=0&&st.used.indexOf(text)<0)st.used.push(text);
        if(!n)return res(st,[A(T.fallback)]);
        /* asking for a person is always honored, at any step */
        if(RX.human.test(n))return handoff(st);
        /* prevAsk: the yes/no question the agent asked last time, if any */
        st.prevAsk=st.lastAsk;st.lastAsk='';
        r=TRADE[st.trade](st,text,n,tr);
        if(!r){
          if(RX.isbot.test(n))r=res(st,[A(fill(T.isbot,{biz:tr.biz}))]);
          else if(RX.thanks.test(n))r=res(st,[A(T.thanks)]);
          else if(RX.hello.test(n))r=res(st,[A(fill(T.hello,{biz:tr.biz}))]);
        }
        if(r){
          st.fb=0;
          /* a side answer while a step is pending: answer, then ask the pending question again */
          if(!r.flow&&!r.end&&st.flow){rp=reprompt(st,tr,true);if(rp){r.out.push(A(rp[0]));r.sugg=rp[1];}}
          return r;
        }
        /* not understood */
        st.fb++;
        if(st.fb>=3||(st.fb>=2&&!st.flow)){r=handoff(st);r.out.unshift(A(T.fallback2));return r;}
        if(st.flow&&/[?¿]/.test(text)){rp=reprompt(st,tr,true);if(rp)return res(st,[A(T.hold),A(rp[0])],rp[1]);}
        rp=reprompt(st,tr,false);
        if(rp)return res(st,[A(rp[0])],rp[1]);
        return res(st,[A(T.fallback)],left(st).length?left(st):[T.human]);
      }
    };
  }

  if(typeof module==='object'&&module.exports){module.exports={createEngine:createEngine,contactAllowed:contactAllowed,nextAllowed:nextAllowed,norm:norm,money:money,clockText:clockText};}
  if(typeof document==='undefined')return;

  /* =====================================================================
     2. INTERFACE (only when the page has the demo container)
     ===================================================================== */
  var d=document;
  function boot(){
    var root=d.getElementById('demo-oficios');
    if(!root||root.getAttribute('data-demo-ready'))return;
    root.setAttribute('data-demo-ready','1');
    var lang=(d.documentElement.lang||'es').indexOf('en')===0?'en':'es', ES=lang==='es';
    var E=createEngine(lang);
    var UI=ES?{
      pick:'Escoja un tipo de negocio',clock:'Hora simulada',dia:'Martes, 10:15 a. m.',noche:'Domingo, 9:40 p. m.',
      status:'Agente virtual · demostración',badge:'Demostración',log:'Conversación de demostración',
      sugg:'Mensajes sugeridos',ph:'Escriba como si fuera un cliente…',label:'Su mensaje como cliente',send:'Enviar',
      who:{me:'Cliente: ',agent:'Agente: ',team:'Equipo: ',note:'Nota: '},typing:'El agente está escribiendo',
      ctaT:'¿Quiere un agente así en el WhatsApp de su negocio?',ctaP:'Lo configuramos con su menú, sus precios, sus horarios y sus reglas, y con una persona de su equipo siempre al lado.',
      ctaWa:'Pedirlo por WhatsApp',ctaForm:'Pedir mi cotización gratis',again:'Empezar de nuevo',
      wa:'Hola Stephany, vengo de bogotaseo.com (demo del agente: {t}) y quiero más información.',contact:'/contacto/',
      foot:'Demostración con un negocio inventado. Nada de lo que escriba se envía ni se guarda.'
    }:{
      pick:'Pick a type of business',clock:'Simulated time',dia:'Tuesday, 10:15 a.m.',noche:'Sunday, 9:40 p.m.',
      status:'Virtual agent · demo',badge:'Demo',log:'Demo conversation',
      sugg:'Suggested messages',ph:'Type as if you were a customer…',label:'Your message as the customer',send:'Send',
      who:{me:'Customer: ',agent:'Agent: ',team:'Team: ',note:'Note: '},typing:'The agent is typing',
      ctaT:"Want an agent like this on your business's WhatsApp?",ctaP:'We set it up with your menu, prices, hours and rules, and with a person from your team always close by.',
      ctaWa:'Ask for it on WhatsApp',ctaForm:'Get my free quote',again:'Start over',
      wa:'Hi Stephany, I found you on bogotaseo.com (agent demo: {t}) and would like more information.',contact:'/en/contact/',
      foot:'Demo with an invented business. Nothing you type is sent or stored.'
    };
    var reduce=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    /* static buttons around the demo: jump to the quote form when this page has one */
    if(d.getElementById('cotizar')){var qs=d.querySelectorAll('[data-demo-cotizar]'),qi;for(qi=0;qi<qs.length;qi++)qs[qi].setAttribute('href','#cotizar');}

    function el(tag,cls,text){var e=d.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
    function attrs(e,o){for(var k in o){if(Object.prototype.hasOwnProperty.call(o,k))e.setAttribute(k,o[k]);}return e;}

    var trade=E.trades[0].id, clock='dia', state=null, busy=0, ended=false;

    /* controls: type of business + simulated time */
    var ctrlHost=d.getElementById('demo-oficios-controls'), ctrl=el('div','demo-ctrl');
    var pick=attrs(el('div','demo-pick'),{role:'group','aria-label':UI.pick});
    pick.appendChild(el('p','demo-ctrl__label',UI.pick));
    var pickRow=el('div','demo-pick__row');pick.appendChild(pickRow);
    var pickBtns={};
    E.trades.forEach(function(t){
      var b=attrs(el('button','demo-pick__btn',t.label),{type:'button','aria-pressed':t.id===trade?'true':'false'});
      b.addEventListener('click',function(){trade=t.id;sync();start(true);});
      pickBtns[t.id]=b;pickRow.appendChild(b);
    });
    var clk=attrs(el('div','demo-clock'),{role:'group','aria-label':UI.clock});
    clk.appendChild(el('p','demo-ctrl__label',UI.clock));
    var clkRow=el('div','demo-clock__row');clk.appendChild(clkRow);
    var clkBtns={};
    ['dia','noche'].forEach(function(c){
      var b=attrs(el('button','demo-clock__btn',UI[c]),{type:'button','aria-pressed':c===clock?'true':'false'});
      b.addEventListener('click',function(){clock=c;sync();start(true);});
      clkBtns[c]=b;clkRow.appendChild(b);
    });
    ctrl.appendChild(pick);ctrl.appendChild(clk);

    /* phone */
    var phone=el('div','demo-phone'), screen=el('div','demo-screen');
    var head=el('div','demo-head'), av=attrs(el('span','demo-head__av'),{'aria-hidden':'true'}), hd=el('div','demo-head__txt');
    var hName=el('strong','demo-head__name'), hStat=el('span','demo-head__status',UI.status), badge=el('span','demo-head__badge',UI.badge);
    hd.appendChild(hName);hd.appendChild(hStat);head.appendChild(av);head.appendChild(hd);head.appendChild(badge);
    var msgs=attrs(el('div','demo-msgs'),{role:'log','aria-live':'polite','aria-relevant':'additions','aria-label':UI.log,tabindex:'0'});
    var sugg=attrs(el('div','demo-sugg'),{role:'group','aria-label':UI.sugg});
    var foot=el('div','demo-foot');
    var lab=attrs(el('label','demo-vh',UI.label),{'for':'demo-oficios-in'});
    var inp=attrs(el('input','demo-foot__in'),{id:'demo-oficios-in',type:'text',maxlength:'200',autocomplete:'off',placeholder:UI.ph,enterkeyhint:'send'});
    var send=attrs(el('button','demo-foot__send'),{type:'button','aria-label':UI.send});
    send.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3 20.5l18-8.5L3 3.5l2.5 7L15 12l-9.5 1.5z"/></svg>';
    foot.appendChild(lab);foot.appendChild(inp);foot.appendChild(send);
    screen.appendChild(head);screen.appendChild(msgs);screen.appendChild(sugg);screen.appendChild(foot);
    phone.appendChild(attrs(el('span','demo-phone__notch'),{'aria-hidden':'true'}));phone.appendChild(screen);
    var under=el('p','demo-under',UI.foot);

    while(root.firstChild)root.removeChild(root.firstChild);
    if(ctrlHost){while(ctrlHost.firstChild)ctrlHost.removeChild(ctrlHost.firstChild);ctrlHost.appendChild(ctrl);}else root.appendChild(ctrl);
    root.appendChild(phone);root.appendChild(under);
    root.className=(root.className?root.className+' ':'')+'demo-on';

    function sync(){
      var k;for(k in pickBtns)pickBtns[k].setAttribute('aria-pressed',k===trade?'true':'false');
      for(k in clkBtns)clkBtns[k].setAttribute('aria-pressed',k===clock?'true':'false');
    }
    function scroll(){msgs.scrollTop=msgs.scrollHeight;}
    function bubble(who,text){
      var m=el('div','demo-m demo-m--'+who);
      m.appendChild(el('span','demo-vh',UI.who[who]));
      m.appendChild(d.createTextNode(text));
      msgs.appendChild(m);scroll();return m;
    }
    /* kbd: the last suggestion was chosen from the keyboard, so focus goes back to the new suggestions
       (a tap or a mouse click leaves focus alone: no on-screen keyboard popping up on a phone) */
    var kbd=false;
    function setSugg(list){
      while(sugg.firstChild)sugg.removeChild(sugg.firstChild);
      (list||[]).slice(0,5).forEach(function(t){
        var b=attrs(el('button','demo-sugg__btn',t),{type:'button'});
        b.addEventListener('click',function(e){kbd=!!(e&&e.detail===0);say(t);});
        sugg.appendChild(b);
      });
    }
    function cta(){
      var t=null;E.trades.forEach(function(x){if(x.id===trade)t=x;});
      var c=el('div','demo-cta');
      c.appendChild(el('strong','demo-cta__t',UI.ctaT));c.appendChild(el('p','demo-cta__p',UI.ctaP));
      var row=el('div','demo-cta__row');
      var a=attrs(el('a','demo-cta__wa',UI.ctaWa),{href:'https://wa.me/17202496588?text='+encodeURIComponent(UI.wa.replace('{t}',t.label.toLowerCase())),target:'_blank',rel:'noopener'});
      var f=attrs(el('a','demo-cta__form',UI.ctaForm),{href:d.getElementById('cotizar')?'#cotizar':UI.contact});
      var r=attrs(el('button','demo-cta__again',UI.again),{type:'button'});
      r.addEventListener('click',function(e){var k=!!(e&&e.detail===0);start(true);if(k)inp.focus();});
      row.appendChild(a);row.appendChild(f);row.appendChild(r);c.appendChild(row);
      msgs.appendChild(c);scroll();
    }
    /* agent lines appear one by one, with a short "typing" pause */
    function play(r,token){
      var i=0;
      function next(){
        if(token!==busy)return;
        if(i>=r.out.length){setSugg(r.sugg);scroll();if(r.end&&!ended){ended=true;cta();}if(kbd){kbd=false;(sugg.firstChild||inp).focus();}return;}
        var m=r.out[i++], wait=reduce?0:(m.who==='note'?350:Math.min(500+m.t.length*6,1300)), dots=null;
        if(wait&&m.who!=='note'){dots=attrs(el('div','demo-typing'),{'aria-hidden':'true'});dots.appendChild(el('span'));dots.appendChild(el('span'));dots.appendChild(el('span'));msgs.appendChild(dots);scroll();}
        setTimeout(function(){
          if(dots&&dots.parentNode)dots.parentNode.removeChild(dots);
          if(token!==busy)return;
          bubble(m.who,m.t);next();
        },wait);
      }
      next();
    }
    function start(reset){
      busy++;ended=false;
      var t=null;E.trades.forEach(function(x){if(x.id===trade)t=x;});
      av.textContent=t.ini;hName.textContent=t.biz;
      if(reset)while(msgs.firstChild)msgs.removeChild(msgs.firstChild);
      var r=E.start(trade,clock);state=r.state;
      bubble('note',(ES?'Negocio inventado · ':'Invented business · ')+UI[clock]);
      setSugg([]);play(r,busy);
    }
    function say(text){
      text=String(text||'').replace(/^\s+|\s+$/g,'');
      if(!text||!state)return;
      if(ended){ended=false;}
      busy++;bubble('me',text);setSugg([]);
      var r=E.reply(state,text);state=r.state;play(r,busy);
    }
    function typed(){var v=inp.value;inp.value='';say(v);}
    send.addEventListener('click',typed);
    inp.addEventListener('keydown',function(e){if(e.key==='Enter'||e.keyCode===13){e.preventDefault();typed();}});

    start(true);
  }
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',boot);else boot();
})();
