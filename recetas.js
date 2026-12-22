'use strict';
// Recetario y creador de menús del entrenador. La primera mitad (datos y cálculo) no toca el DOM.
const Recetas = (() => {
  // clave: [nombre, proteína, carbohidratos, grasa por 100 g, etiquetas, gramos por unidad]. Pesos en crudo salvo que se indique.
  const FOODS = {
    pollo:['pechuga de pollo',22.5,0,2.6,'carne'], pavo:['pechuga de pavo',23.5,0,1.5,'carne'],
    ternera:['ternera magra',21,0,5,'carne'], picada:['carne picada magra de ternera',20,0,8,'carne'],
    lomo:['lomo de cerdo',21,0,6,'carne'], jamon:['jamón serrano',31,.5,12,'carne'],
    fiambre:['fiambre de pavo',18,2,2,'carne lacteo soja'],
    salmon:['salmón',20,0,13,'pescado'], merluza:['merluza',17,0,2,'pescado'], bacalao:['bacalao fresco',18,0,.7,'pescado'],
    atun:['atún al natural escurrido',24,0,1,'pescado'], atunf:['atún fresco',23,0,5,'pescado'],
    sardinas:['sardinas en lata escurridas',24,0,12,'pescado'], dorada:['dorada en filetes',19,0,6,'pescado'],
    gambas:['gambas peladas',20,.5,1,'marisco'], calamar:['calamar',16,3,1.4,'marisco'], mejillon:['mejillones sin concha',12,3.5,2,'marisco'],
    huevo:['huevo',12.6,.7,9.5,'huevo',55], claras:['claras de huevo',11,.7,.2,'huevo'],
    leche:['leche semidesnatada',3.4,4.8,1.6,'lacteo'], griego:['yogur griego 0 %',10,4,.4,'lacteo'],
    batido:['queso fresco batido 0 %',8,4,.2,'lacteo'], reques:['requesón',12,3.5,4.5,'lacteo'],
    burgos:['queso fresco de Burgos',12,3.5,11,'lacteo'], mozza:['queso mozzarella',18,2,18,'lacteo'],
    parme:['queso parmesano',35,1,28,'lacteo'], feta:['queso feta',14,1.5,23,'lacteo'],
    whey:['proteína de suero en polvo',78,8,6,'lacteo'], guisprot:['proteína de guisante en polvo',78,4,6,''],
    bsoja:['bebida de soja sin azúcar',3.3,1.5,1.8,'soja'], tofu:['tofu firme',14,2,8,'soja'], tempeh:['tempeh',19,8,11,'soja'],
    texturi:['soja texturizada',50,18,1.5,'soja'], seitan:['seitán',24,5,2,'gluten soja'], edamame:['edamame sin vaina',12,6,5,'soja'],
    arroz:['arroz',7,79,.7,''], arrozi:['arroz integral',7.5,75,2.7,''], pasta:['pasta',12.5,72,1.5,'gluten'],
    pastai:['pasta integral',13,64,2.5,'gluten'], avena:['copos de avena',13.5,59,7,'gluten'], quinoa:['quinoa',14,58,6,''],
    cuscus:['cuscús',12.5,73,1,'gluten'], pani:['pan integral',10,41,3.5,'gluten'], pan:['pan',9,50,1.5,'gluten'],
    tarroz:['tortitas de arroz',8,80,3,''], wrap:['tortilla de trigo',8.5,50,7,'gluten'], tmaiz:['tortillas de maíz',6,43,3,''],
    patata:['patata',2,17,.1,''], boniato:['boniato',1.6,18,.1,''],
    garban:['garbanzos cocidos',7.5,20,2.5,''], lentejas:['lentejas cocidas',8.5,17,.5,''], alubias:['alubias cocidas',8,16,.6,''],
    guisan:['guisantes',5.4,10,.5,''], hummus:['hummus (con sésamo)',7.5,11,17,''],
    brocoli:['brócoli',2.8,4,.4,''], espinaca:['espinacas',2.9,1.4,.4,''], tomate:['tomate',.9,3,.2,''],
    triturado:['tomate triturado',1.3,5,.3,''], pimiento:['pimiento',1,4.5,.3,''], cebolla:['cebolla',1.1,8,.1,''],
    calab:['calabacín',1.2,2.2,.3,''], champi:['champiñones',3,2.3,.3,''], zanah:['zanahoria',.9,7,.2,''],
    lechuga:['lechuga',1.3,1.8,.2,''], pepino:['pepino',.7,2,.1,''], judias:['judías verdes',1.9,4,.2,''],
    esparr:['espárragos',2.2,2,.1,''], berenj:['berenjena',1,3,.2,''], maiz:['maíz dulce',3,16,1.3,''],
    platano:['plátano',1.1,20,.3,''], manzana:['manzana',.3,12,.2,''], fresas:['fresas',.7,6,.3,''], arand:['arándanos',.7,12,.3,''],
    naranja:['naranja',.9,9,.1,''], kiwi:['kiwi',1.1,12,.5,''], pina:['piña',.5,12,.1,''], aguacate:['aguacate',2,2,15,''],
    datil:['dátiles',2,68,.3,''], aceite:['aceite de oliva',0,0,100,''], aceituna:['aceitunas',1,1,15,''],
    nueces:['nueces',15,7,65,'frutos'], almendra:['almendras',21,9,50,'frutos'], anacardo:['anacardos',18,27,44,'frutos'],
    cacah:['crema de cacahuete',25,14,50,'frutos'], chia:['semillas de chía',17,5,31,''], miel:['miel',.3,82,0,'miel'],
    choco:['chocolate negro 85 %',10,22,46,'lacteo soja frutos'], coco:['leche de coco',2,3,17,''], salsoja:['salsa de soja',8,7,0,'gluten soja']
  };
  // id | nombre | tomas (d desayuno, m media mañana/merienda, c comida, n cena, x complemento) | ingredientes | preparación
  const RAW = `
gachas-platano|Gachas de avena con plátano|d|avena:60,leche:250,platano:100,nueces:10|Cuece la avena con la leche 5 minutos sin dejar de remover. Sirve con el plátano y las nueces.
gachas-proteicas|Gachas proteicas con frutos rojos|d|avena:60,leche:200,whey:25,arand:80|Cuece la avena con la leche. Fuera del fuego mezcla la proteína y añade los arándanos.
gachas-veganas|Gachas de avena y soja con fresas|d|avena:60,bsoja:250,fresas:120,chia:10|Cuece la avena con la bebida de soja 5 minutos. Añade las fresas y la chía.
tostada-huevo-aguacate|Tostadas con huevo y aguacate|d|pani:80,huevo:110,aguacate:50|Tuesta el pan, aplasta encima el aguacate y termina con los huevos a la plancha o cocidos.
tostada-jamon|Tostadas con tomate y jamón|d|pan:90,tomate:80,jamon:40,aceite:8|Tuesta el pan, ralla el tomate, aliña con el aceite y coloca el jamón.
tostada-pavo|Tostadas de pavo y queso fresco|d|pani:90,fiambre:60,burgos:60,tomate:60|Tuesta el pan y reparte el queso, el pavo y el tomate en rodajas.
tostada-hummus|Tostadas de hummus y tomate|d|pani:90,hummus:60,tomate:80|Tuesta el pan, unta el hummus y cubre con el tomate en rodajas.
tostada-tofu|Tostadas con tofu revuelto|d|pani:80,tofu:130,tomate:80,aceite:5|Desmenuza el tofu, saltéalo con el aceite y el tomate 5 minutos y sirve sobre el pan.
tortitas-avena|Tortitas de avena y plátano|d|avena:55,claras:150,huevo:55,platano:80|Tritura todo y haz tortitas en una sartén antiadherente, 2 minutos por lado.
tortilla-patata-desayuno|Revuelto de huevo con patata|d,n|huevo:110,patata:200,pimiento:60,aceite:7|Cuece la patata en dados. Saltea con el pimiento y el aceite y cuaja los huevos encima.
bol-yogur-avena|Bol de yogur, avena y fruta|d,m|griego:200,avena:40,fresas:100,miel:10|Mezcla el yogur con la avena, añade las fresas y termina con la miel.
tortitas-arroz-aguacate|Tortitas de arroz con aguacate y tomate|d,m|tarroz:40,aguacate:70,tomate:80|Aplasta el aguacate, repártelo sobre las tortitas y cubre con el tomate.
batido-guisante|Batido vegetal de plátano y dátiles|d,m|guisprot:30,platano:120,datil:25,chia:10|Tritura todo con 250 ml de agua fría hasta que quede cremoso.
quinoa-fruta|Quinoa dulce con coco y fruta|d|quinoa:60,coco:60,platano:80,fresas:80|Cuece la quinoa 15 minutos, escurre y mezcla con la leche de coco y la fruta.
arepa-maiz|Tortillas de maíz con alubias y aguacate|d,n|tmaiz:75,alubias:120,aguacate:50,tomate:60|Calienta las tortillas, aplasta las alubias y rellena con el aguacate y el tomate.
yogur-nueces|Yogur griego con nueces y manzana|m|griego:200,nueces:12,manzana:120|Corta la manzana en dados y mezcla con el yogur y las nueces.
batido-suero|Batido de proteína y plátano|m|whey:30,leche:250,platano:100|Tritura todo hasta que quede homogéneo.
queso-batido-fruta|Queso batido con arándanos y almendras|m|batido:250,arand:80,almendra:12|Mezcla el queso batido con los arándanos y añade las almendras.
requeson-kiwi|Requesón con kiwi y miel|m|reques:150,kiwi:120,miel:8|Sirve el requesón con el kiwi en rodajas y la miel.
bocadillo-atun|Bocadillo pequeño de atún y tomate|m|pani:70,atun:60,tomate:60,aceite:4|Abre el pan, reparte el atún y el tomate y aliña.
bocadillo-pavo|Bocadillo pequeño de pavo|m|pani:70,fiambre:60,tomate:50|Abre el pan y rellena con el pavo y el tomate.
fruta-almendras|Manzana con almendras|m|manzana:180,almendra:20|Lava la manzana y acompáñala con las almendras.
palitos-hummus|Zanahoria con hummus|m|zanah:150,hummus:60|Corta la zanahoria en bastones y moja en el hummus.
yogur-soja|Batido de soja y fresas|m|bsoja:300,fresas:150,guisprot:15|Tritura todo bien frío.
edamame-snack|Edamame con sal|m|edamame:130|Cuece el edamame 4 minutos en agua hirviendo, escurre y añade un poco de sal.
tortitas-cacahuete|Tortitas de arroz con crema de cacahuete|m|tarroz:30,cacah:20,platano:80|Unta las tortitas con la crema y coloca el plátano en rodajas.
huevos-cocidos-fruta|Huevos cocidos y naranja|m|huevo:110,naranja:180|Cuece los huevos 10 minutos y acompaña con la naranja.
pollo-arroz-brocoli|Pollo con arroz y brócoli|c|pollo:170,arroz:70,brocoli:150,aceite:10|Cuece el arroz y el brócoli. Haz el pollo a la plancha con el aceite y sirve todo junto.
pollo-patata-horno|Pollo al horno con patatas|c,n|pollo:180,patata:300,cebolla:60,pimiento:60,aceite:10|Corta las verduras, aliña y hornea a 200 °C 20 minutos. Añade el pollo y hornea 20 minutos más.
pollo-curry-coco|Pollo al curry con coco|c|pollo:160,arroz:65,coco:60,cebolla:60,pimiento:80|Dora el pollo con la verdura, añade curry y la leche de coco y cuece 10 minutos. Sirve con el arroz.
fajitas-pollo|Fajitas de pollo y verduras|c,n|pollo:150,wrap:80,pimiento:100,cebolla:60,aceite:8|Saltea el pollo en tiras con la verdura y el aceite. Rellena las tortillas calientes.
pasta-bolonesa|Pasta a la boloñesa|c|pasta:80,picada:130,triturado:150,cebolla:50,aceite:5|Sofríe la cebolla, dora la carne y cuece con el tomate 15 minutos. Mezcla con la pasta.
pasta-atun|Pasta integral con atún|c|pastai:80,atun:110,triturado:130,aceituna:20,aceite:7|Cuece la pasta. Calienta el tomate con el atún y las aceitunas y mezcla.
pasta-pollo-champi|Pasta con pollo y champiñones|c|pasta:75,pollo:130,champi:120,parme:10,aceite:7|Saltea el pollo y los champiñones, mezcla con la pasta cocida y termina con el queso.
ternera-patata|Ternera a la plancha con patata y ensalada|c|ternera:170,patata:280,lechuga:60,tomate:80,aceite:10|Cuece o asa la patata. Marca la ternera y sirve con la ensalada aliñada.
ternera-verduras-arroz|Salteado de ternera con arroz|c|ternera:150,arroz:70,pimiento:80,calab:100,aceite:9|Saltea la ternera en tiras a fuego fuerte, añade la verdura y mezcla con el arroz cocido.
lomo-boniato|Lomo con boniato asado|c,n|lomo:160,boniato:280,judias:120,aceite:7|Asa el boniato a 200 °C 35 minutos. Haz el lomo a la plancha y sirve con las judías cocidas.
lentejas-pollo|Lentejas con verduras y pollo|c|lentejas:250,pollo:100,zanah:60,cebolla:50,arroz:25,aceite:8|Sofríe la verdura, dora el pollo, añade las lentejas y el arroz con agua y cuece 18 minutos.
lentejas-verduras|Lentejas estofadas con arroz|c|lentejas:280,arroz:35,zanah:70,pimiento:60,aceite:9|Sofríe la verdura, añade las lentejas y el arroz con agua y cuece 18 minutos.
garbanzos-espinacas|Garbanzos con espinacas|c,n|garban:260,espinaca:150,triturado:80,aceite:10|Sofríe el tomate con comino y pimentón, añade las espinacas y los garbanzos y cuece 10 minutos.
garbanzos-bacalao|Potaje de garbanzos y bacalao|c|garban:220,bacalao:130,espinaca:100,triturado:80,aceite:10|Sofríe el tomate, añade garbanzos y espinacas con agua y cuece 10 minutos. Agrega el bacalao los últimos 5.
alubias-verduras|Alubias con verduras|c|alubias:300,zanah:70,pimiento:60,cebolla:50,aceite:10|Sofríe la verdura picada, añade las alubias con un poco de agua y cuece 15 minutos.
salmon-arroz|Salmón con arroz y espárragos|c,n|salmon:150,arroz:60,esparr:120,aceite:4|Cuece el arroz. Haz el salmón y los espárragos a la plancha.
arroz-gambas|Arroz con gambas y calamar|c|arroz:80,gambas:110,calamar:80,triturado:60,pimiento:60,aceite:10|Sofríe la verdura y el marisco, añade el arroz y el triple de agua y cuece 18 minutos.
paella-pollo|Arroz de pollo y judías verdes|c|arroz:80,pollo:140,judias:80,triturado:60,aceite:10|Dora el pollo, sofríe la verdura, añade el arroz y el triple de agua y cuece 18 minutos.
bol-atun-aguacate|Bol de arroz, atún y aguacate|c|arroz:70,atunf:140,aguacate:60,pepino:80,salsoja:10|Cuece y enfría el arroz. Marca el atún, córtalo en dados y monta el bol.
ensalada-quinoa-pollo|Ensalada de quinoa y pollo|c,n|quinoa:65,pollo:140,tomate:100,pepino:80,aceite:10|Cuece la quinoa 15 minutos y enfría. Mezcla con el pollo a la plancha y la verdura.
quinoa-garbanzos|Quinoa con garbanzos y verduras|c|quinoa:60,garban:150,calab:120,pimiento:80,aceite:9|Cuece la quinoa. Saltea la verdura con los garbanzos y mezcla.
cuscus-garbanzos|Cuscús con garbanzos y feta|c|cuscus:65,garban:130,feta:35,tomate:100,aceite:6|Hidrata el cuscús con agua caliente 5 minutos. Mezcla con el resto.
tofu-arroz|Tofu salteado con arroz y verduras|c,n|tofu:200,arroz:65,brocoli:120,zanah:60,salsoja:10,aceite:7|Dora el tofu en dados, añade la verdura y la salsa y sirve con el arroz.
bolonesa-soja|Pasta con boloñesa de soja|c|pasta:80,texturi:45,triturado:150,cebolla:50,aceite:9|Hidrata la soja 10 minutos, sofríe con la cebolla y el tomate y mezcla con la pasta.
chili-vegano|Chili de alubias y soja con arroz|c|alubias:180,texturi:30,arroz:45,triturado:120,pimiento:60,aceite:8|Hidrata la soja, sofríe con la verdura, añade tomate, especias y alubias y cuece 15 minutos.
seitan-patata|Seitán con patatas y pimientos|c,n|seitan:170,patata:280,pimiento:100,aceite:10|Asa las patatas y los pimientos. Haz el seitán a la plancha.
tempeh-quinoa|Tempeh con quinoa y brócoli|c,n|tempeh:150,quinoa:55,brocoli:150,aceite:5|Dora el tempeh en láminas y sirve con la quinoa y el brócoli cocidos.
arroz-huevo|Arroz con huevos y tomate|c|arroz:75,huevo:110,triturado:120,calab:80,aceite:7|Cuece el arroz, prepara una salsa con el tomate y el calabacín y sirve con los huevos.
merluza-patata|Merluza al horno con patata|n,c|merluza:200,patata:250,cebolla:60,aceite:10|Hornea la patata y la cebolla en láminas 25 minutos a 200 °C. Añade la merluza y hornea 10 más.
bacalao-tomate|Bacalao con tomate y arroz|n,c|bacalao:200,triturado:150,arroz:50,aceite:9|Haz una salsa con el tomate, cuece en ella el bacalao 8 minutos y sirve con el arroz.
dorada-verduras|Dorada a la plancha con boniato|n|dorada:180,boniato:200,esparr:120,aceite:7|Asa el boniato y haz la dorada y los espárragos a la plancha.
salmon-verduras|Salmón con calabacín y patata|n|salmon:140,calab:180,patata:180,aceite:4|Cuece la patata y haz el salmón y el calabacín a la plancha.
tortilla-francesa|Tortilla de atún con pan y ensalada|n|huevo:110,atun:60,pani:60,lechuga:60,tomate:80,aceite:6|Bate los huevos, mezcla el atún y cuaja la tortilla. Acompaña con el pan y la ensalada.
tortilla-espinacas|Tortilla de espinacas y queso con pan|n|huevo:110,claras:100,espinaca:120,burgos:40,pani:60,aceite:5|Saltea las espinacas, mezcla con los huevos, las claras y el queso y cuaja la tortilla.
revuelto-gambas|Revuelto de gambas y espárragos|n|huevo:110,gambas:110,esparr:150,pan:50,aceite:6|Saltea las gambas y los espárragos y cuaja los huevos encima. Sirve con el pan.
pavo-boniato|Pavo a la plancha con boniato|n|pavo:170,boniato:220,brocoli:120,aceite:8|Asa el boniato, cuece el brócoli y haz el pavo a la plancha.
hamburguesa-casera|Hamburguesa casera con ensalada|n|picada:150,pan:70,lechuga:50,tomate:80,cebolla:30|Forma la hamburguesa, hazla a la plancha y monta con el pan y la verdura.
crema-calabacin-pollo|Crema de calabacín y pollo|n|calab:250,patata:150,pollo:150,aceite:8|Cuece el calabacín con la patata y tritura. Sirve con el pollo a la plancha.
berenjena-rellena|Berenjena rellena de carne|n|berenj:250,picada:130,triturado:100,mozza:30,aceite:4|Asa la berenjena 25 minutos. Rellena con la carne sofrita con tomate, cubre con queso y gratina.
ensalada-atun-huevo|Ensalada de patata, atún y huevo|n,c|patata:250,atun:100,huevo:55,tomate:100,aceituna:25,aceite:8|Cuece la patata y el huevo. Trocea todo, mezcla y aliña.
ensalada-lentejas|Ensalada de lentejas y tomate|n,c|lentejas:230,tomate:120,pepino:80,pimiento:50,aguacate:40,aceite:7|Escurre las lentejas, mezcla con la verdura picada y aliña.
ensalada-mejillones|Patatas con mejillones|n|patata:250,mejillon:170,pimiento:70,aceite:9|Cuece la patata, abre los mejillones al vapor y sirve con el pimiento picado y el aceite.
wrap-hummus|Wrap de hummus y verduras|n|wrap:80,hummus:60,garban:80,lechuga:50,zanah:60|Unta la tortilla con el hummus, rellena con el resto y enrolla.
tofu-boniato|Tofu a la plancha con boniato y espinacas|n|tofu:190,boniato:220,espinaca:120,aceite:6|Asa el boniato. Haz el tofu a la plancha y saltea las espinacas.
guisantes-patata|Guisantes salteados con patata|n|guisan:220,patata:220,cebolla:60,aceite:10|Cuece la patata en dados y saltéala con la cebolla y los guisantes.
guisantes-huevo|Guisantes con huevo y jamón|n|guisan:200,huevo:110,jamon:30,cebolla:50,pan:40,aceite:4|Sofríe la cebolla y el jamón, añade los guisantes y cuaja los huevos encima. Sirve con el pan.
sardinas-tostada|Tostada de sardinas con ensalada|n|pani:80,sardinas:90,tomate:100,lechuga:60,aceite:3|Tuesta el pan, coloca el tomate y las sardinas y acompaña con la ensalada.
pizza-wrap|Pizza rápida de tortilla y pavo|n|wrap:80,triturado:60,mozza:60,fiambre:60,champi:60|Cubre la tortilla con el tomate, el queso y el resto y hornea 8 minutos a 220 °C.
ex-pan|Pan integral|x|pani:60|
ex-platano|Plátano|x|platano:120|
ex-manzana|Manzana|x|manzana:180|
ex-naranja|Naranja|x|naranja:200|
ex-nueces|Puñado de nueces|x|nueces:25|
ex-almendras|Puñado de almendras|x|almendra:25|
ex-yogur|Yogur griego 0 %|x|griego:170|
ex-aguacate|Medio aguacate|x|aguacate:80|
ex-tortitas|Tortitas de arroz|x|tarroz:30|
ex-datiles|Dátiles|x|datil:40|
ex-suero|Batido de suero con agua|x|whey:30|Mezcla la proteína con 250 ml de agua fría.
ex-guisante|Batido de proteína de guisante|x|guisprot:30|Mezcla la proteína con 250 ml de agua fría.
ex-choco|Chocolate negro 85 %|x|choco:20|
ex-ensalada|Ensalada con aceite|x|lechuga:80,tomate:100,aceite:8|Trocea la verdura y aliña.`;
  const DISHES = RAW.trim().split('\n').map(line => {
    const [id,n,slots,ing,how] = line.split('|');
    return {id,n,slots:slots.split(','),ing:ing.split(',').map(x=>{const [k,g]=x.split(':');return [k,Number(g)];}),how:how||''};
  });
  const BY_ID = new Map(DISHES.map(d=>[d.id,d]));
  const BY_NAME = new Map(DISHES.map(d=>[d.n,d]));
  const EXCLUDE = {gluten:'Sin gluten',lacteo:'Sin lácteos',huevo:'Sin huevo',frutos:'Sin frutos secos',mar:'Sin pescado ni marisco',soja:'Sin soja'};
  const DIETS = {omni:'Come de todo',veg:'Vegetariana',vegan:'Vegana'};
  const LAYOUT = {
    3:[['Desayuno','d',.28],['Comida','c',.4],['Cena','n',.32]],
    4:[['Desayuno','d',.24],['Comida','c',.36],['Merienda','m',.13],['Cena','n',.27]],
    5:[['Desayuno','d',.21],['Media mañana','m',.11],['Comida','c',.32],['Merienda','m',.11],['Cena','n',.25]]
  };
  const plain = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[()]/g,' ').replace(/\s+/g,' ').trim();
  const TAG_WORDS = {carne:'carne',pescado:'pescado',marisco:'marisco',lacteo:'lacteo lactosa',huevo:'huevo',gluten:'gluten',frutos:'frutos secos',soja:'soja',miel:'miel'};
  const tagsOf = d => new Set(d.ing.flatMap(([k])=>FOODS[k][4].split(' ').filter(Boolean)));
  const HAY = new Map(DISHES.map(d=>[d.id,' '+plain([d.n,...d.ing.map(([k])=>FOODS[k][0]),...[...tagsOf(d)].map(t=>TAG_WORDS[t])].join(' '))]));

  function terms(text) { return String(text||'').split(/[,;\n]+| y /).map(plain).filter(x=>x.length>1); }
  function stems(term) {
    const out=[term.length>4 ? term.replace(/(es|s)$/,'') : term];
    if (term.endsWith('z')) out.push(term.slice(0,-1)+'c');
    return out;
  }
  const hits = (d,term) => stems(term).some(s=>HAY.get(d.id).includes(' '+s));
  const unknownTerms = text => terms(text).filter(t=>!DISHES.some(d=>hits(d,t)));
  // Motivo por el que un plato no encaja con el cliente, o '' si encaja.
  function conflict(d,cfg) {
    const tags=tagsOf(d), has=(...t)=>t.some(x=>tags.has(x));
    if (cfg.diet!=='omni' && has('carne','pescado','marisco')) return 'no es vegetariano';
    if (cfg.diet==='vegan' && has('lacteo','huevo','miel')) return 'no es vegano';
    const names={gluten:'gluten',lacteo:'lácteos',huevo:'huevo',frutos:'frutos secos',soja:'soja'};
    for (const x of cfg.exclude) {
      if (x==='mar' ? has('pescado','marisco') : has(x)) return 'lleva '+(x==='mar'?'pescado o marisco':names[x]);
    }
    const bad=terms(cfg.dislikes).find(t=>hits(d,t));
    return bad ? `lleva «${bad}»` : '';
  }
  const restricted = cfg => cfg.diet!=='omni' || cfg.exclude.length>0 || terms(cfg.dislikes).length>0;

  function grams(k,g,s) {
    const unit=FOODS[k][5], v=g*s;
    if (unit) return Math.max(1,Math.round(v/unit))*unit;
    return v<15 ? Math.max(1,Math.round(v)) : Math.round(v/5)*5;
  }
  const kcalOf = m => 4*m.p+4*m.c+9*m.f;
  // item = {id,s} (recetario) o {own:{n,k,p,c,f},s} (plato propio)
  function macros(item) {
    if (item.own) { const o=item.own,s=item.s; return {k:o.k*s,p:o.p*s,c:o.c*s,f:o.f*s}; }
    const m={p:0,c:0,f:0};
    for (const [k,g] of BY_ID.get(item.id).ing) {
      const w=grams(k,g,item.s)/100,x=FOODS[k];
      m.p+=x[1]*w; m.c+=x[2]*w; m.f+=x[3]*w;
    }
    m.k=kcalOf(m); return m;
  }
  const add = list => list.reduce((a,m)=>({k:a.k+m.k,p:a.p+m.p,c:a.c+m.c,f:a.f+m.f}),{k:0,p:0,c:0,f:0});
  const totals = meals => add(meals.flatMap(x=>x.items.map(macros)));
  function ingredients(item) {
    if (item.own) return '';
    return BY_ID.get(item.id).ing.map(([k,g])=>{
      const w=grams(k,g,item.s),x=FOODS[k];
      if (x[5]) { const n=w/x[5]; return n===1?`1 ${x[0]}`:`${n} ${x[0]}s`; }
      return `${x[0]} ${w} g`;
    }).join(', ');
  }
  const nameOf = item => item.own ? item.own.n+(Math.abs(item.s-1)>.01?` ×${String(Math.round(item.s*100)/100).replace('.',',')}`:'') : BY_ID.get(item.id).n;

  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  function error(t,cfg) {
    const rel=(v,x)=>Math.abs(v-x)/x;
    let e=4*rel(t.k,cfg.kcal);
    e+=cfg.p ? 1.6*rel(t.p,cfg.p) : .3*rel(t.p,cfg.kcal*.25/4);
    if (cfg.c) e+=.8*rel(t.c,cfg.c);
    if (cfg.f) e+=.8*rel(t.f,cfg.f);
    return e;
  }
  function fit(id,kcal) { return {id,s:clamp(kcal/macros({id,s:1}).k,.6,1.9)}; }
  // cost(meals) suma un coste propio a cada propuesta (el menú semanal lo usa para no repetir platos).
  function suggest(cfg,cost=()=>0) {
    const layout=LAYOUT[cfg.count], ok=DISHES.filter(d=>!conflict(d,cfg));
    const pool=Object.fromEntries(['d','m','c','n','x'].map(s=>[s,ok.filter(d=>d.slots.includes(s))]));
    const missing=layout.find(([,s])=>!pool[s].length);
    if (missing) return {error:`No hay platos del recetario para «${missing[0]}» con esas restricciones. Quita alguna o añade platos propios.`};
    const found=[];
    for (let i=0;i<400;i++) {
      const used=new Set(), meals=layout.map(([n,slot,share])=>{
        const free=pool[slot].filter(d=>!used.has(d.id)), d=pick(free.length?free:pool[slot]);
        used.add(d.id);
        return {n,slot,items:[fit(d.id,cfg.kcal*share)]};
      });
      for (let j=0;j<layout.length && pool.x.length;j++) {
        const t=totals(meals).k;
        if (t>=cfg.kcal*.94) break;
        const gaps=meals.map((m,ix)=>m.items.length>2?-1:cfg.kcal*layout[ix][2]-add(m.items.map(macros)).k);
        const free=pool.x.filter(d=>!used.has(d.id));
        if (!free.length) break;
        const d=pick(free); used.add(d.id);
        meals[gaps.indexOf(Math.max(...gaps))].items.push(fit(d.id,cfg.kcal-t));
      }
      const mains=meals.map(m=>BY_ID.get(m.items[0].id).ing[0][0]);
      const repeat=layout.length-new Set(meals.map(m=>m.items[0].id)).size+(mains.length-new Set(mains).size)*.3;
      const extra=repeat*.25+cost(meals);
      found.push({meals,extra,e:error(totals(meals),cfg)+extra});
    }
    found.sort((a,b)=>a.e-b.e);
    const best=found.slice(0,14).map(x=>{
      const items=x.meals.flatMap(m=>m.items);
      let e=error(totals(x.meals),cfg);
      for (let round=0;round<6;round++) {
        let moved=false;
        for (const it of items) for (const step of [.1,-.1]) {
          const old=it.s,s=clamp(old+step,.6,1.9);
          it.s=s; const now=error(totals(x.meals),cfg);
          if (now<e-1e-6) { e=now; moved=true; } else it.s=old;
        }
        if (!moved) break;
      }
      return {meals:x.meals,e:e+x.extra};
    }).sort((a,b)=>a.e-b.e);
    return {meals:pick(best.slice(0,3)).meals};
  }
  // Otro plato del mismo tipo con calorías y proteína parecidas; null si no hay más.
  function swap(meals,mi,ii,cfg) {
    const item=meals[mi].items[ii], now=macros(item), used=new Set(meals.flatMap(m=>m.items.map(x=>x.id)));
    const slot=!item.own && BY_ID.get(item.id).slots.includes('x') ? 'x' : meals[mi].slot;
    const list=DISHES.filter(d=>d.slots.includes(slot) && !used.has(d.id) && !conflict(d,cfg)).map(d=>{
      const x=fit(d.id,now.k),m=macros(x);
      return {x,e:Math.abs(m.k-now.k)+4*Math.abs(m.p-now.p)};
    }).sort((a,b)=>a.e-b.e);
    return list.length ? pick(list.slice(0,6)).x : null;
  }

  const r=Math.round;
  const line = item => {
    const m=macros(item),ing=ingredients(item);
    return `${nameOf(item)}${ing?': '+ing:''} (${r(m.k)} kcal · P${r(m.p)} C${r(m.c)} G${r(m.f)})`;
  };
  // Convierte el borrador en el adjunto del chat. Una toma que no cabe en 400 caracteres se reparte en dos.
  function payload(d) {
    const meals=[];
    for (const m of d.meals) {
      let t='',part=1;
      for (const text of m.items.map(line)) {
        if (t && t.length+1+text.length>400) { meals.push({n:part>1?`${m.n} (${part})`:m.n,t}); part++; t=''; }
        t+=(t?'\n':'')+text.slice(0,400);
      }
      if (t) meals.push({n:part>1?`${m.n} (${part})`:m.n,t});
    }
    const t=totals(d.meals);
    return {name:d.name.trim().slice(0,80),kcal:r(t.k),p:r(t.p),c:r(t.c),f:r(t.f),meals,notes:d.notes.trim().slice(0,600)};
  }
  function parseLine(text) {
    const x=/^(.+?)(?:: (.+))? \((\d+ kcal · P\d+ C\d+ G\d+)\)$/.exec(text);
    return x ? {n:x[1],ing:x[2]||'',m:x[3],how:BY_NAME.get(x[1])?.how||''} : null;
  }

  return {FOODS,DISHES,BY_ID,EXCLUDE,DIETS,LAYOUT,plain,conflict,restricted,unknownTerms,macros,add,totals,ingredients,nameOf,suggest,swap,payload,parseLine,tagsOf,grams,error,fit,clamp};
})();
if (typeof module!=='undefined') module.exports=Recetas;

