// Technologia opisuje granicę integracji. Sama obecność pola w serwisie
// nie oznacza, że każda jego metoda wywołuje klienta.
const definitions=[
  ['Consul','server','#f29ec6',/Consul/i,'Konfiguracja usług i odczyt lub zapis kluczy w magazynie KV.'],
  ['Elasticsearch','search','#55daca',/Elastic[sS]earch|(?:^|[a-z])EsOperations/,'Zapytania do indeksów, odczyt i zapis dokumentów.'],
  ['Redis','database','#ff947e',/Redis[A-Z]|Redisson|^Jedis/,'Operacje na kluczach, współdzielone blokady i pamięć podręczna.'],
  ['Pamięć podręczna','timer','#c1abff',/Cache(?:Manager|able|Evict|Put|Config|Store|Resolver|$)|^Caching$|Caffeine/,'Odczyt, uzupełnianie lub unieważnianie pamięci podręcznej.'],
  ['Kafka','radio','#ffb76b',/Kafka(?:Template|Listener|Producer|Consumer|Operations)/,'Publikowanie i odbieranie komunikatów z tematów.'],
  ['RabbitMQ','radio','#ffb76b',/Rabbit(?:Template|Listener|Operations)|AmqpTemplate/,'Obsługa wiadomości w kolejkach AMQP.'],
  ['JMS','radio','#ffb76b',/Jms(?:Template|Listener|Operations)/,'Komunikacja z brokerem wiadomości.'],
  ['Spring HTTP','globe','#87baff',/^(?:RestClient|RestTemplate|RestOperations|WebClient|WebClient\.Builder)$/,'Przygotowanie i wysłanie żądania HTTP.'],
  ['OpenFeign','globe','#87baff',/FeignClient/,'Deklaratywne wywołania HTTP.'],
  ['Spring WS','plug','#87baff',/WebService(?:Template|Operations|GatewaySupport)/,'Wymiana wiadomości SOAP.'],
  ['JDBC','database','#8cbfff',/Jdbc(?:Template|Operations|Client)|^DataSource$/,'Zapytania SQL i aktualizacje danych.'],
  ['JPA','database','#8cbfff',/EntityManager|JpaRepository|^PersistenceContext$/,'Operacje na encjach i ich utrwalanie.'],
  ['JWT','key-round','#c4a4ff',/Jwt(?:Token|Encoder|Decoder|Request|Authentication|Service)/i,'Generowanie i odczyt tokenów oraz obsługa kontekstu tożsamości.'],
  ['Jackson','braces','#9ebce8',/^(ObjectMapper|JsonMapper|XmlMapper|YAMLMapper)$/,'Przekształcenia między obiektami i formatami wymiany danych.']
].map(([name,glyph,color,match,purpose])=>({name,glyph,color,match,purpose}))

// Niektóre integracje występują tylko w lokalnych ustawieniach.
const namespaces={
  Consul:/consul/,
  Elasticsearch:/^(?:app\.)?es(?:[.\[]|$)|elasticsearch|elastic-search/,
  Redis:/redis|redisson/,
  'Pamięć podręczna':/cache|caffeine/,
  Kafka:/kafka/,
  RabbitMQ:/rabbitmq|amqp/,
  JMS:/jms/,
  'Spring HTTP':/http\.(?:client|clients)|restclient|webclient/,
  OpenFeign:/feign/,
  'Spring WS':/webservices/,
  JDBC:/jdbc|datasource/,
  JPA:/jpa|hibernate/,
  JWT:/jwt/,
  Jackson:/jackson/
}

export function configTechnologies(key,value='',kind=''){
  const name=key.toLowerCase().replaceAll('_','.')
  return definitions.filter(d=>namespaces[d.name]?.test(name)||
    (d.name==='Consul'&&(kind==='Consul'||(name.startsWith('spring.config.import')&&/consul:/i.test(value)))))
}

export function technology(name){
  const type=name?.split('<')[0].split('.').at(-1)
  return type&&definitions.find(d=>d.match.test(type))
}

export function connections(project,tests){
  const groups=new Map()
  for(const t of project.types){
    if(!tests&&project.files[t.file].test)continue
    function add(name,line){
      const tech=technology(name)
      if(!tech)return
      if(!groups.has(tech))groups.set(tech,new Map())
      const items=groups.get(tech)
      if(!items.has(t))items.set(t,{t,line,name})
    }
    for(const f of t.fields)add(f.type,f.line)
    for(const a of t.annotations)add(a,t.line)
    for(const m of t.methods)for(const a of m.annotations)add(a,m.line)
    add(t.name,t.line)
  }
  return definitions.filter(d=>groups.has(d)).map(d=>({...d,items:[...groups.get(d).values()]}))
}

export function integration(row,t){
  if(row.kind==='external')return technology(row.title.split('.').slice(0,-1).join('.'))
  return technology(t.name)
}

export function operationLabel(tech,method){
  if(tech.name==='Consul'){
    if(/modifyIndex|revision|version/i.test(method))return 'Odczyt wersji konfiguracji'
    if(/delete|remove/i.test(method))return 'Usunięcie klucza konfiguracji'
    if(/write|save|upload|put|update|publish|replace/i.test(method))return 'Zapis konfiguracji'
    if(/get|read|fetch|find|load/i.test(method))return 'Odczyt konfiguracji'
  }
  if(tech.name==='Elasticsearch'){
    if(/bulk/i.test(method))return 'Zbiorcza operacja na dokumentach'
    if(/search|query|scroll/i.test(method))return 'Wyszukanie dokumentów'
    if(/ensure.*index|createIndex/i.test(method))return 'Przygotowanie indeksu'
    if(/exists/i.test(method))return 'Sprawdzenie istnienia danych'
    if(/count/i.test(method))return 'Zliczenie dokumentów'
    if(/delete|remove/i.test(method))return 'Usunięcie danych'
    if(/^(save|index|insert|upsert|write|update|store|persist)/i.test(method))return 'Zapis dokumentów'
    if(/^(find|load|read|get|fetch|mget|current)/i.test(method))return 'Odczyt danych z indeksu'
  }
  if(tech.name==='Redis'){
    if(/release|unlock/i.test(method))return 'Zwolnienie blokady'
    if(/acquire|tryLock|^lock/i.test(method))return 'Uzyskanie blokady'
    if(/^(get|read|find)/i.test(method))return 'Odczyt klucza'
    if(/^(set|put|save)/i.test(method))return 'Zapis klucza'
    if(/^(delete|remove)/i.test(method))return 'Usunięcie klucza'
  }
  return ''
}
