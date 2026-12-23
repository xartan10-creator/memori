(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const CONTACT = 'xhaferidesign@gmail.com';
  const DEMO = './?demo=1&album=1&cinema=1&photos=10&finale=auto';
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
    headline:'Një natë.\nNjë mijë\nkëndvështrime.',subhead:'Përjetoje sërish ditën tënde të veçantë përmes syve, fjalëve dhe zërave të njerëzve që do.',discover:'Zbulo përvojën',
    memoryTitle:'Kujtimet nga sytë e tyre.',memoryText:'Fotot, letrat dhe zërat bashkohen në një film kinematografik. Shih si mund të përjetohet festa jote.',watch:'Shiko një album demonstrues',sample:'Kujtime ilustruese · hapet në një skedë të re',filmCaption:'Një prezantim kinematografik për telefon dhe ekran të madh.',tryGuest:'Provo përvojën e të ftuarit',
    howTitle:'Si funksionon.',howSub:'Pa shkarkuar asnjë aplikacion. Mjafton të krijoni kujtime.',scan:'Skano.',scanText:'Të ftuarit skanojnë kodin QR të eventit dhe shkruajnë emrin. Nuk kanë nevojë të shkarkojnë aplikacion.',capture:'Ruaj çastet.',captureText:'Bëj foto, shkruaj një letër ose regjistro një mesazh me zë. Çdo i ftuar kontribuon kur të dëshirojë.',relive:'Përjetoji sërish.',reliveText:'Kur të vijë momenti, shijojeni albumin kinematografik së bashku. Të ftuarit mund ta shikojnë dhe ta shkarkojnë filmin e përfunduar.',
    celebrate:'Për ditët që nuk do t’i harrosh kurrë.',celebrateText:'Dasma, ditëlindje, përvjetorë dhe festa. Kudo ku njerëzit mblidhen bashkë, ka një histori që ia vlen të ruhet.',
    bookTitle:'Bëje natën tënde të paharrueshme.',bookText:'Na trego pak për festën tënde. Do të flasim për datën, organizimin e eventit dhe mundësitë që të përshtaten.',
    name:'Emri yt',email:'Adresa e emailit',eventType:'Lloji i eventit',choose:'Zgjidh llojin e eventit',wedding:'Dasmë',birthday:'Ditëlindje',anniversary:'Përvjetor',other:'Festë tjetër',eventDate:'Data e eventit (opsionale)',venue:'Vendi (opsionale)',details:'Na trego më shumë (opsionale)',send:'Hap emailin për rezervim',copy:'Kopjo kërkesën',formHint:'Aplikacioni yt i emailit do të hapet me kërkesën e plotësuar. Kontrolloje dhe dërgoje. Ky formular nuk dërgon asgjë automatikisht.',
    faqTitle:'Disa gjëra që duhet të dish.',q1:'A duhet të ftuarit të shkarkojnë një aplikacion?',a1:'Jo. Memori funksionon në shfletuesin e telefonit. Të ftuarit skanojnë kodin QR ose hapin lidhjen e ftesës.',
    q2:'A u duhet internet të ftuarve?',a2:'Po. Duhet të jenë të lidhur me internetin për t’u bashkuar me eventin dhe për të ndarë kujtimet. Nëse lidhja ndërpritet, mbaje Memori të hapur dhe riprovo dërgesat në pritje kur të kesh internet.',
    q3:'A mund të kthehen të ftuarit te kujtimet e tyre?',a3:'Po, në të njëjtën pajisje dhe në të njëjtin shfletues normal. Shfletimi privat ose fshirja e të dhënave të shfletuesit mund ta pengojë rikthimin në llogarinë e të ftuarit.',
    q4:'Kush mund t’i shohë kujtimet?',a4:'Organizatorët dhe administratorët e Memori mund t’i shqyrtojnë kontributet. Pas publikimit, albumi mund të hapet nga lidhja private e eventit për shtatë ditë, përveçse kur eventi mbyllet ose fshihet më herët. Ndaje ftesën vetëm me personat e ftuar.',
    q5:'Po nëse të ftuarit bëjnë vetëm foto?',a5:'Nuk ka problem. Letrat dhe regjistrimet me zë janë opsionale. Albumi kinematografik përshtatet me kujtimet e mbledhura.',
    q6:'A mund ta shfaqim filmin gjatë festës?',a6:'Po. Mund të përgatitësh një prezantim horizontal për projektor ose ekran dhe një version vertikal për telefona. Filmi mund të shkarkohet pasi të jetë gati.',
    illustrative:'Fotot e faqes dhe kujtimet e demonstrimit janë ilustruese.',menuOpen:'Hap menunë',menuClose:'Mbyll menunë',title:'Memori — Një natë. Një mijë këndvështrime.',
    dateLabel:'Data e eventit',venueLabel:'Vendi',detailsLabel:'Hollësitë',inquiry:'Kërkesë për rezervim në Memori',unspecified:'Nuk është përcaktuar',
    opening:'Emaili yt duhet të hapet. Kontrollo mesazhin dhe dërgoje. Nëse nuk hapet, përdor Kopjo kërkesën.',copied:'Kërkesa u kopjua. Dërgoje me email te xhaferidesign@gmail.com.',copyManual:'Kopjo mesazhin e zgjedhur dhe dërgoje te xhaferidesign@gmail.com.',tooLong:'Mesazhi është tepër i gjatë për t’u hapur me siguri në aplikacionin e emailit. Kopjoje dhe dërgoje te xhaferidesign@gmail.com.',
    scanAlt:'Kartë ftese në tavolinën e dasmës',captureAlt:'I ftuar që fotografon me telefon',reliveAlt:'Të ftuarit shikojnë filmin në projektor',copyAlt:'Kërkesa jote'
  };
  const mk = {
    skip:'Прескокни до содржината',experience:'Доживувањето',how:'Како функционира',faq:'Чести прашања',language:'Јазик',organizer:'Најава за организатори',book:'Резервирај настан',return:'Врати се на твојот настан',admin:'Администрација',
    headline:'Една вечер.\nИлјада\nперспективи.',subhead:'Доживеј го повторно твојот посебен ден низ очите, зборовите и гласовите на луѓето што ги сакаш.',discover:'Откриј го доживувањето',
    memoryTitle:'Спомени низ нивните очи.',memoryText:'Фотографиите, писмата и гласовите се спојуваат во еден филм. Погледни како може да изгледа твојата прослава.',watch:'Погледни пример на албум',sample:'Илустративни спомени · се отвора ново јазиче',filmCaption:'Филмска проекција за телефони и голем екран.',tryGuest:'Пробај го гостинското доживување',
    howTitle:'Како функционира.',howSub:'Без инсталирање апликација. Само создавајте спомени.',scan:'Скенирај.',scanText:'Гостите го скенираат QR-кодот за настанот и го внесуваат своето име. Не мора да преземаат апликација.',capture:'Зачувај.',captureText:'Фотографирај, напиши писмо или сними гласовна порака. Секој гостин може да придонесе кога сака.',relive:'Доживеј повторно.',reliveText:'Кога ќе дојде моментот, погледнете го филмскиот албум заедно. Гостите можат да го гледаат и преземат готовиот филм.',
    celebrate:'За деновите што никогаш нема да ги заборавиш.',celebrateText:'Свадби, родендени, годишнини и прослави. Секаде каде што луѓето се заедно, има приказна вредна за зачувување.',
    bookTitle:'Направи ја твојата вечер незаборавна.',bookText:'Раскажи ни малку за твојата прослава. Ќе разговараме за достапноста, организацијата и можностите што ти одговараат.',
    name:'Твоето име',email:'Е-пошта',eventType:'Вид на настан',choose:'Избери настан',wedding:'Свадба',birthday:'Роденден',anniversary:'Годишнина',other:'Друга прослава',eventDate:'Датум на настанот (незадолжително)',venue:'Локација (незадолжително)',details:'Раскажи ни повеќе (незадолжително)',send:'Отвори е-пошта за резервација',copy:'Копирај го барањето',formHint:'Ќе се отвори твојата апликација за е-пошта со пополнето барање. Провери го и испрати го. Формуларот не испраќа ништо автоматски.',
    faqTitle:'Неколку работи што треба да ги знаеш.',q1:'Дали гостите треба да преземат апликација?',a1:'Не. Memori работи во обичен мобилен прелистувач. Гостите го скенираат QR-кодот или ја отвораат врската од поканата.',
    q2:'Дали на гостите им треба интернет?',a2:'Да. Потребна е интернет-врска за да се приклучат на настанот и да споделуваат спомени. Ако врската се прекине, остави го Memori отворен и обиди се повторно со испраќањата кога ќе имаш интернет.',
    q3:'Дали гостите можат да се вратат на своите спомени?',a3:'Да, со истиот уред и истиот обичен прелистувач. Приватното прелистување или бришењето на податоците од прелистувачот може да го спречи враќањето на гостинската сесија.',
    q4:'Кој може да ги види спомените?',a4:'Организаторите на настанот и администраторите на Memori можат да ги прегледуваат придонесите. Објавениот албум е достапен преку приватната покана седум дена, освен ако настанот не се затвори или избрише порано. Споделувај ја поканата само со поканетите гости.',
    q5:'Што ако гостите снимаат само фотографии?',a5:'Нема проблем. Писмата и гласовните снимки се незадолжителни. Филмскиот албум се приспособува на собраните спомени.',
    q6:'Може ли да го прикажеме филмот на прославата?',a6:'Да. Може да подготвиш широкоекранска проекција и вертикална верзија за телефони. Готовиот филм може да се преземе.',
    illustrative:'Фотографиите на веб-страницата и примерите на спомени се илустративни.',menuOpen:'Отвори мени',menuClose:'Затвори мени',title:'Memori — Една вечер. Илјада перспективи.',
    dateLabel:'Датум на настанот',venueLabel:'Локација',detailsLabel:'Детали',inquiry:'Барање за настан со Memori',unspecified:'Не е наведено',
    opening:'Треба да се отвори апликацијата за е-пошта. Провери ја пораката и испрати ја. Ако не се отвори, копирај го барањето.',copied:'Барањето е копирано. Испрати го на xhaferidesign@gmail.com.',copyManual:'Копирај ја избраната порака и испрати ја на xhaferidesign@gmail.com.',tooLong:'Пораката е предолга за сигурно отворање во апликацијата за е-пошта. Копирај ја и испрати ја на xhaferidesign@gmail.com.',
    scanAlt:'Покана на свадбена маса',captureAlt:'Гостин фотографира со телефон',reliveAlt:'Гости гледаат филм на проектор',copyAlt:'Твоето барање'
  };
  const tr = {
    skip:'İçeriğe geç',experience:'Deneyim',how:'Nasıl çalışır',faq:'Sık sorulan sorular',language:'Dil',organizer:'Organizatör girişi',book:'Etkinliğini planla',return:'Etkinliğine dön',admin:'Yönetim',
    headline:'Bir gece.\nBin farklı\nbakış açısı.',subhead:'Özel gününü sevdiklerinin gözünden, sözlerinden ve seslerinden yeniden yaşa.',discover:'Deneyimi keşfet',
    memoryTitle:'Onların gözünden anılar.',memoryText:'Fotoğraflar, mektuplar ve sesler sinematik bir filmde buluşur. Kutlamanın nasıl bir anıya dönüşebileceğini gör.',watch:'Örnek albümü izle',sample:'Temsili anılar · yeni sekmede açılır',filmCaption:'Telefonlar ve büyük ekranlar için sinematik bir gösterim.',tryGuest:'Misafir deneyimini dene',
    howTitle:'Nasıl çalışır?',howSub:'Uygulama yüklemeye gerek yok. Sadece anılar biriktir.',scan:'Tarat.',scanText:'Misafirler etkinliğinin QR kodunu taratır ve adlarını girer. Uygulama indirmeleri gerekmez.',capture:'Anı biriktir.',captureText:'Fotoğraf çek, mektup yaz veya sesli bir mesaj bırak. Her misafir istediği zaman katkıda bulunabilir.',relive:'Yeniden yaşa.',reliveText:'Zamanı geldiğinde sinematik albümü birlikte izleyin. Misafirler tamamlanan filmi izleyebilir ve indirebilir.',
    celebrate:'Asla unutmayacağın günler için.',celebrateText:'Düğünler, doğum günleri, yıldönümleri ve kutlamalar. İnsanların bir araya geldiği her yerde saklanmaya değer bir hikâye vardır.',
    bookTitle:'Geceni unutulmaz kıl.',bookText:'Kutlamandan biraz bahset. Uygun tarihleri, etkinlik hazırlığını ve sana uygun seçenekleri birlikte konuşalım.',
    name:'Adın',email:'E-posta adresin',eventType:'Etkinlik türü',choose:'Etkinlik seç',wedding:'Düğün',birthday:'Doğum günü',anniversary:'Yıldönümü',other:'Diğer kutlama',eventDate:'Etkinlik tarihi (isteğe bağlı)',venue:'Konum (isteğe bağlı)',details:'Etkinliğinden bahset (isteğe bağlı)',send:'Rezervasyon e-postasını aç',copy:'Talebi kopyala',formHint:'E-posta uygulaman talebin doldurulmuş şekilde açılır. Mesajı kontrol edip gönder. Bu form otomatik olarak hiçbir şey göndermez.',
    faqTitle:'Bilmen gereken birkaç şey.',q1:'Misafirlerin uygulama indirmesi gerekiyor mu?',a1:'Hayır. Memori normal bir mobil tarayıcıda çalışır. Misafirler QR kodunu taratır veya davet bağlantısını açar.',
    q2:'Misafirlerin internet bağlantısına ihtiyacı var mı?',a2:'Evet. Etkinliğe katılmak ve anıları paylaşmak için internet bağlantısı gerekir. Bağlantı kesilirse Memori’yi açık tut ve yeniden bağlandığında bekleyen yüklemeleri tekrar dene.',
    q3:'Misafirler anılarına geri dönebilir mi?',a3:'Evet, aynı cihazda ve aynı normal tarayıcıda. Gizli gezinme veya tarayıcı verilerini temizleme, misafir oturumunun geri yüklenmesini engelleyebilir.',
    q4:'Anıları kimler görebilir?',a4:'Etkinlik organizatörleri ve Memori yöneticileri katkıları inceleyebilir. Yayınlanan albüm, etkinlik daha önce kapatılmadığı veya silinmediği sürece özel davet bağlantısı üzerinden yedi gün erişilebilir. Daveti yalnızca davet edilen misafirlerle paylaş.',
    q5:'Misafirler yalnızca fotoğraf çekerse ne olur?',a5:'Sorun değil. Mektuplar ve ses kayıtları isteğe bağlıdır. Sinematik albüm, toplanan anılara göre uyarlanır.',
    q6:'Filmi etkinlikte gösterebilir miyiz?',a6:'Evet. Projektör veya ekran için yatay, telefonlar için dikey bir gösterim hazırlayabilirsin. Hazır olduğunda film indirilebilir.',
    illustrative:'Site görselleri ve örnek anılar temsilidir.',menuOpen:'Menüyü aç',menuClose:'Menüyü kapat',title:'Memori — Bir gece. Bin farklı bakış açısı.',
    dateLabel:'Etkinlik tarihi',venueLabel:'Konum',detailsLabel:'Ayrıntılar',inquiry:'Memori etkinlik talebi',unspecified:'Belirtilmedi',
    opening:'E-posta uygulaman açılmalı. Mesajı kontrol edip gönder. Açılmazsa talebi kopyala.',copied:'Talep kopyalandı. xhaferidesign@gmail.com adresine e-posta ile gönder.',copyManual:'Seçili mesajı kopyalayıp xhaferidesign@gmail.com adresine gönder.',tooLong:'Mesaj e-posta uygulamasında güvenilir biçimde açılamayacak kadar uzun. Kopyalayıp xhaferidesign@gmail.com adresine gönder.',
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
    $('watch-demo').href = DEMO + '&lang=' + lang;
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