/* ---------- Editor de menús del entrenador ---------- */
const menuDrafts = new Map(); // un borrador por conversación, solo en memoria: nunca se mezcla entre clientes

function menuBuilder({ id, client, send }) {
  const R=Recetas, r=Math.round, nf=v=>r(v).toLocaleString('es-ES');
  let d=menuDrafts.get(id);
  if (!d) menuDrafts.set(id, d={name:'',notes:'',meals:[],cfg:{kcal:2000,p:'',c:'',f:'',count:4,diet:'omni',exclude:[],dislikes:''}});
  let pickFor=-1, prev=null, forced=false, sending=false, back=0;
  const el=document.createElement('dialog');
  el.className='mb'; el.setAttribute('aria-labelledby','mbTitle');
  const q=s=>el.querySelector(s);
  const btn=(act,label,cls='btn ghost sm',more='')=>`<button type="button" class="${cls}" data-mb="${act}" ${more}>${label}</button>`;
  const numField=(k,label,max)=>`<label>${label}<input class="field" data-cfg="${k}" type="number" min="0" max="${max}" inputmode="numeric" value="${esc(d.cfg[k])}"></label>`;
  const chips=(key,opts,on)=>`<div class="mb-chips">${opts.map(([v,l])=>`<button type="button" class="chip ${on(v)?'on':''}" data-mb="${key}" data-v="${v}" aria-pressed="${on(v)}">${l}</button>`).join('')}</div>`;
  const cfg=()=>({...d.cfg,kcal:+d.cfg.kcal||0,p:+d.cfg.p||0,c:+d.cfg.c||0,f:+d.cfg.f||0});
  const macroText=m=>`${nf(m.k)} kcal · P${r(m.p)} C${r(m.c)} G${r(m.f)}`;
  const count=()=>d.meals.reduce((n,m)=>n+m.items.length,0);
  const say=(text,kind='bad')=>{ const p=q('#mbMsg'); p.className='mb-msg '+kind; p.textContent=text; };
  const own=()=>S.ownDishes||[], menus=()=>S.menus||[];

  function warning(item,c) {
    if (item.own) return R.restricted(c) ? 'Plato propio: comprueba tú los ingredientes' : '';
    const why=R.conflict(R.BY_ID.get(item.id),c);
    return why ? 'No encaja: '+why : '';
  }
  function dishHtml(item,mi,ii,c) {
    const m=R.macros(item), ing=R.ingredients(item), w=warning(item,c), at=`data-m="${mi}" data-i="${ii}"`, n=esc(R.nameOf(item));
    return `<li><b>${n}</b>${ing?`<small>${esc(ing)}</small>`:''}<small class="mb-mac">${macroText(m)}</small>${w?`<small class="mb-warn">${esc(w)}</small>`:''}
      ${item.own?'':`<details><summary>Cómo se hace</summary><p>${esc(R.BY_ID.get(item.id).how)}</p></details>`}
      <div class="mb-tools">${btn('less','−','btn ghost sm',at+` aria-label="Menos cantidad de ${n}"`)}${btn('more','+','btn ghost sm',at+` aria-label="Más cantidad de ${n}"`)}
      ${btn('swap','Cambiar','btn ghost sm',at+` aria-label="Cambiar ${n} por otro plato"`)}${btn('drop','Quitar','btn ghost sm',at+` aria-label="Quitar ${n}"`)}</div></li>`;
  }
  function drawMeals() {
    const c=cfg(), had=document.activeElement, key=had&&el.contains(had)&&had.dataset.mb ? `[data-mb="${had.dataset.mb}"][data-m="${had.dataset.m}"][data-i="${had.dataset.i}"]` : '';
    q('#mbMeals').innerHTML=d.meals.map((m,mi)=>`<section class="mb-meal"><div class="mb-mealhead">
        <input class="mb-mealname" data-meal="${mi}" maxlength="34" value="${esc(m.n)}" aria-label="Nombre de la comida ${mi+1}"><span>${nf(R.totals([m]).k)} kcal</span></div>
      <ul>${m.items.map((x,ii)=>dishHtml(x,mi,ii,c)).join('')}</ul>
      <div class="mb-tools">${btn('add','+ Añadir plato','btn ghost sm',`data-m="${mi}"`)}${m.items.length?'':btn('dropMeal','Quitar comida','btn ghost sm',`data-m="${mi}"`)}</div></section>`).join('')
      +(d.meals.length&&d.meals.length<10?btn('addMeal','+ Añadir otra comida','btn ghost sm mb-full'):'');
    q('#mbAfter').hidden=!d.meals.length;
    q('#mbSuggest').textContent=count()?'Sugerir otro menú':'Sugerir menú';
    q('#mbBlank').hidden=!!d.meals.length; q('#mbUndo').hidden=!prev;
    if (key) q(key)?.focus({preventScroll:true});
    drawTotals();
  }
  function drawTotals() {
    const c=cfg(), t=R.totals(d.meals);
    const cell=(v,goal,label)=>`<span><b>${nf(v)}</b>${goal?`<i>/${nf(goal)}</i>`:''}<small>${label}</small></span>`;
    q('#mbTotals').innerHTML=cell(t.k,c.kcal,'kcal')+cell(t.p,c.p,'prot. g')+cell(t.c,c.c,'carb. g')+cell(t.f,c.f,'grasa g');
    const off=c.kcal&&count() ? (t.k-c.kcal)/c.kcal : 0;
    q('#mbGap').textContent=Math.abs(off)>.05 ? `${off<0?'Faltan':'Sobran'} ${nf(Math.abs(t.k-c.kcal))} kcal para el objetivo.${off<-.08&&d.meals.length<5?' Prueba con más comidas al día.':''}` : '';
    q('#mbSend').disabled=!count()||sending;
  }
  function drawHints() {
    const c=cfg(), sum=4*c.p+4*c.c+9*c.f, unknown=R.unknownTerms(d.cfg.dislikes), out=[];
    if (c.p&&c.c&&c.f&&c.kcal&&Math.abs(sum/c.kcal-1)>.1) out.push(`Esos macros suman ${nf(sum)} kcal, no ${nf(c.kcal)}.`);
    if (unknown.length) out.push(`No reconozco: ${unknown.join(', ')}. No se filtrará.`);
    if (R.restricted(c)) out.push('El filtro mira los ingredientes del recetario; con alergias, revisad siempre las etiquetas.');
    q('#mbHints').textContent=out.join(' ');
  }
  function drawTemplates() {
    q('#mbTpl').innerHTML=menus().length ? `<details><summary>Mis plantillas (${menus().length})</summary>${menus().map(x=>`<div class="mb-row"><span><b>${esc(x.name)}</b><small>${macroText(R.totals(clean(x.meals)))}</small></span>${btn('useTpl','Usar','btn ghost sm',`data-v="${esc(x.id)}"`)}${btn('delTpl','Borrar','btn ghost sm',`data-v="${esc(x.id)}"`)}</div>`).join('')}</details>` : '';
  }
  // Copia propia del menú, sin platos que ya no existan en el recetario.
  const clean=meals=>JSON.parse(JSON.stringify(meals)).map(m=>({...m,items:m.items.filter(x=>x.own||R.BY_ID.has(x.id))}));

  function drawMain() {
    el.innerHTML=`<header><h2 id="mbTitle">Menú para ${esc(client||'tu cliente')}</h2>${btn('close','Cerrar')}</header>
      <div class="mb-scroll">
        <div id="mbTpl"></div>
        <div class="mb-goals">${numField('kcal','kcal al día',6000)}${numField('p','Prot. g',500)}${numField('c','Carb. g',900)}${numField('f','Grasa g',300)}</div>
        <p class="mb-label">Comidas al día</p>${chips('count',[3,4,5].map(n=>[n,n]),v=>v===d.cfg.count)}
        <p class="mb-label">Alimentación</p>${chips('diet',Object.entries(R.DIETS),v=>v===d.cfg.diet)}
        <details ${R.restricted(cfg())?'open':''}><summary>Alergias y gustos</summary>${chips('exclude',Object.entries(R.EXCLUDE),v=>d.cfg.exclude.includes(v))}
          <label class="mb-label">No le gusta<input class="field" data-cfg="dislikes" maxlength="200" value="${esc(d.cfg.dislikes)}" placeholder="Atún, champiñones…"></label></details>
        <p id="mbHints" class="mb-warn"></p>
        ${btn('suggest','','btn wide','id="mbSuggest"')}
        <div class="mb-tools">${btn('blank','Empezar en blanco','btn ghost sm','id="mbBlank"')}${btn('undo','Volver al menú anterior','btn ghost sm','id="mbUndo"')}</div>
        <div id="mbMeals"></div>
        <div id="mbAfter"><label class="mb-label">Título<input class="field" data-mbd="name" maxlength="80" value="${esc(d.name)}" placeholder="Definición, semana 1"></label>
          <label class="mb-label">Notas para el cliente<textarea class="field" data-mbd="notes" rows="3" maxlength="600" placeholder="Agua, suplementos, cambios permitidos…">${esc(d.notes)}</textarea></label>
          ${btn('saveTpl','Guardar como plantilla')}<p class="muted">Pesos en crudo salvo que se indique. Valores aproximados.</p></div>
      </div>
      <footer><p id="mbMsg" class="mb-msg" role="status"></p><p id="mbGap" class="mb-gap"></p><div id="mbTotals" class="mb-totals"></div>${btn('send','Enviar al cliente','btn wide','id="mbSend"')}</footer>`;
    drawTemplates(); drawMeals(); drawHints();
    q('.mb-scroll').scrollTop=back;
  }
  function drawPicker() {
    el.innerHTML=`<header><h2 id="mbTitle">Añadir a ${esc(d.meals[pickFor].n)}</h2>${btn('back','Volver')}</header>
      <div class="mb-scroll"><input class="field" id="mbFind" type="search" placeholder="Buscar plato o ingrediente" aria-label="Buscar plato o ingrediente">
        <details><summary>Crear plato propio</summary><form id="mbOwn"><input class="field" name="n" maxlength="60" placeholder="Nombre y cantidades" aria-label="Nombre del plato" required>
          <div class="mb-goals">${[['k','kcal',3000],['p','Prot. g',300],['c','Carb. g',400],['f','Grasa g',200]].map(([k,l,x])=>`<label>${l}<input class="field" name="${k}" type="number" min="0" max="${x}" step="any" inputmode="decimal"></label>`).join('')}</div>
          <p class="muted">Si dejas las kcal vacías, se calculan con los macros.</p><button class="btn wide">Guardar y añadir</button></form></details>
        <div id="mbList"></div></div>
      <footer><p id="mbMsg" class="mb-msg" role="status"></p></footer>`;
    drawList();
  }
  function drawList() {
    const c=cfg(), slot=d.meals[pickFor].slot, words=R.plain(q('#mbFind').value).split(' ').filter(Boolean);
    const match=t=>{ const p=R.plain(t); return words.every(w=>p.includes(w)); };
    const mine=own().filter(x=>match(x.n));
    const found=R.DISHES.filter(x=>match(x.n+' '+R.ingredients({id:x.id,s:1}))), ok=found.filter(x=>!R.conflict(x,c));
    ok.sort((a,b)=>b.slots.includes(slot)-a.slots.includes(slot));
    const row=(act,v,n,m,sub,extra='')=>`<div class="mb-row"><button type="button" class="mb-pick" data-mb="${act}" data-v="${esc(v)}"><b>${esc(n)}</b>${sub?`<small>${esc(sub)}</small>`:''}<small class="mb-mac">${macroText(m)}</small></button>${extra}</div>`;
    q('#mbList').innerHTML=mine.map(x=>row('pickOwn',x.id,x.n,x,'Plato propio',btn('delOwn','Borrar','btn ghost sm',`data-v="${esc(x.id)}"`))).join('')
      +ok.map(x=>row('pick',x.id,x.n,R.macros({id:x.id,s:1}),R.ingredients({id:x.id,s:1}))).join('')
      +(mine.length+ok.length?'':'<p class="muted">Ningún plato coincide.</p>')
      +(found.length>ok.length?`<p class="muted">${found.length-ok.length} platos ocultos por las alergias, gustos o alimentación del cliente.</p>`:'');
  }
  function openPicker(mi) { back=q('.mb-scroll').scrollTop; pickFor=mi; drawPicker(); }
  function closePicker() { pickFor=-1; drawMain(); }
  function addItem(item) { d.meals[pickFor].items.push(item); d.changed=true; closePicker(); }
  function step(item,dir) {
    const before=r(R.macros(item).k); let s=item.s;
    // con piezas enteras (huevos, rebanadas) un paso corto puede no cambiar nada: se sigue hasta que cambie
    while ((s=r((s+dir*.1)*10)/10)>=.3 && s<=3) { if (r(R.macros({...item,s}).k)!==before) { item.s=s; return true; } }
    return false;
  }
  // Borrar pide un segundo toque: el aviso de la app quedaría tapado por este diálogo.
  function sure(b) { if (b.dataset.sure) return true; b.dataset.sure='1'; b.textContent='¿Seguro?'; setTimeout(()=>{ if (b.isConnected) { delete b.dataset.sure; b.textContent='Borrar'; } },3000); return false; }

  async function sendMenu() {
    const c=cfg();
    if (!d.name.trim()) { say('Ponle un título al menú.'); q('[data-mbd="name"]').focus(); return; }
    const p=R.payload(d);
    if (p.meals.length>12) return say('El menú es demasiado largo. Quita algún plato.');
    if (p.kcal>9999||Math.max(p.p,p.c,p.f)>999) return say('Las cantidades son demasiado altas. Revisa los platos.');
    const wrong=d.meals.flatMap(m=>m.items).filter(x=>!x.own&&R.conflict(R.BY_ID.get(x.id),c));
    if (wrong.length&&!forced) { forced=true; return say(`${wrong.map(R.nameOf).join(', ')}: no encaja con sus restricciones. Pulsa otra vez para enviarlo igualmente.`); }
    const text=JSON.stringify(p);
    if (d.sent!==text) { d.sent=text; d.key=crypto.randomUUID(); } // mismo menú, misma clave: reintentar no lo duplica
    sending=true; q('#mbSend').disabled=true; say('Enviando…','ok');
    try { await send(p,d.key); menuDrafts.delete(id); sending=false; el.close(); toast('Menú enviado'); }
    catch(err) { sending=false; if (el.isConnected&&pickFor<0) { say(err.message||'No se ha podido enviar.'); drawTotals(); } }
  }

  el.addEventListener('click',e=>{
    const b=e.target.closest('[data-mb]'); if (!b||sending) return;
    const act=b.dataset.mb, v=b.dataset.v, mi=+b.dataset.m, ii=+b.dataset.i, item=d.meals[mi]?.items[ii];
    if (act!=='send') { forced=false; say(''); }
    if (act==='close') return el.close();
    if (act==='back') return closePicker();
    if (act==='send') return sendMenu();
    if (act==='count'||act==='diet'||act==='exclude') {
      if (act==='count') d.cfg.count=+v;
      else if (act==='diet') d.cfg.diet=v;
      else d.cfg.exclude=d.cfg.exclude.includes(v)?d.cfg.exclude.filter(x=>x!==v):[...d.cfg.exclude,v];
      for (const x of b.parentNode.children) { const on=act==='exclude'?d.cfg.exclude.includes(x.dataset.v):x===b; x.classList.toggle('on',on); x.setAttribute('aria-pressed',on); }
      drawMeals(); drawHints(); return;
    }
    if (act==='suggest') {
      const c=cfg();
      if (c.kcal<1000||c.kcal>6000) { say('Pon un objetivo entre 1.000 y 6.000 kcal.'); q('[data-cfg="kcal"]').focus(); return; }
      const res=R.suggest(c);
      if (res.error) return say(res.error);
      prev=d.changed&&count()?clean(d.meals):null; d.meals=res.meals; d.changed=false; drawMeals();
      q('#mbMeals').scrollIntoView({block:'start'}); return;
    }
    if (act==='undo') { if (!prev) return; d.meals=prev; prev=null; d.changed=true; return drawMeals(); }
    if (act==='blank') { d.meals=R.LAYOUT[d.cfg.count].map(([n,slot])=>({n,slot,items:[]})); return drawMeals(); }
    if (act==='add') return openPicker(mi);
    if (act==='pick') return addItem({id:v,s:1});
    if (act==='pickOwn') { const x=own().find(o=>o.id===v); if (x) addItem({own:{n:x.n,k:x.k,p:x.p,c:x.c,f:x.f},s:1}); return; }
    if (act==='delOwn') { if (sure(b)) { gone('o:'+v); S.ownDishes=own().filter(o=>o.id!==v); save(); drawList(); } return; }
    if (act==='useTpl') { const x=menus().find(o=>o.id===v); if (!x) return; prev=count()?clean(d.meals):null; d.meals=clean(x.meals); d.changed=true; if (!d.name) q('[data-mbd="name"]').value=d.name=x.name; return drawMeals(); }
    if (act==='delTpl') { if (sure(b)) { gone('m:'+v); S.menus=menus().filter(o=>o.id!==v); save(); drawTemplates(); } return; }
    if (act==='saveTpl') {
      const name=d.name.trim();
      if (!name) { say('Ponle un título para guardarlo.'); q('[data-mbd="name"]').focus(); return; }
      if (!count()) return say('Añade algún plato antes de guardar.');
      const old=menus().find(x=>x.name===name), x={id:old?.id||uid(),name,meals:clean(d.meals),u:Date.now()};
      S.menus=[x,...menus().filter(o=>o!==old)]; save(); drawTemplates(); return say(old?'Plantilla actualizada.':'Plantilla guardada.','ok');
    }
    d.changed=true;
    if (act==='addMeal') d.meals.push({n:'Otra comida',slot:'c',items:[]});
    if (act==='dropMeal') d.meals.splice(mi,1);
    if (act==='drop') d.meals[mi].items.splice(ii,1);
    if (act==='less'||act==='more') { if (!step(item,act==='more'?1:-1)) return say(act==='more'?'Es la cantidad máxima.':'Es la cantidad mínima.'); }
    if (act==='swap') { const x=R.swap(d.meals,mi,ii,cfg()); if (!x) return say('No hay más platos que encajen.'); d.meals[mi].items[ii]=x; }
    drawMeals();
  });
  el.addEventListener('input',e=>{
    const t=e.target; forced=false;
    if (t.id==='mbFind') return drawList();
    if (t.dataset.cfg) { d.cfg[t.dataset.cfg]=t.value; if (t.dataset.cfg==='dislikes') drawMeals(); else drawTotals(); }
    if (t.dataset.mbd) d[t.dataset.mbd]=t.value;
    if (t.dataset.meal) { d.meals[+t.dataset.meal].n=t.value.trim()||'Comida'; d.changed=true; }
  });
  el.addEventListener('change',e=>{ if (e.target.dataset.cfg) drawHints(); });
  el.addEventListener('submit',e=>{
    e.preventDefault();
    const v=Object.fromEntries(new FormData(e.target)), x={n:v.n.trim(),p:+v.p||0,c:+v.c||0,f:+v.f||0};
    x.k=+v.k||4*x.p+4*x.c+9*x.f;
    if (!x.n) return say('Ponle nombre al plato.');
    if (!x.k) return say('Pon las kcal o los macros.');
    S.ownDishes=[{id:uid(),u:Date.now(),...x},...own()]; save(); addItem({own:x,s:1});
  });
  // Escape se atiende en la tecla y en document: al redibujar, el foco puede quedar fuera del diálogo.
  const onEsc=e=>{ if (e.key!=='Escape'||(!sending&&pickFor<0)) return; e.preventDefault(); if (!sending) closePicker(); };
  document.addEventListener('keydown',onEsc);
  el.addEventListener('cancel',e=>{ if (e.target!==el) return; if (sending) e.preventDefault(); else if (pickFor>=0) { e.preventDefault(); closePicker(); } });
  const leave=()=>el.close();
  addEventListener('popstate',leave);
  el.addEventListener('close',()=>{ removeEventListener('popstate',leave); document.removeEventListener('keydown',onEsc); el.remove(); });
  document.body.append(el); drawMain(); el.showModal();
}

// Texto de una toma en la tarjeta del chat: los platos del recetario se despliegan con su receta.
function menuMealHtml(text) {
  return String(text).split('\n').map(l=>{
    const x=Recetas.parseLine(l);
    if (!x) return `<small>${esc(l)}</small>`;
    return `<div class="chat-dish"><b>${esc(x.n)}</b>${x.ing?`<small>${esc(x.ing)}</small>`:''}<small class="mb-mac">${esc(x.m)}</small>${x.how?`<details><summary>Cómo se hace</summary><p>${esc(x.how)}</p></details>`:''}</div>`;
  }).join('');
}
