(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const CONTACT = 'xhaferidesign@gmail.com';
  const en = {
    headline:'One night.\nA thousand\nperspectives.',
    menuOpen:'Open menu',menuClose:'Close menu',title:'Memori — One night. A thousand perspectives.',
    dateLabel:'Event date',venueLabel:'Location',detailsLabel:'Details',
    inquiry:'Memori event inquiry',unspecified:'Not specified',
    opening:'Your email app should open. Review the message and send it. If nothing opens, use Copy inquiry.',
    copied:'Inquiry copied. Paste it into an email to xhaferidesign@gmail.com.',
    copyManual:'Copy the selected message and send it to xhaferidesign@gmail.com.',
    tooLong:'Your message is too long to open reliably in an email app. Copy the inquiry and send it to xhaferidesign@gmail.com.',
    scanAlt:'Wedding table invitation card',captureAlt:'Guest taking a picture on a phone',reliveAlt:'Wedding guests watching a film projected on a screen',copyAlt:'Your inquiry'
  };
  const sq = {
    skip:'Kalo te përmbajtja',experience:'Përvoja',how:'Si funksionon',faq:'Pyetje të shpeshta',language:'Gjuha',organizer:'Hyrja e organizatorit',book:'Rezervo eventin',return:'Kthehu te eventi yt',admin:'Administrimi',
    headline:"Festa jote.\nMe sytë e\ntë ftuarve.",subhead:"Rikthehu te çastet e bukura të festës, ashtu siç i përjetuan njerëzit e tu më të dashur.",discover:"Zbulo si funksionon",
    memoryTitle:"Çaste që nuk i pe vetë.",memoryText:"Fotot, urimet dhe mesazhet me zë të të ftuarve shndërrohen në një film që do ta ruash me dashuri.",watch:"Shiko filmin",sample:"45 sekonda · demonstrim",filmCaption:"Një film për telefon dhe për ekranin e madh.",tryGuest:"Provoje si i ftuar",
    howTitle:"Si funksionon?",howSub:"Nuk ka nevojë për aplikacion. Vetëm pak sekonda për të ruajtur një kujtim.",scan:'Skano.',scanText:"Të ftuarit skanojnë kodin QR dhe shkruajnë emrin. Nuk kanë nevojë të instalojnë asgjë.",capture:"Krijo kujtime.",captureText:"Një foto, një urim ose një mesazh me zë. Secili i ftuar mund të lërë kujtimin e vet.",relive:"Përjetoje përsëri.",reliveText:"Në fund të festës, shikojeni filmin së bashku. Të ftuarit mund ta shikojnë përsëri dhe ta shkarkojnë.",
    celebrate:"Për ditët që mbeten në zemër.",celebrateText:"Qoftë dasmë, ditëlindje apo përvjetor, çdo festë ka një histori që ia vlen të ruhet.",
    bookTitle:"Le ta bëjmë festën tënde të paharrueshme.",bookText:"Na trego pak për festën që po planifikon. Do të flasim për datën, organizimin dhe mundësitë e rezervimit.",
    name:'Emri yt',email:'Adresa e emailit',eventType:'Lloji i eventit',choose:'Zgjidh llojin e eventit',wedding:'Dasmë',birthday:'Ditëlindje',anniversary:'Përvjetor',other:'Festë tjetër',eventDate:'Data e eventit (opsionale)',venue:'Vendi (opsionale)',details:'Na trego më shumë (opsionale)',send:"Përgatit emailin",copy:'Kopjo kërkesën',formHint:"Kërkesa hapet në aplikacionin e emailit. Kontrolloje dhe dërgoje vetë. Nuk dërgohet asgjë automatikisht.",
    faqTitle:'Disa gjëra që duhet të dish.',q1:'A duhet të ftuarit të shkarkojnë një aplikacion?',a1:'Jo. Memori funksionon në shfletuesin e telefonit. Të ftuarit skanojnë kodin QR ose hapin lidhjen e ftesës.',
    q2:"A u duhet internet të ftuarve?",a2:"Po. Për t’u bashkuar me eventin dhe për të dërguar kujtime, nevojitet internet. Nëse lidhja ndërpritet, mbaje Memori të hapur dhe provo t’i dërgosh përsëri kur të rikthehet interneti.",
    q3:'A mund të kthehen të ftuarit te kujtimet e tyre?',a3:"Po, nga i njëjti telefon dhe i njëjti shfletues. Mos përdor shfletim privat dhe mos i fshi të dhënat e shfletuesit, që të mund të rikthehesh te kujtimet e tua.",
    q4:'Kush mund t’i shohë kujtimet?',a4:"Organizatorët e eventit dhe administratorët e Memori mund t’i shohin kujtimet e dërguara. Pas publikimit, albumi është i hapur për shtatë ditë përmes lidhjes së ftesës, përveçse nëse eventi mbyllet ose fshihet më herët. Ndaje lidhjen vetëm me të ftuarit.",
    q5:'Po nëse të ftuarit bëjnë vetëm foto?',a5:"Pa merak. Urimet me shkrim dhe mesazhet me zë nuk janë të detyrueshme. Filmi përshtatet me kujtimet që janë mbledhur.",
    q6:'A mund ta shfaqim filmin gjatë festës?',a6:'Po. Mund të përgatitësh një prezantim horizontal për projektor ose ekran dhe një version vertikal për telefona. Filmi mund të shkarkohet pasi të jetë gati.',
    illustrative:"Fotot dhe kujtimet në këtë faqe janë krijuar për demonstrim.",menuOpen:'Hap menunë',menuClose:'Mbyll menunë',title:"Memori — Festa jote, me sytë e të ftuarve.",
    dateLabel:'Data e eventit',venueLabel:'Vendi',detailsLabel:'Hollësitë',inquiry:'Kërkesë për rezervim në Memori',unspecified:'Nuk është përcaktuar',
    opening:"Hap emailin, kontrollo mesazhin dhe dërgoje. Nëse emaili nuk hapet, kopjo kërkesën.",copied:'Kërkesa u kopjua. Dërgoje me email te xhaferidesign@gmail.com.',copyManual:'Kopjo mesazhin e zgjedhur dhe dërgoje te xhaferidesign@gmail.com.',tooLong:'Mesazhi është tepër i gjatë për t’u hapur me siguri në aplikacionin e emailit. Kopjoje dhe dërgoje te xhaferidesign@gmail.com.',
    scanAlt:'Kartë ftese në tavolinën e dasmës',captureAlt:'I ftuar që fotografon me telefon',reliveAlt:'Të ftuarit shikojnë filmin në projektor',copyAlt:'Kërkesa jote'
  };
  const mk = {
    skip:'Прескокни до содржината',experience:'Доживувањето',how:'Како функционира',faq:'Чести прашања',language:'Јазик',organizer:'Најава за организатори',book:'Резервирај настан',return:'Врати се на твојот настан',admin:'Администрација',
    headline:"Твојата прослава.\nНиз очите\nна гостите.",subhead:"Доживеј ги повторно омилените моменти од прославата, онака како што ги видоа твоите најблиски.",discover:"Дознај како функционира",
    memoryTitle:"Моменти што можеби ти промакнале.",memoryText:"Фотографиите, честитките и гласовните пораки на гостите стануваат еден филм што ќе го чуваш со љубов.",watch:"Погледни го филмот",sample:"45 секунди · демонстрација",filmCaption:"Филм за телефон и за голем екран.",tryGuest:"Пробај како гостин",
    howTitle:"Како функционира?",howSub:"Без инсталирање апликација. Потребни се само неколку секунди за да зачуваш спомен.",scan:'Скенирај.',scanText:"Гостите го скенираат QR-кодот и го внесуваат своето име. Нема потреба да инсталираат ништо.",capture:"Зачувај спомен.",captureText:"Фотографија, честитка или гласовна порака — секој гостин може да остави свој спомен.",relive:"Доживеј повторно.",reliveText:"На крајот од прославата, погледнете го филмот заедно. Гостите можат повторно да го гледаат и да го преземат.",
    celebrate:"За деновите што остануваат во срцето.",celebrateText:"Свадба, роденден или годишнина — секоја прослава има приказна што вреди да се зачува.",
    bookTitle:"Да ја направиме твојата прослава незаборавна.",bookText:"Раскажи ни малку за прославата што ја планираш. Ќе се договориме за датумот, организацијата и можностите за резервација.",
    name:'Твоето име',email:'Е-пошта',eventType:'Вид на настан',choose:'Избери настан',wedding:'Свадба',birthday:'Роденден',anniversary:'Годишнина',other:'Друга прослава',eventDate:'Датум на настанот (незадолжително)',venue:'Локација (незадолжително)',details:'Раскажи ни повеќе (незадолжително)',send:"Подготви порака",copy:'Копирај го барањето',formHint:"Барањето ќе се отвори во апликацијата за е-пошта. Провери го и испрати го. Ништо не се испраќа автоматски.",
    faqTitle:'Неколку работи што треба да ги знаеш.',q1:'Дали гостите треба да преземат апликација?',a1:"Не. Memori се отвора директно во прелистувачот на телефонот, со скенирање на QR-кодот или преку линкот од поканата.",
    q2:'Дали на гостите им треба интернет?',a2:"Да. За да се приклучат на прославата и да споделат спомени, потребна им е интернет-врска. Ако се прекине врската, остави го Memori отворен и обиди се повторно да ги испратиш спомените кога ќе се врати интернетот.",
    q3:'Дали гостите можат да се вратат на своите спомени?',a3:"Да, од истиот телефон и прелистувач. Избегнувај приватно прелистување и не ги бриши податоците од прелистувачот, за да можеш да се вратиш на своите спомени.",
    q4:'Кој може да ги види спомените?',a4:"Организаторите на настанот и администраторите на Memori можат да ги прегледаат испратените спомени. По објавувањето, албумот е достапен седум дена преку линкот од поканата, освен ако настанот не се затвори или избрише порано. Споделувај го линкот само со поканетите гости.",
    q5:"Што ако гостите прават само фотографии?",a5:"Нема проблем. Честитките и гласовните пораки не се задолжителни. Филмот се приспособува на собраните спомени.",
    q6:'Може ли да го прикажеме филмот на прославата?',a6:'Да. Може да подготвиш широкоекранска проекција и вертикална верзија за телефони. Готовиот филм може да се преземе.',
    illustrative:"Фотографиите и спомените на оваа страница се создадени за демонстрација.",menuOpen:'Отвори мени',menuClose:'Затвори мени',title:"Memori — Твојата прослава низ очите на гостите.",
    dateLabel:'Датум на настанот',venueLabel:'Локација',detailsLabel:'Детали',inquiry:'Барање за настан со Memori',unspecified:'Не е наведено',
    opening:"Отвори ја е-поштата, провери ја пораката и испрати ја. Ако не се отвори, копирај го барањето.",copied:'Барањето е копирано. Испрати го на xhaferidesign@gmail.com.',copyManual:'Копирај ја избраната порака и испрати ја на xhaferidesign@gmail.com.',tooLong:'Пораката е предолга за сигурно отворање во апликацијата за е-пошта. Копирај ја и испрати ја на xhaferidesign@gmail.com.',
    scanAlt:'Покана на свадбена маса',captureAlt:'Гостин фотографира со телефон',reliveAlt:'Гости гледаат филм на проектор',copyAlt:'Твоето барање'
  };
  const tr = {
    skip:'İçeriğe geç',experience:'Deneyim',how:'Nasıl çalışır',faq:'Sık sorulan sorular',language:'Dil',organizer:'Organizatör girişi',book:'Etkinliğini planla',return:'Etkinliğine dön',admin:'Yönetim',
    headline:"Senin gecen.\nMisafirlerinin\ngözünden.",subhead:"Özel gününün en güzel anlarını, sevdiklerinin gözünden bir kez daha yaşa.",discover:"Nasıl çalıştığını keşfet",
    memoryTitle:"Belki de hiç görmediğin anlar.",memoryText:"Misafirlerinin fotoğrafları, içten dilekleri ve sesli mesajları ömür boyu saklayacağın bir filmde buluşur.",watch:"Tanıtım filmini izle",sample:"45 saniye · örnek gösterim",filmCaption:"Hem telefon hem büyük ekran için bir film.",tryGuest:"Misafir olarak dene",
    howTitle:'Nasıl çalışır?',howSub:"Uygulama indirmeden, birkaç saniyede anı bırak.",scan:"QR kodu okut.",scanText:"Misafirler QR kodunu okutup adlarını yazar. Herhangi bir uygulama yüklemeleri gerekmez.",capture:"Anı bırak.",captureText:"Bir fotoğraf, içten bir dilek ya da sesli mesaj… Her misafir geceden kendi anısını bırakabilir.",relive:"Yeniden yaşa.",reliveText:"Kutlamanın sonunda filmi hep birlikte izleyin. Misafirler filmi daha sonra tekrar izleyebilir ve indirebilir.",
    celebrate:"Kalbinde yer eden günler için.",celebrateText:"Düğün, doğum günü ya da yıl dönümü… Her kutlamanın saklamaya değer bir hikâyesi vardır.",
    bookTitle:"Geceni birlikte unutulmaz kılalım.",bookText:"Planladığın kutlamadan biraz bahset. Tarihi, organizasyonu ve rezervasyon seçeneklerini birlikte değerlendirelim.",
    name:'Adın',email:'E-posta adresin',eventType:'Etkinlik türü',choose:'Etkinlik seç',wedding:'Düğün',birthday:'Doğum günü',anniversary:'Yıldönümü',other:'Diğer kutlama',eventDate:'Etkinlik tarihi (isteğe bağlı)',venue:'Konum (isteğe bağlı)',details:'Etkinliğinden bahset (isteğe bağlı)',send:"E-postayı hazırla",copy:'Talebi kopyala',formHint:"Talebin e-posta uygulamanda açılır. Mesajı kontrol edip kendin gönder. Form otomatik olarak mesaj göndermez.",
    faqTitle:'Bilmen gereken birkaç şey.',q1:'Misafirlerin uygulama indirmesi gerekiyor mu?',a1:"Hayır. Memori telefonun internet tarayıcısında açılır. Misafirler QR kodunu okutur veya davet bağlantısına dokunur.",
    q2:'Misafirlerin internet bağlantısına ihtiyacı var mı?',a2:"Evet. Etkinliğe katılmak ve anıları göndermek için internet bağlantısı gerekir. Bağlantı kesilirse Memori’yi açık tut; internet geri geldiğinde gönderimi yeniden dene.",
    q3:'Misafirler anılarına geri dönebilir mi?',a3:"Evet, aynı telefon ve tarayıcı üzerinden. Anılarına yeniden ulaşabilmek için gizli sekme kullanma ve tarayıcı verilerini silme.",
    q4:'Anıları kimler görebilir?',a4:"Etkinlik organizatörleri ve Memori yöneticileri gönderilen anıları inceleyebilir. Albüm yayınlandıktan sonra, etkinlik daha önce kapatılmadığı veya silinmediği sürece yedi gün boyunca davet bağlantısıyla izlenebilir. Bağlantıyı yalnızca davetlilerle paylaş.",
    q5:'Misafirler yalnızca fotoğraf çekerse ne olur?',a5:"Hiç sorun değil. Yazılı dilek ve sesli mesaj bırakmak isteğe bağlıdır. Film, toplanan anılara göre şekillenir.",
    q6:'Filmi etkinlikte gösterebilir miyiz?',a6:'Evet. Projektör veya ekran için yatay, telefonlar için dikey bir gösterim hazırlayabilirsin. Hazır olduğunda film indirilebilir.',
    illustrative:"Bu sayfadaki görseller ve anılar tanıtım amacıyla hazırlanmıştır.",menuOpen:'Menüyü aç',menuClose:'Menüyü kapat',title:"Memori — Senin gecen, misafirlerinin gözünden.",
    dateLabel:'Etkinlik tarihi',venueLabel:'Konum',detailsLabel:'Ayrıntılar',inquiry:'Memori etkinlik talebi',unspecified:'Belirtilmedi',
    opening:"E-posta uygulamanı açıp mesajı kontrol ederek gönder. Açılmazsa talebi kopyala.",copied:'Talep kopyalandı. xhaferidesign@gmail.com adresine e-posta ile gönder.',copyManual:'Seçili mesajı kopyalayıp xhaferidesign@gmail.com adresine gönder.',tooLong:'Mesaj e-posta uygulamasında güvenilir biçimde açılamayacak kadar uzun. Kopyalayıp xhaferidesign@gmail.com adresine gönder.',
    scanAlt:'Düğün masasında davet kartı',captureAlt:'Telefonla fotoğraf çeken misafir',reliveAlt:'Projeksiyonda film izleyen düğün misafirleri',copyAlt:'Talebin'
  };
  const textNodes = [...document.querySelectorAll('[data-t]')];
  for (const node of textNodes) if (!(node.dataset.t in en)) en[node.dataset.t] = node.textContent.trim();
  const lex = {en,sq,mk,tr};
  let lang = 'en';
  const normalize = v => String(v || '').toLowerCase().split('-')[0];
  try {
    const requested = normalize(new URLSearchParams(location.search).get('lang'));
    const saved = localStorage.getItem('memori-landing-language');
    lang = [requested,saved,...(navigator.languages||[navigator.language])].map(normalize).find(l=>Object.hasOwn(lex,l)) || 'en';
  } catch { lang = normalize(navigator.language); if (!Object.hasOwn(lex,lang)) lang='en'; }
  const words = key => lex[lang][key] ?? en[key];
  function applyLanguage() {
    document.documentElement.lang = lang;
    document.title = words('title');
    for (const node of textNodes) {
      const value = String(words(node.dataset.t) || '');
      if (node.dataset.t === 'headline') {
        const parts = value.split('\n');
        node.replaceChildren(...parts.flatMap((line,i)=>i?[document.createElement('br'),document.createTextNode(line)]:[document.createTextNode(line)]));
      } else node.textContent = value;
    }
    $('language').value = lang;
    $('language').setAttribute('aria-label',words('language'));
    $('menu-toggle').setAttribute('aria-label', words($('menu-toggle').getAttribute('aria-expanded')==='true'?'menuClose':'menuOpen'));
    $('watch-demo').href = '#showcase';
    document.querySelector('.scan-photo').setAttribute('alt',words('scanAlt'));
    document.querySelector('.capture-photo').setAttribute('alt',words('captureAlt'));
    document.querySelector('.relive-photo').setAttribute('alt',words('reliveAlt'));
    $('copy-fallback').setAttribute('aria-label',words('copyAlt'));
    $('booking-status').hidden = true;
    $('copy-fallback').hidden = true;
  }
  $('language').addEventListener('change', () => {
    lang = Object.hasOwn(lex,$('language').value)?$('language').value:'en';
    try { localStorage.setItem('memori-landing-language',lang); } catch {}
    applyLanguage();
  });
  function setMenu(open, focus = false) {
    $('mobile-menu').hidden = !open;
    $('menu-toggle').setAttribute('aria-expanded',String(open));
    $('menu-toggle').setAttribute('aria-label',words(open?'menuClose':'menuOpen'));
    if(focus) $('menu-toggle').focus();
  }
  $('menu-toggle').addEventListener('click',()=>setMenu($('mobile-menu').hidden));
  $('mobile-menu').addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('mobile-menu').hidden)setMenu(false,true);});
  document.addEventListener('pointerdown',e=>{if(!$('mobile-menu').hidden&&!e.target.closest('.header'))setMenu(false);});
  window.matchMedia('(min-width:961px)').addEventListener?.('change',e=>{if(e.matches)setMenu(false);});
  // Existing guest credentials are untouched. Offer the old root recovery UI
  // directly, including its IndexedDB fallback when localStorage was lost.
  try {
    if (localStorage.getItem('memori-last-event')||sessionStorage.getItem('memori-last-event'))
      $('return-guest').classList.add('has-event');
  } catch {}
  const form = $('booking-form');
  const val = name => String(form.elements.namedItem(name)?.value || '').trim();
  function inquiry() {
    const type = ['wedding','birthday','anniversary','other'].includes(val('type')) ? words(val('type')) : words('unspecified');
    return [words('inquiry'),'',words('name')+': '+val('name'),words('email')+': '+val('email'),words('eventType')+': '+type,words('dateLabel')+': '+(val('date')||words('unspecified')),words('venueLabel')+': '+(val('venue')||words('unspecified')),words('detailsLabel')+': '+(val('details')||'—')].join('\n');
  }
  function status(key) {
    $('booking-status').textContent = words(key);
    $('booking-status').hidden = false;
  }
  function manualCopy(message,key='copyManual') {
    $('copy-fallback').value=message; $('copy-fallback').hidden=false;
    status(key); $('copy-fallback').focus(); $('copy-fallback').select();
  }
  $('copy-booking').addEventListener('click', async () => {
    if (!form.reportValidity()) return;
    const message=inquiry();
    try { await navigator.clipboard.writeText(message); $('copy-fallback').hidden=true; status('copied'); }
    catch { manualCopy(message); }
  });
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(!form.reportValidity())return;
    const message=inquiry();
    const url='mailto:'+CONTACT+'?subject='+encodeURIComponent(words('inquiry'))+'&body='+encodeURIComponent(message.replace(/\n/g,'\r\n'));
    // Longer URLs are not reliable across all mail handlers; never silently
    // truncate personal details. Offer a selectable complete message instead.
    if(url.length>2200){manualCopy(message,'tooLong');return;}
    $('copy-fallback').hidden=true;status('opening');
    location.href=url;
  });
  applyLanguage();
})();
