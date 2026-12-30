// Schemat opisuje oczekiwane role. Każde przypisanie ma osobną lokalizację w indeksie.
export const families=[
  {name:'Kreacyjne',icon:'boxes',kinds:['Factory Method','Abstract Factory','Builder','Prototype','Singleton']},
  {name:'Strukturalne',icon:'blocks',kinds:['Adapter','Bridge','Composite','Decorator','Facade','Flyweight','Proxy']},
  {name:'Behawioralne',icon:'waypoints',kinds:['Chain of Responsibility','Command','Iterator','Mediator','Memento',
    'Observer','State','Strategy','Template Method','Visitor']},
  {name:'Architektura i dane',icon:'layers',kinds:['Architektura warstwowa','Porty i adaptery','Warstwa aplikacyjna','Repository']}
]

export const shapes={
  'Chain of Responsibility':{
    glyph:'link-2',
    purpose:'Żądanie przechodzi przez kolejne ogniwa. Każde może je obsłużyć, zatrzymać lub przekazać dalej.',
    example:['Akceptacja wydatku','Każda osoba rozpatrująca wniosek zna wspólne zasady przekazywania go dalej.',
      'Kierownik zatwierdza wniosek w swoim limicie.','Wniosek powyżej limitu trafia do dyrektora.'],
    roles:[['Kontrakt','Określa operację obsługi żądania.','brackets'],['Ogniwo','Przechowuje odwołanie do następcy i może przekazać mu żądanie.','link-2'],
      ['Następca','Może przejąć dalszą obsługę. Kolejność zależy od konfiguracji.','component']],edges:['realizuje','przekazuje'],reverse:0
  },
  'Command':{
    glyph:'command',
    purpose:'Obiekt polecenia przechowuje operację i jej odbiorcę, dzięki czemu moment zlecenia można oddzielić od wykonania.',
    example:['Zapis dokumentu','Skrót klawiszowy uruchamia przypisane polecenie.',
      'Polecenie zapisu zna wybrany dokument.','Dokument zapisuje zawartość na dysku.'],
    roles:[['Zlecający','Uruchamia polecenie przez jego kontrakt.','play'],['Polecenie','Zamienia żądanie na operację odbiorcy.','command'],
      ['Odbiorca','Realizuje właściwe zadanie.','component']],edges:['uruchamia','wywołuje']
  },
  'Iterator':{
    glyph:'list',
    purpose:'Iterator pamięta pozycję w kolekcji. Klient pobiera elementy po kolei bez znajomości sposobu ich przechowywania.',
    example:['Kolejka utworów','Playlista tworzy iterator dla obecnego odtwarzania.',
      'Iterator sprawdza, czy pozostał kolejny utwór.','Pobranie utworu przesuwa pozycję do przodu.'],
    roles:[['Źródło','Tworzy iterator dla wybranej sekwencji.','list'],['Iterator','Pamięta pozycję i sprawdza dostępność elementu.','route'],
      ['Kolejny element','Pobranie elementu przesuwa pozycję iteratora.','arrow-right']],edges:['tworzy','pobiera']
  },
  'Mediator':{
    glyph:'network',
    purpose:'Uczestnicy zgłaszają zdarzenia do mediatora, który ustala, jakie działania mają podjąć pozostałe obiekty.',
    example:['Formularz zamówienia','Lista krajów zgłasza zmianę wyboru.',
      'Mediator ustala, które pola formularza trzeba zaktualizować.','Pole kodu pocztowego i lista przewoźników dostosowują się do kraju.'],
    roles:[['Nadawca','Powiadamia o zdarzeniu.','send'],['Mediator','Koordynuje reakcje uczestników.','network'],
      ['Uczestnicy','Wykonują operacje zlecone przez mediatora.','boxes',2]],edges:['powiadamia','koordynuje']
  },
  'Memento':{
    glyph:'history',
    purpose:'Obiekt zapisuje swój stan w migawce, którą można później przekazać z powrotem, aby przywrócić poprzednie wartości.',
    example:['Cofnięcie zmiany','Edytor zapisuje bieżącą wersję przed zmianą.',
      'Migawka przechowuje tekst i pozycję kursora.','Edytor przywraca zawartość i kursor z wybranej migawki.'],
    roles:[['Zapis stanu','Tworzy migawkę bieżącego obiektu.','copy'],['Migawka','Przechowuje poprzedni stan.','history'],
      ['Odtworzenie','Przywraca wartości z migawki.','refresh-cw']],edges:['tworzy','odczytuje'],reverse:1
  },
  'State':{
    glyph:'shuffle',
    purpose:'Kontekst przekazuje operacje do bieżącego stanu. Po zmianie stanu to samo żądanie może mieć inny skutek.',
    example:['Odtwarzacz','Odtwarzacz zmienia obiekt stanu po naciśnięciu przycisku.',
      'Kontrakt określa reakcję na przycisk odtwarzania.','Wstrzymany odtwarzacz wznawia utwór, a zatrzymany zaczyna go od początku.'],
    roles:[['Kontekst','Zmienia stan i przekazuje mu operacje.','component'],['Stan','Deklaruje zachowania zależne od stanu.','brackets'],
      ['Stany konkretne','Realizują różne reakcje na te same operacje.','shuffle',2]],edges:['zmienia','realizuje'],reverse:1
  },
  'Template Method':{
    glyph:'list-tree',
    purpose:'Metoda bazowa ustala kolejność kroków algorytmu, a podklasy uzupełniają wybrane operacje.',
    example:['Import danych','Import pobiera plik, odczytuje wiersze i sprawdza ich poprawność.',
      'Krok odczytu zależy od formatu pliku.','Importer CSV rozdziela pola, a importer XML przetwarza elementy.'],
    roles:[['Szablon','Definiuje przebieg algorytmu.','list-tree'],['Krok','Określa operację pozostawioną podklasie.','square-function'],
      ['Podklasa','Dostarcza implementację kroku.','component']],edges:['wywołuje','uzupełnia'],reverse:1
  },
  'Visitor':{
    glyph:'waypoints',
    purpose:'Element przekazuje siebie odwiedzającemu. Typ elementu wskazuje metodę, która wykona operację.',
    example:['Eksport treści','Akapit przekazuje siebie do eksportera.',
      'Kontrakt eksportera przewiduje osobne operacje dla akapitu i nagłówka.','Eksporter PDF dobiera właściwą czcionkę i układa akapit.'],
    roles:[['Element','Przyjmuje odwiedzającego w accept().','box'],['Odwiedzający','Deklaruje wizytę dla konkretnego typu elementu.','waypoints'],
      ['Implementacja','Wykonuje operację na odwiedzanym elemencie.','component']],edges:['wywołuje','realizuje'],reverse:1
  },

  'Bridge':{
    glyph:'cable',
    purpose:'Dwie hierarchie mogą rozwijać się niezależnie. Abstrakcja korzysta z wymiennego wykonawcy przez wspólny kontrakt.',
    example:['Piloty i urządzenia','Pilot z klawiaturą dodaje wybór kanału.','Bazowy pilot przekazuje urządzeniu polecenie włączenia.',
      'Telewizor i radio włączają się na różne sposoby.'],
    roles:[['Wariant abstrakcji','Rozszerza dostępne funkcje.','layers'],['Abstrakcja','Przechowuje referencję do wykonawcy.','cable'],
      ['Wykonawca','Dostarcza operacje dla różnych wariantów abstrakcji.','component']],edges:['rozszerza','wywołuje']
  },
  'Composite':{
    glyph:'folder-tree',
    purpose:'Klient wykonuje tę samą operację na pojedynczym obiekcie oraz na całym drzewie jego złożeń.',
    example:['Rozmiar katalogu','Katalog sumuje rozmiary swoich elementów.','Wspólna operacja zwraca liczbę bajtów.',
      'Plik odczytuje własny rozmiar.'],
    roles:[['Kontener','Zawiera dzieci o wspólnym typie.','folder-tree'],['Komponent','Określa operacje dla elementu i grupy.','brackets'],
      ['Liść','Wykonuje operację dla jednego elementu.','leaf']],edges:['zawiera','realizuje'],reverse:1
  },
  'Decorator':{
    glyph:'layers-3',
    purpose:'Obiekt opakowujący zachowuje kontrakt i dodaje zachowanie przed lub po wywołaniu opakowanego obiektu.',
    example:['Zapis raportu','Wspólna operacja przyjmuje treść raportu.','Dekorator kompresuje treść przed przekazaniem jej dalej.',
      'Zwykły zapis umieszcza dane w pliku.'],
    roles:[['Kontrakt','Określa wspólną operację.','brackets'],['Dekorator','Przekazuje operację i może ją rozszerzyć.','layers-3'],
      ['Obiekt bazowy','Dostarcza właściwe zachowanie.','component']],edges:['realizuje','opakowuje'],reverse:0
  },
  'Flyweight':{
    glyph:'square-stack',
    purpose:'Wiele obiektów korzysta ze wspólnej części stanu. Fabryka odszukuje ją w puli za pomocą klucza.',
    example:['Symbole na mapie','Pula przechowuje grafikę każdego rodzaju symbolu.','Fabryka pobiera grafikę po nazwie lub tworzy ją przy pierwszym użyciu.',
      'Punkty o różnych współrzędnych używają tej samej grafiki.'],
    roles:[['Pula','Przechowuje współdzielone obiekty.','database'],['Fabryka','Wyszukuje obiekt lub tworzy brakujący.','boxes'],
      ['Obiekt współdzielony','Przechowuje stan wspólny dla wielu użyć.','square-stack']],edges:['sprawdza','udostępnia'],reverse:0
  },
  'Proxy':{
    glyph:'key-round',
    purpose:'Pośrednik udostępnia ten sam kontrakt co obiekt docelowy i kontroluje dostęp do niego.',
    example:['Poufny dokument','Czytnik prosi o otwarcie dokumentu.','Pośrednik sprawdza uprawnienia użytkownika.',
      'Dokument udostępnia treść po uzyskaniu zgody.'],
    roles:[['Kontrakt','Wyznacza operacje dostępne dla klienta.','brackets'],['Pośrednik','Decyduje o przekazaniu żądania.','key-round'],
      ['Obiekt docelowy','Wykonuje właściwą operację.','component']],edges:['realizuje','wywołuje'],reverse:0
  },

  'Abstract Factory':{
    glyph:'boxes',
    purpose:'Jedna fabryka tworzy zestaw pasujących do siebie produktów. Zmiana fabryki wymienia cały zestaw.',
    example:['Motyw interfejsu','Fabryka ciemnego motywu nadaje kontrolkom wspólny wygląd.',
      'Kontrakt wymaga tworzenia przycisku i pola tekstowego.','Klient otrzymuje oba elementy w ciemnym wariancie.'],
    roles:[['Wariant fabryki','Wybiera konkretne klasy produktów.','component'],
      ['Fabryka abstrakcyjna','Deklaruje sposób tworzenia kilku rodzajów produktów.','boxes'],
      ['Produkty','Określają typy elementów należących do rodziny.','box',2]],edges:['implementuje','tworzy']
  },
  'Prototype':{
    glyph:'copy',
    purpose:'Nowy obiekt powstaje przez skopiowanie już skonfigurowanego egzemplarza.',
    example:['Kopia zamówienia','Pierwsze zamówienie zawiera listę produktów i dane odbiorcy.',
      'Operacja kopiowania przenosi te wartości do nowego obiektu.','Nowe zamówienie otrzymuje własny numer.'],
    roles:[['Prototyp','Dostarcza stan do skopiowania.','box'],['Kopiowanie','Tworzy drugi egzemplarz.','copy'],
      ['Kopia','Jest osobnym obiektem o stanie wyprowadzonym z prototypu.','files']],edges:['udostępnia','zwraca']
  },
  'Singleton':{
    glyph:'lock-keyhole',
    purpose:'Typ ogranicza tworzenie obiektów i udostępnia jedną wspólną instancję.',
    example:['Rejestr urządzeń','Kod spoza rejestru nie może wywołać konstruktora.',
      'Wspólny rejestr przechowuje listę urządzeń.','Kolejne wywołania zwracają ten sam rejestr.'],
    roles:[['Konstrukcja','Ogranicza tworzenie obiektów.','lock-keyhole'],['Instancja','Przechowuje wspólny egzemplarz.','box'],
      ['Punkt dostępu','Udostępnia istniejącą instancję.','key-round']],edges:['ogranicza','zwraca'],reverse:1
  },

  'Strategy':{
    example:['Wycena dostawy',
      'Koszyk prosi o wycenę dla paczki.',
      'Wspólny kontrakt wyznacza koszt dostawy.',
      'Kurier liczy koszt według wagi, a odbiór osobisty zwraca zero.'],
    purpose:'Klient wywołuje wspólny kontrakt. Różne klasy mogą dostarczyć wymienne algorytmy.',
    roles:[['Kontekst','Korzysta z operacji bez znajomości konkretnego algorytmu.','component'],
      ['Strategia','Deklaruje wspólne operacje.','brackets'],
      ['Implementacje','Co najmniej dwa warianty realizują ten sam kontrakt.','git-fork',2]],
    edges:['korzysta','implementuje'],reverse:1
  },
  'Porty i adaptery':{
    example:['Wysyłka potwierdzenia',
      'Po opłaceniu zamówienia aplikacja zleca wysyłkę potwierdzenia.',
      'Port określa odbiorcę i treść wiadomości.',
      'Adapter tłumaczy żądanie na wywołanie dostawcy poczty.'],
    purpose:'Logika aplikacji definiuje port, a adapter realizuje go na granicy z infrastrukturą.',
    roles:[['Serwis','Zleca operację przez port.','layers'],['Port','Definiuje interfejs potrzebny aplikacji.','brackets'],
      ['Adaptery','Łączą port z konkretną technologią.','plug']],edges:['korzysta','implementuje'],reverse:1
  },
  'Architektura warstwowa':{
    example:['Historia zamówień',
      'Kontroler odczytuje identyfikator klienta z żądania HTTP.',
      'Serwis ustala, do których zamówień klient ma dostęp.',
      'Repozytorium wyszukuje zamówienia w bazie.'],
    purpose:'Kontroler przyjmuje żądanie, serwis realizuje logikę, a repozytorium obsługuje dane.',
    roles:[['Kontroler','Przyjmuje żądanie i deleguje operację.','globe'],['Serwis','Realizuje logikę biznesową.','layers'],
      ['Repozytorium','Udostępnia operacje na danych.','database']],edges:['deleguje','korzysta']
  },
  'Warstwa aplikacyjna':{
    example:['Anulowanie zamówienia',
      'Klient wysyła żądanie anulowania zamówienia.',
      'Kontroler przekazuje identyfikator zamówienia do aplikacji.',
      'Serwis sprawdza status, zmienia go i zleca zwrot środków.'],
    purpose:'Punkt wejścia HTTP przekazuje żądanie do kontrolera, który wywołuje serwis.',
    roles:[['Endpoint','Wiąże trasę HTTP z metodą.','route'],['Kontroler','Przekazuje żądanie do warstwy aplikacji.','globe'],
      ['Serwis','Udostępnia operacje aplikacji.','layers']],edges:['obsługuje','wywołuje'],reverse:0
  },
  'Observer':{
    example:['Potwierdzenie płatności',
      'Serwis płatności ogłasza, że wpłata została przyjęta.',
      'Zdarzenie przenosi numer zamówienia i wpłaconą kwotę.',
      'Moduł faktur reaguje na wpłatę i wystawia dokument.'],
    purpose:'Nadawca powiadamia obserwatorów o zmianie. Każdy z nich może zareagować na nią niezależnie.',
    roles:[['Nadawca','Publikuje zdarzenie o pasującym typie.','send'],['Zdarzenie','Przenosi informację o zmianie.','radio'],
      ['Obserwator','Reaguje na zdarzenie lub powiadomienie.','bell']],edges:['publikuje','odbiera'],reverse:1
  },
  'Repository':{
    example:['Zapis zamówienia',
      'Serwis przekazuje gotowe zamówienie do zapisu.',
      'Repozytorium zapisuje obiekt i pozwala go odnaleźć po numerze.',
      'Zamówienie zawiera numer, pozycje i kwotę.'],
    purpose:'Kod wywołujący korzysta z kolekcji obiektów domenowych przez repozytorium.',
    roles:[['Klient','Zleca zapis lub odczyt.','component'],['Repozytorium','Udostępnia operacje na danych.','database'],
      ['Model danych','Reprezentuje przechowywane obiekty.','box']],edges:['korzysta','obsługuje']
  },
  'Builder':{
    example:['Przygotowanie przesyłki',
      'Sklep rozpoczyna budowę przesyłki.',
      'Kolejne wywołania ustawiają adres, wagę i opcjonalne ubezpieczenie.',
      'Po zakończeniu budowy powstaje kompletna przesyłka.'],
    purpose:'Kod wywołujący konfiguruje obiekt krok po kroku. Budowniczego może również wygenerować Lombok.',
    roles:[['Klient','Rozpoczyna budowanie obiektu.','component'],['Budowniczy','Gromadzi wartości pól.','blocks'],
      ['Produkt','Jest wynikiem budowania.','box']],edges:['konfiguruje','tworzy']
  },
  'Factory Method':{
    example:['Eksport raportu',
      'Eksporter definiuje przebieg pracy i korzysta z metody tworzącej dokument.',
      'Eksporter PDF dostarcza własną wersję metody tworzącej dokument.',
      'Gotowy dokument ma wspólny interfejs niezależnie od formatu.'],
    purpose:'Metoda wytwórcza dostarcza produkt przez wspólny kontrakt. Podklasy mogą wybierać typ tworzonego obiektu.',
    roles:[['Twórca','Zawiera metodę wytwórczą.','component'],['Metoda','Tworzy lub dostarcza obiekt.','square-function'],
      ['Produkt','Określa typ wyniku.','box']],edges:['deklaruje','zwraca']
  },
  'Adapter':{
    example:['Płatność kartą',
      'Sklep oczekuje operacji pobrania kwoty w złotych.',
      'Adapter przelicza kwotę na grosze i wywołuje bramkę płatniczą.',
      'Bramka przyjmuje wyłącznie kwoty w groszach.'],
    purpose:'Adapter udostępnia oczekiwany interfejs i przekłada operacje na API zależności.',
    roles:[['Kontrakt','Interfejs oczekiwany przez klienta.','brackets'],['Adapter','Tłumaczy wywołanie.','plug'],
      ['Zależność','Udostępnia adaptowaną operację.','component']],edges:['implementuje','wywołuje'],reverse:0
  },
  'Facade':{
    example:['Finalizacja zakupu',
      'Sklep wywołuje jedną operację złożenia zamówienia.',
      'Fasada koordynuje rezerwację towaru i przyjęcie zapłaty.',
      'Magazyn rezerwuje pozycje, a moduł płatności obciąża kartę.'],
    purpose:'Klient korzysta z jednego punktu wejścia do wielu elementów podsystemu.',
    roles:[['Klient','Korzysta z uproszczonego API.','component'],['Fasada','Ukrywa szczegóły współpracy obiektów.','layers'],
      ['Podsystem','Zawiera współpracujące komponenty.','boxes',2]],edges:['korzysta','deleguje']
  }
}
const unique=items=>[...new Set(items)]
const firstType=s=>(s||'').split(/[<\s[]/)[0].split('.').at(-1)
const usage=l=>['call','field','inject'].includes(l.kind)&&l.from!==l.to
const site=(t,line=t.line,mi=-1,why='Deklaracja typu',name=t.name,note='')=>({t,line,mi,why,name,note})
const member=(t,m,why)=>site(t,m.line,t.methods.indexOf(m),why)
const matchMethod=(t,f)=>t.methods.find(m=>m.line===f.line&&f.detail.startsWith(m.name+'('))
const inbound=(links,types)=>links.map(l=>({
  ...site(types[l.from],l.line,l.method,l.kind==='call'?'Wywołanie '+l.label+'()':
    l.kind==='implements'?'Implementacja kontraktu':l.kind==='field'?'Pole '+l.label:'Wstrzyknięcie w konstruktorze'),
  operation:l.kind==='call'?l.label:null
}))
const outbound=(links,types)=>links.map(l=>{
  const t=types[l.to],m=t.methods[l.target]
  return m?member(t,m,'Wywoływana metoda'):site(t)
})
function group(points){
  const found=new Map()
  for(const p of points){
    const key=p.t.id+'|'+p.name
    if(!found.has(key))found.set(key,{t:p.t,name:p.name,note:p.note,sites:[]})
    const dest=found.get(key)
    if(!dest.sites.some(q=>q.line===p.line&&q.mi===p.mi&&q.why===p.why))dest.sites.push(p)
  }
  for(const item of found.values())item.sites.sort((a,b)=>(a.mi<0)-(b.mi<0)||a.line-b.line)
  return [...found.values()]
}

// Siła przesłanek zależy od reguły detekcji. Liczba widocznych ról jest osobną informacją.
export function confidence(t,f){
  const high=reason=>({value:3,label:'wysoka',reason})
  const medium=reason=>({value:2,label:'średnia',reason})
  const low=reason=>({value:1,label:'niska',reason})
  const method=matchMethod(t,f)
  switch(f.kind){
    case 'Porty i adaptery':
      return low('Wstrzyknięcie interfejsu i położenie implementacji sugerują port. Granica domeny wymaga sprawdzenia.')
    case 'Facade':
      return medium('Nazwa klasy i delegowanie do kilku zależności wskazują na fasadę. Sprawdź, czy upraszcza ich użycie.')
    case 'Adapter':
      return f.roles?.[0]?.[0]?.label?low('Kod tłumaczy dane, ale deklaracja kontraktu leży poza indeksem.'):
        high('Implementacja kontraktu przekłada operację na wywołanie innego obiektu.')
    case 'Strategy':
      return /Strategy$/.test(t.name)||t.methods.some(m=>/^(supports|matches|supported)/.test(m.name))?
        high('Jest klient, kilka implementacji i wyraźna wskazówka wyboru algorytmu lub nazwa strategii.'):
        medium('Klient korzysta z wielu implementacji. Wybór może zależeć od konfiguracji wdrożenia.')
    case 'Observer':
      return t.kind==='interface'?medium('Widać wywołania przez kontrakt odbiorcy. Sposób rejestracji wymaga sprawdzenia.'):
        !f.roles?.length?high('Adnotacja Springa jawnie wskazuje odbiorcę zdarzeń. Nadawca może pochodzić spoza projektu.'):
        high('Kod rejestruje odbiorców i rozsyła im powiadomienia.')
    case 'Factory Method':
      return f.roles?.[2]?.some(point=>point.method>=0)?
        medium('Implementacje tworzą i zwracają produkty, ale brakuje źródła wspólnego typu wyniku.'):
        high('Implementacja operacji tworzącej zwraca produkt zgodny z kontraktem.')
    case 'Proxy':
      if(method?.annotations?.includes('Cacheable'))return medium('Konfiguracja modułu wskazuje na pośrednika Springa. Aktywny profil i sposób wywołania decydują o jego użyciu.')
      return t.name.endsWith('Proxy')?high('Nazwa, wspólny kontrakt i przekazanie operacji wskazują na pośrednika.'):
        medium('Warunek przy delegowaniu sugeruje kontrolę dostępu. Sprawdź, czy zmienia też zachowanie operacji.')
    case 'Decorator':
      return medium('Opakowanie deleguje tę samą operację. Dodatkowe zachowanie może też służyć kontroli dostępu.')
    case 'Template Method':
      return medium('Metoda korzysta z kroków zdefiniowanych w podtypach. Sprawdź, czy ustala przebieg całego algorytmu.')
    case 'Repository':
      return t.annotations?.includes('Repository')?high('Typ ma jawną adnotację @Repository.'):
        medium('Rozpoznanie opiera się na dziedziczeniu kontraktu repozytorium.')
    case 'Builder':
      return !f.roles?.length?high('Adnotacja Lomboka deklaruje wygenerowanie budowniczego.'):
        high('Budowniczy konfiguruje stan i dostarcza obiekt produktu.')
    case 'Warstwa aplikacyjna':case 'Architektura warstwowa':
      return high('Indeks wiąże operację HTTP z metodą serwisu i jego zależnościami.')
    default:
      return high('Rozpoznano charakterystyczną strukturę typów i operacji tego wzorca.')
  }
}

export function patternIndex(project,tests=false){
  const {types,files}=project
  const ok=t=>tests||!files[t.file].test
  const incoming=types.map(()=>[]),outgoing=types.map(()=>[])
  for(const l of project.links)if(ok(types[l.from])&&ok(types[l.to])){
    incoming[l.to].push(l)
    outgoing[l.from].push(l)
  }
  const enabled=types.filter(ok)
  const names=new Map(),published=new Map()
  for(const t of enabled){
    if(!names.has(t.name))names.set(t.name,[])
    names.get(t.name).push(t)
    for(const [mi,m] of t.methods.entries())for(const feat of m.features){
      const name=feat.kind==='event'&&feat.detail.match(/^publishEvent\((.+)\)$/)?.[1]
      if(!name)continue
      const key=firstType(name)
      if(!published.has(key))published.set(key,[])
      published.get(key).push(site(t,feat.line,mi,'Publikacja zdarzenia'))
    }
  }
  function resolve(t,name,mi){
    if(!name)return
    const links=outgoing[t.id].filter(l=>l.method===mi&&types[l.to].name===name)
    const refs=unique(links.map(l=>types[l.to]))
    if(refs.length===1)return refs[0]
    const all=names.get(name)||[]
    if(all.length===1)return all[0]
  }
  function bind(t,f){
    if(f.roles?.length)return f.roles.map(points=>points.filter(p=>ok(types[p.type])).map(p=>
      site(types[p.type],p.line,p.method,p.why,p.label&&p.label!==types[p.type].name?
        types[p.type].name+'.'+p.label:types[p.type].name)))
    const inc=incoming[t.id],out=outgoing[t.id],m=matchMethod(t,f)
    const callers=inc.filter(usage)
    const deps=out.filter(l=>usage(l)&&!['dto','record','entity','enum'].includes(types[l.to].role))
    const methods=t.methods.filter(m=>m.returns&&!m.boiler&&m.access!=='private')
    const entry=methods.map(m=>member(t,m,'Operacja kontraktu'))
    const own=entry.length?entry:[site(t)]
    switch(f.kind){
      case 'Strategy':case 'Porty i adaptery':{
        const ports=f.kind!=='Strategy'
        const clients=callers.filter(l=>!ports||types[l.from].role==='service')
        const variants=inc.filter(l=>l.kind==='implements'&&(!ports||/^Adapter|Adapter$/.test(types[l.from].name)||
          /(?:^|\.)(adapters?|infra|infrastructure)(?:\.|$)/.test(types[l.from].pkg)))
        const implementations=variants.flatMap(l=>{
          const impl=types[l.from]
          const overrides=impl.methods.filter(m=>!m.boiler&&methods.some(ref=>m.name===ref.name))
          return [...overrides.map(m=>member(impl,m,'Metoda implementacji')),...inbound([l],types)]
        })
        return [inbound(clients,types),own,implementations]
      }
      case 'Architektura warstwowa':{
        const controllers=callers.filter(l=>types[l.from].role==='controller')
        const repos=deps.filter(l=>types[l.to].role==='repository')
        const ops=unique([...controllers.map(l=>l.target),...repos.map(l=>l.method)]).filter(i=>i>=0)
        return [inbound(controllers,types),ops.length?ops.map(i=>member(t,t.methods[i],'Operacja serwisu')):own,outbound(repos,types)]
      }
      case 'Warstwa aplikacyjna':{
        const calls=out.filter(l=>l.kind==='call'&&types[l.to].role==='service')
        const routes=[]
        for(const [mi,m] of t.methods.entries())for(const a of m.features)
          if(a.kind==='http'&&calls.some(l=>l.method===mi))routes.push(site(t,a.line,mi,'Mapowanie HTTP',a.detail))
        return [routes,inbound(calls,types),outbound(calls,types)]
      }
      case 'Repository':{
        const signatures=out.filter(l=>l.kind==='signature'&&l.method>=0)
        const entities=signatures.filter(l=>types[l.to].role==='entity')
        const refs=entities.length?entities:signatures.filter(l=>/^(find|save|persist|load|znajdz|zapisz)/.test(t.methods[l.method].name)
          &&t.methods[l.method].returns.split(/\W+/).includes(types[l.to].name))
        const clients=[...callers]
        for(const parent of out.filter(l=>l.kind==='implements'&&types[l.to].name.endsWith('Repository')))
          clients.push(...incoming[parent.to].filter(usage))
        return [inbound(clients,types),own,refs.map(l=>site(types[l.to]))]
      }
      case 'Builder':{
        const ann=t.annotations.find(a=>a.endsWith('Builder'))
        return [inbound(callers.filter(l=>l.kind==='call'&&['builder','toBuilder'].includes(l.label)),types),
          [site(t,t.line,-1,'Adnotacja generatora','@'+ann,'Kod generowany przez Lombok')],[site(t)]]
      }
      case 'Adapter':
        return [outbound(out.filter(l=>l.kind==='implements'),types),own,outbound(deps,types)]
      case 'Facade':
        return [inbound(callers,types),own,outbound(deps,types)]
      case 'Factory Method':{
        if(!m)return [[site(t)],[],[]]
        const mi=t.methods.indexOf(m)
        const product=resolve(t,firstType(m.returns),mi)
        return [[site(t)],[site(t,m.line,mi,'Deklaracja metody',m.name+'()')],
          product?[site(product)]:m.returns?[site(t,m.line,mi,'Zadeklarowany wynik',m.returns,'Typ z sygnatury')]:[]]
      }
      case 'Observer':{
        if(!m)return [[],[],[site(t)]]
        const mi=t.methods.indexOf(m),ann=m.features.find(a=>a.kind==='event')?.detail
        const name=firstType(m.params||ann?.match(/([\w.]+)\.class/)?.[1])
        const event=resolve(t,name,mi)
        const senders=(published.get(name)||[]).filter(p=>event&&resolve(p.t,name,p.mi)===event)
        return [senders,event?[site(event)]:name?[site(t,m.line,mi,'Typ nasłuchiwanego zdarzenia',name,'Typ z deklaracji')]:[],
          [member(t,m,'Obsługa zdarzenia')]]
      }
    }
  }

  const entries=[]
  let id=0
  for(const t of types){
    const used=new Set()
    for(const f of t.patterns){
      const key=id++
      const schema=shapes[f.kind]
      if(!schema||!ok(t)||f.kind==='Porty i adaptery'&&used.has(f.kind))continue
      used.add(f.kind)
      const points=bind(t,f)
      const slots=schema.roles.map(([title,description,glyph,min=1],i)=>{
        const items=group(points[i])
        return {title,description,glyph,min,items,filled:items.length>=min}
      })
      const m=matchMethod(t,f)
      const name=t.name+(m?'.'+m.name+'()':'')
      const filled=slots.filter(s=>s.filled).length
      const priority=f.kind==='Strategy'&&t.name.endsWith('Strategy')?1:0
      entries.push({id:key,t,f,name,kind:f.kind,slots,filled,priority,confidence:confidence(t,f),...schema})
    }
  }
  const order=Object.keys(shapes)
  return entries.sort((a,b)=>b.confidence.value-a.confidence.value||b.filled-a.filled||order.indexOf(a.kind)-order.indexOf(b.kind)||
    b.priority-a.priority||a.name.localeCompare(b.name))
}
