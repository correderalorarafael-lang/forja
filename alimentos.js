// Alimentos para apuntar en el diario: una lista propia que funciona sin conexión y
// los productos de supermercado de Open Food Facts (openfoodfacts.org, licencia ODbL).
// No se usa para generar menús: eso sigue saliendo de recetas.js.
const Alimentos = (() => {
  // nombre|proteína|carbohidratos|grasa|gramos por unidad|kcal si no salen de 4-4-9. Por 100 g.
  const LISTA = `
Muslo de pollo sin piel|19.6|0|4.7
Contramuslo de pollo|18|0|9.5
Alitas de pollo|18.3|0|15.9
Pollo asado con piel|27|0|13.6
Pechuga de pollo empanada|18|15|11
Nuggets de pollo|15|15|18|18
Hamburguesa de pollo|17|3|7|100
Pavo picado|20|0|7
Muslo de pavo|19.5|0|4.5
Salchichas de pavo|13|3|9|40
Conejo|21.5|0|5.5
Pato sin piel|19.5|0|6
Codorniz|21.8|0|7|110
Entrecot de ternera|20|0|15
Solomillo de ternera|21.5|0|6.5
Filete de ternera|21.5|0|4.5
Carne picada mixta|18|0|17
Hamburguesa de ternera|18|2|15|120
Carrillera de ternera|20|0|6
Hígado de ternera|20|4|3.8
Chuleta de cerdo|19|0|13
Solomillo de cerdo|21.5|0|4
Costilla de cerdo|16|0|23
Panceta|12|0|40
Beicon|14|1|35
Secreto ibérico|16|0|28
Pluma ibérica|18|0|18
Chuleta de cordero|17|0|19
Pierna de cordero|18.5|0|13
Albóndigas|15|7|15|30
Jamón cocido|18|1.5|3.5
Jamón ibérico|31|0.5|22
Lomo embuchado|38|1|13
Cecina|39|1|7
Bresaola|32|0.5|2.6
Chorizo|22|2|34
Salchichón|24|2|34
Fuet|26|3|38
Salami|21|1.5|34
Mortadela|14|3|23
Mortadela de pavo|14|3|9
Sobrasada|13|2|58
Morcilla de arroz|10|18|18
Morcilla de cebolla|13|5|28
Butifarra|17|1|23
Longaniza|16|1|25
Salchichas de Frankfurt|12|3|24|40
Salchichas frescas|14|1|22|50
Paté de cerdo|13|4|28
Torreznos|30|0.5|50
Lubina|18|0|3.5
Trucha|19.5|0|5
Lenguado|17|0|1.5
Gallo|17|0|1.3
Rape|16|0|0.6
Rodaballo|16|0|3
Emperador|18|0|6.5
Caballa|19|0|14
Boquerones frescos|20|0|5
Boquerones en vinagre|18|1|8
Anchoas en aceite|28|0|11|4
Sardinas frescas|20|0|8.5
Bonito fresco|22|0|6
Atún en aceite escurrido|26|0|11
Caballa en aceite|23|0|15
Bonito en aceite|27|0|10
Salmón ahumado|22|0.5|11
Bacalao desalado|18|0|0.7
Panga|15|0|2
Tilapia|20|0|1.7
Perca|18.5|0|0.9
Pulpo cocido|21|2|1.5
Sepia|16.5|0.8|0.9
Chipirones|15.5|2|1.4
Langostinos cocidos|21|0.5|1|12
Almejas|11|3|1
Berberechos al natural|11|3|1
Navajas|12|2|1
Vieiras|16|3|0.6
Cangrejo|18|0|1.1
Surimi|8|14|1.5|16
Gulas|9|12|6
Varitas de merluza|12|18|9|28
Calamares a la romana|11|18|11
Huevo cocido|12.6|1.1|10.6|55
Huevo frito|13.6|0.8|15|50
Yema de huevo|16|1.5|29|18
Tortilla francesa|11.5|0.8|13
Leche entera|3.2|4.7|3.6
Leche desnatada|3.4|4.9|0.2
Leche sin lactosa semidesnatada|3.2|4.7|1.6
Leche de cabra|3.4|4.5|4
Leche condensada|8|55|8.5
Leche en polvo desnatada|35|52|1
Batido de chocolate|3.3|11|1.7
Yogur natural|3.7|4.6|3.2|125
Yogur natural desnatado|4.3|5.5|0.1|125
Yogur griego natural|4.5|4.2|9.5|125
Yogur de sabores|3|13|2|125
Yogur líquido|2.8|12|1.5
Skyr natural|11|4|0.2
Kéfir|3.4|4.2|3.3
Cuajada|4.8|6|4.8|125
Flan de huevo|4.5|22|3.5|110
Natillas|3.5|18|3|125
Arroz con leche|3.2|21|3|130
Helado de vainilla|3.6|23|11
Helado de chocolate|4|27|11
Queso batido entero|7.5|3.5|3.5
Queso manchego curado|25|0.5|36
Queso semicurado|23|1|32
Queso tierno|21|1|27
Queso en lonchas|21|2|24|20
Queso havarti|21|1|31
Queso gouda|25|0.5|28
Queso edam|25|0.5|25
Queso emmental|28|0.5|29
Queso cheddar|25|1|33
Queso azul|20|1|30
Queso brie|20|0.5|28
Queso camembert|20|0.5|23
Queso de cabra en rulo|18|1.5|25
Queso de untar|6|4|23
Queso de untar light|8|5|11
Queso cottage|11|3|4
Queso provolone|26|2|27
Queso rallado|26|2|28
Quesitos|10|7|16|16
Mascarpone|4|4|42
Nata para cocinar|2.7|4|18
Nata para montar|2.1|3|35
Mantequilla|0.7|0.6|82
Margarina|0.2|0.5|70
Bebida de avena|1|6.7|1.5
Bebida de almendras sin azúcar|0.5|0.3|1.2
Bebida de arroz|0.2|10|1
Bebida de coco|0.2|2.7|0.9
Yogur de soja|4|2.5|2.3|125
Proteína de caseína|78|7|2
Gelatina sin azúcar|1.6|0.3|0|100
Barrita de proteínas|33|35|12|50
Hamburguesa vegetal|15|10|10|100
Heura|19|3|3
Falafel|13|32|18|20
Croquetas|7|24|14|30
Empanadilla de atún|8|32|16|40
Arroz basmati seco|8.5|78|0.9
Arroz blanco cocido|2.7|28|0.3
Arroz integral cocido|2.6|23|0.9
Arroz salvaje seco|14.7|72|1.1
Pasta cocida|5|27|0.9
Pasta integral cocida|5.5|25|1.1
Pasta de lentejas seca|25|50|2
Pasta fresca al huevo|11|52|3
Tortellini de carne|12|45|8
Ñoquis|4|34|0.5
Fideos de arroz secos|7|80|0.5
Noodles instantáneos|9|60|17
Cuscús cocido|3.8|23|0.2
Quinoa cocida|4.4|18.5|1.9
Bulgur seco|12|69|1.3
Trigo sarraceno|13|70|3.4
Mijo|11|70|4
Polenta|8|78|1
Cebada perlada|10|73|1.2
Harina de trigo|10|75|1
Harina integral|13|64|2.5
Harina de avena|13|62|7
Harina de maíz|7|77|2.5
Maicena|0.3|88|0.1
Pan rallado|12|72|3
Pan de barra|9|53|1.5
Pan de molde blanco|8|48|3.5|28
Pan de molde integral|9|41|3.5|28
Pan de centeno|8|45|1.5
Pan de espelta|10|46|2
Pan de pita|9|55|1.2|60
Pan de hamburguesa|9|49|5|60
Pan de perrito|9|50|4.5|50
Pan tostado|11|72|6|10
Biscotes integrales|13|63|6|10
Picos de pan|11|72|8
Regañás|10|66|14
Wrap integral|8.5|45|7|60
Copos de maíz|7|84|1
Muesli|10|62|8
Granola|10|60|18
Cereales de chocolate|7|75|5
Cereales integrales|10|69|2.5
Salvado de avena|17|50|7
Salvado de trigo|15.5|21|4.3
Tortitas de maíz|8|82|1.5|7
Galletas María|7|75|11|6
Galletas digestive|7|63|21|15
Galletas con chocolate|6|65|24|12
Galletas de avena|8|60|19|15
Magdalena|6|50|22|35
Bizcocho|6|52|18
Cruasán|8|45|21|60
Napolitana de chocolate|7|46|23|80
Donut|6|48|23|52
Churros|5|40|20
Palmera de hojaldre|6|50|30|90
Tarta de queso|6|25|22
Brownie|5|50|25
Tarta de manzana|3|34|11
Tortitas americanas|6.5|29|8|40
Torrijas|6|33|11|100
Turrón blando|14|40|33
Turrón duro|14|42|36
Polvorón|7|50|30|35
Mazapán|9|55|22|25
Roscón de Reyes|7|50|14
Patata cocida|1.8|18|0.1
Patata asada|2.5|21|0.1
Patatas fritas caseras|3.5|36|15
Patatas fritas de bolsa|6|50|34
Puré de patata|2|15|3
Boniato asado|2|19|0.2
Yuca|1.4|37|0.3
Remolacha cocida|1.7|8|0.2
Garbanzos cocidos|8|20|2.5
Lentejas cocidas|8.5|17|0.5
Alubias blancas cocidas|8|17|0.5
Alubias rojas cocidas|8.5|16|0.5
Alubias negras cocidas|8.8|16|0.5
Garbanzos secos|20|50|5.5
Lentejas secas|24|50|1.5
Habas|7|10|0.6
Altramuces|16|7|3
Soja seca|36|16|20
Coliflor|1.9|3|0.3
Repollo|1.3|4|0.1
Col lombarda|1.4|5|0.2
Coles de Bruselas|3.4|5.5|0.3
Kale|3.5|3|1
Acelga|1.8|2|0.2
Rúcula|2.6|2|0.7
Canónigos|2|1.5|0.4
Escarola|1.3|1.5|0.2
Endivia|1|2.5|0.1|100
Berros|2.3|1|0.1
Apio|0.7|1.5|0.2
Puerro|1.5|7|0.3
Ajo|6.4|28|0.5|4
Jengibre|1.8|16|0.8
Alcachofa|3|5|0.2|80
Calabaza|1|6|0.1
Nabo|0.9|5|0.1
Rábano|0.7|2|0.1
Hinojo|1.2|4|0.2
Setas|2.5|3|0.4
Pimiento rojo|1|5|0.3|160
Pimiento del piquillo|1|5|0.3|20
Tomate cherry|1|3.5|0.2|15
Tomate frito|1.3|8|3.5
Tomate seco|14|44|3
Maíz en lata|2.7|15|1.5
Palmitos|2.5|3|0.5
Pepinillos en vinagre|0.7|1.5|0.2
Chucrut|1|1|0.1
Menestra de verduras|2.5|6|0.3
Ensalada variada en bolsa|1.4|2|0.2
Gazpacho|0.8|4|2.5
Salmorejo|1.8|8|8
Crema de calabacín|1.2|4|2.5
Crema de calabaza|1|6|2
Caldo de pollo|0.7|0.3|0.3
Algas nori|35|10|2|3
Pera|0.4|12|0.1|170
Melocotón|0.9|9|0.2|150
Nectarina|1.1|9|0.3|140
Paraguayo|0.9|10|0.2|100
Albaricoque|1.4|9|0.4|45
Ciruela|0.7|10|0.3|60
Cerezas|1|13|0.2|8
Uvas|0.7|17|0.2|5
Sandía|0.6|7|0.2
Melón|0.8|8|0.2
Mango|0.8|14|0.4|200
Papaya|0.5|9|0.3
Mandarina|0.8|10|0.3|75
Pomelo|0.7|8|0.1|250
Limón|1.1|5|0.3|100
Granada|1.7|15|1.2|200
Higo|0.8|16|0.3|45
Caqui|0.6|16|0.2|180
Chirimoya|1.6|18|0.6|250
Níspero|0.4|10|0.2|25
Frambuesas|1.2|5.5|0.6
Moras|1.4|5|0.5
Frutos rojos congelados|1|7|0.4
Maracuyá|2.2|13|0.7|35
Lichis|0.8|15|0.4|12
Coco fresco|3.3|6|33
Pasas|3|76|0.5
Orejones|3.4|55|0.5|8
Ciruelas pasas|2.2|57|0.4|9
Higos secos|3.3|56|0.9|20
Compota de manzana|0.3|13|0.2
Macedonia de frutas|0.6|13|0.1
Piña en su jugo|0.4|13|0.1
Cacahuetes|26|12|49
Pistachos|20|18|45
Avellanas|15|7|61
Nueces de macadamia|8|5|76
Nueces de Brasil|14|4|67|5
Nueces pecanas|9|4|72
Piñones|14|9|68
Castañas|2.4|44|2.3|10
Pipas de girasol|21|11|51
Pipas de calabaza|30|5|49
Semillas de lino|18|2|42
Semillas de sésamo|18|10|50
Cóctel de frutos secos|19|25|45
Crema de almendras|21|7|56
Tahini|20|9|57
Aceite de girasol|0|0|100
Aceite de coco|0|0|100
Manteca de cerdo|0|0|99
Mayonesa|1|2|75
Mayonesa ligera|0.7|7|27
Kétchup|1.2|24|0.2
Mostaza|6|5|6
Alioli|1|3|70
Salsa barbacoa|0.8|38|0.4
Salsa César|2|4|45
Salsa brava|1|9|10
Salsa boloñesa|6|6|6
Salsa carbonara|4|5|14
Pesto|5|6|45
Guacamole|1.8|4|16
Vinagre|0|0.6|0
Vinagre balsámico|0.5|17|0
Azúcar|0|100|0
Azúcar moreno|0|97|0
Sirope de agave|0|76|0
Sirope de arce|0|67|0
Mermelada|0.4|60|0.1
Mermelada sin azúcar añadido|0.5|32|0.2
Cacao puro en polvo|21|14|14
Cacao soluble azucarado|5|78|2.5
Crema de cacao y avellanas|6|57|31
Chocolate con leche|7|57|31
Chocolate blanco|6|58|33
Chocolate negro 70 %|8|36|42
Bombones|6|52|33|12
Gominolas|5|78|0.2
Caramelos|0|96|0.2|5
Palomitas caseras|11|62|15
Palomitas de microondas|9|50|24
Nachos|7|60|24
Gusanitos|7|62|22
Tortilla de patatas|5.5|13|11
Tortilla de patatas con cebolla|5|13|11
Paella de marisco|7|22|5
Paella de pollo|8|22|6
Lentejas con chorizo|7|12|5
Cocido madrileño|9|10|8
Fabada asturiana|8|12|9
Macarrones con tomate|5|24|4
Macarrones con chorizo|7|22|8
Espaguetis a la boloñesa|7|18|5
Espaguetis carbonara|8|21|11
Lasaña de carne|7.5|13|8
Canelones de carne|7|13|8
Pizza margarita|10|30|8
Pizza de jamón y queso|12|28|9
Pizza barbacoa|11|30|10
Pizza cuatro quesos|12|28|13
Ensaladilla rusa|3|9|12
Ensalada César|8|6|12
Ensalada de pasta|5|20|7
Pisto|1.5|5|5
Sándwich mixto|13|27|12|130
Bocadillo de jamón|15|38|7
Hamburguesa completa|13|23|13|220
Perrito caliente|10|22|15|150
Kebab de pollo|12|19|9|350
Burrito de carne|9|23|8|250
Tacos de carne|10|17|11|90
Sushi maki|5|28|3|30
Sushi nigiri|8|26|2|35
Arroz tres delicias|5|25|5
Rollito de primavera|5|25|10|70
Pollo al curry|13|5|8
Pollo teriyaki|17|10|5
Poke de salmón|8|17|6
Empanada gallega|8|30|15
Quiche|9|18|19
Café solo|0.1|0|0
Café con leche|1.8|2.7|1
Café con leche desnatada|1.8|2.7|0.1
Té sin azúcar|0|0.2|0
Infusión|0|0.2|0
Agua|0|0|0
Horchata|0.6|12|2.3
Chocolate a la taza|3.5|17|4
Zumo de naranja|0.7|10|0.2
Zumo de manzana|0.1|11|0.1
Zumo de piña|0.4|12|0.1
Zumo de tomate|0.8|3.5|0.1
Agua de coco|0.3|4|0.1
Refresco de cola|0|10.6|0|330
Refresco de cola sin azúcar|0|0|0|330
Refresco de naranja|0|8|0|330
Refresco de limón|0|8|0|330
Tónica|0|8|0|200
Bebida isotónica|0|6|0|500
Bebida energética|0|11|0|250
Bebida energética sin azúcar|0|0.5|0|250
Cerveza|0.4|3.5|0|330|43
Cerveza sin alcohol|0.4|5|0|330|22
Cerveza con limón|0.2|7|0|330|42
Vino tinto|0.1|0.5|0|150|80
Vino blanco|0.1|1|0|150|77
Vino rosado|0.1|1|0|150|75
Tinto de verano|0|7|0|330|50
Sangría|0.1|10|0|200|85
Cava|0.2|1.5|0|120|76
Sidra|0|3|0|200|45
Vermut|0|15|0|80|145
Ginebra|0|0|0|40|245
Ron|0|0|0|40|235
Whisky|0|0|0|40|245
Vodka|0|0|0|40|235`;
  const lista = LISTA.trim().split('\n').map(line => {
    const [n, p, c, f, unit, k] = line.split('|');
    return {n, m:{k: k ? +k : 4*p + 4*c + 9*f, p:+p, c:+c, f:+f}, food:true, unit:+unit || undefined};
  });

  // Cadena: [clave, nombre, tiendas tal y como aparecen en Open Food Facts, marcas propias]
  const SUPERS = [
    ['mercadona', 'Mercadona', ['mercadona', 'Mercadona', 'MERCADONA'], ['hacendado']],
    ['carrefour', 'Carrefour', ['carrefour', 'Carrefour', 'CARREFOUR'], ['carrefour']],
    ['lidl', 'Lidl', ['lidl', 'Lidl', 'LIDL'], ['milbona']],
    ['dia', 'Dia', ['dia', 'Dia', 'DIA'], ['dia']],
    ['aldi', 'Aldi', ['aldi', 'Aldi', 'ALDI'], []],
    ['alcampo', 'Alcampo', ['alcampo', 'Alcampo', 'ALCAMPO'], ['alcampo', 'auchan']],
    ['eroski', 'Eroski', ['eroski', 'Eroski', 'EROSKI'], ['eroski']],
    ['consum', 'Consum', ['consum', 'Consum', 'CONSUM'], ['consum']],
    ['corteingles', 'El Corte Inglés', ['el-corte-ingles', 'El Corte Inglés', 'El Corte Ingles', 'hipercor', 'Hipercor'], ['el-corte-ingles']],
    ['spar', 'Spar', ['spar', 'Spar', 'SPAR'], ['spar']],
    ['bonpreu', 'Bonpreu', ['bonpreu', 'Bonpreu'], ['bonpreu']],
    ['ahorramas', 'Ahorramas', ['ahorramas', 'Ahorramas', 'ahorramás', 'Ahorramás'], ['alipende']],
  ];
  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // El buscador distingue tildes: «atun» también debe encontrar «atún».
  let accents = null;
  function forms(word) {
    if (!accents) {
      accents = new Map();
      const names = [...lista.map(x => x.n), ...(typeof Recetas === 'undefined' ? [] : Object.values(Recetas.FOODS).map(x => x[0]))];
      for (const w of names.join(' ').toLowerCase().split(/[^\p{L}]+/u)) if (w && plain(w) !== w) accents.set(plain(w), w);
    }
    const base = plain(word), all = new Set([word, base]);
    for (const [bare, full] of accents) if (bare === base || (base.length > 2 && bare.startsWith(base))) all.add(full.slice(0, bare === base ? full.length : base.length));
    return [...all].flatMap(w => w.length > 2 ? [w, w + '*'] : [w]);
  }
  function consulta(text, key) {
    const words = text.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 6);
    const parts = words.map(w => `(${forms(w).join(' OR ')})`);
    const shop = SUPERS.find(x => x[0] === key);
    if (shop) parts.push(`(${[...shop[2].map(x => `stores:"${x}"`), ...shop[3].map(x => `brands:"xx:${x}"`)].join(' OR ')})`);
    parts.push('countries:"en:spain"');
    return parts.join(' AND ');
  }

  // Marcas blancas: el Carrefour «Discount» que alguien etiquetó en Dia no se vende en Dia.
  const PROPIAS = {
    mercadona:'hacendado|mercadona|bosque verde', carrefour:'carrefour', dia:'dia', eroski:'eroski', consum:'consum', spar:'spar', bonpreu:'bonpreu',
    lidl:'lidl|milbona|combino|vemondo|solevita|freeway|freshona|belbake|alesto|crownfield|sondey|snack day|mcennedy|italiamo|realvalle|dulano|kania|lord nelson|bellarom|gelatelli|baresa|chef select|saguaro|vitasia|fin carre|pilos',
    aldi:'aldi|milsani|gutbio|gut bio|knusperone', alcampo:'alcampo|auchan', corteingles:'el corte ingles|hipercor|supercor', ahorramas:'alipende|ahorramas',
  };
  const PROPIA = Object.entries(PROPIAS).map(([key, names]) => [key, new RegExp(`(^|[^a-z0-9])(${names})(?![a-z0-9])`)]);
  function ajena(brands, key) {
    const text = plain([].concat(brands || []).join(' , ')).replace(/\b[a-z]{2}:/g, ' ').replace(/-/g, ' ');
    const owners = PROPIA.filter(([, re]) => re.test(text)).map(x => x[0]);
    return owners.length > 0 && !owners.includes(key);
  }

  const NAMED = {amp:'&', quot:'"', apos:"'", lt:'<', gt:'>', nbsp:' '};
  const clean = s => String(s || '').replace(/&(?:#(\d{1,6})|(amp|quot|apos|lt|gt|nbsp));/g, (_, d, n) => d ? String.fromCharCode(+d) : NAMED[n]).replace(/\s+/g, ' ').trim();
  const sentence = s => { const t = s === s.toUpperCase() ? s.toLowerCase() : s; return t.charAt(0).toUpperCase() + t.slice(1); };
  const cut = (t, max) => t.length <= max ? t : t.slice(0, max + 1).replace(/[\s,(·-]+\S*$/u, '').slice(0, max);
  // Mejor la marca que se lee en el envase que la razón social del fabricante.
  function marca(brands) {
    const list = [].concat(brands || []).map(b => clean(b).replace(/^\w\w:/, '').replace(/\s*\(.*$/, '').replace(/-/g, ' ').trim()).filter(b => b.length > 1);
    const company = b => /\b(s\.?\s?[al]\.?(\s?u\.?)?|s\.?a\.?\/n\.?v\.?|gmbh|kg|b\.?v\.?|ltd|spa|s\.p\.a|inc|sas|nv|oy|ab|ag|france|belux|services?|alimentacion|distribucion|supermercados?)(?=\s|$|\.|,)/i.test(plain(b)) ? 2 : SUPERS.some(x => plain(x[1]) === plain(b)) ? 1 : 0;
    const best = list.map((b, i) => [company(b), i, b]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
    return best && best[0] < 2 && best[2].length <= 24 ? best[2].toLowerCase().replace(/(^|\s)\p{L}/gu, x => x.toUpperCase()) : '';
  }
  // Los datos los escribe la comunidad: fuera los incompletos y los que no cuadran.
  function producto(hit) {
    const own = clean(hit.product_name_es);
    let n = own || clean(hit.product_name);
    if (n.length < 3 || !/\p{Script=Latin}{2}/u.test(n)) return null;
    const v = key => { const x = hit.nutriments?.[key]; return x === null || x === undefined || x === '' ? NaN : +x; };
    const p = v('proteins_100g'), c = v('carbohydrates_100g'), f = v('fat_100g');
    if (![p, c, f].every(x => x >= 0 && x <= 100) || p + c + f > 105) return null;
    const sum = 4*p + 4*c + 9*f, raw = v('energy-kcal_100g'), k = Number.isNaN(raw) ? sum : raw;
    if (!(k >= 0 && k <= 910) || Math.abs(k - sum) > Math.max(40, sum * .2)) return null;
    n = cut(sentence(n), 60);
    const brand = marca(hit.brands);
    const id = plain(n) + [k, p, c, f].map(x => Math.round(x));
    if (brand && !plain(n).replace(/[^a-z0-9]/g, '').includes(plain(brand).replace(/[^a-z0-9]/g, ''))) n += `, ${brand}`;
    return {n, m:{k, p, c, f}, food:true, id, es:!!own || hit.lang === 'es'};
  }

  const cache = new Map();
  async function pagina(text, key, page, signal) {
    const params = new URLSearchParams({q:consulta(text, key), langs:'es', page_size:'50', page:String(page), sort_by:'-unique_scans_n', fields:'product_name,product_name_es,lang,brands,nutriments'});
    const url = `https://search.openfoodfacts.org/search?${params}`;
    if (cache.has(url)) return cache.get(url);
    const r = await fetch(url, {signal, credentials:'omit', referrerPolicy:'no-referrer'});
    if (!r.ok) throw new Error(`Open Food Facts ${r.status}`);
    const d = await r.json();
    if (!Array.isArray(d.hits)) throw new Error('Respuesta no válida');
    const out = {items:d.hits.filter(h => !key || !ajena(h.brands, key)).map(producto).filter(Boolean), more:page < Math.min(d.page_count || 1, 40)};
    if (cache.size > 60) cache.clear();
    cache.set(url, out);
    return out;
  }
  // Devuelve {items, next}: next es la página siguiente, o 0 si no hay más.
  async function buscar(text, key, page = 1, signal) {
    const items = [], words = plain(text).split(/\s+/).filter(Boolean);
    let more = true;
    for (let tries = 0; more && tries < 3 && items.length < 12; tries++, page++) {
      const d = await pagina(text, key, page, signal);
      for (const x of d.items) if ((x.es || words.length) && !items.some(y => y.id === x.id)) items.push(x);
      more = d.more;
    }
    // Primero los que llevan la búsqueda en el nombre; el orden de popularidad se conserva.
    const rank = x => {
      const n = plain(x.n), parts = n.split(/[^a-z0-9ñ]+/);
      if (!words.every(w => n.includes(w))) return 9;
      return (words.every(w => parts.some(p => p === w || p === w + 's' || p + 's' === w)) ? 0 : 3) + (n.startsWith(words[0] || '') ? 0 : 1) + (x.es ? 0 : 1);
    };
    return {items:items.sort((a, b) => rank(a) - rank(b)), next:more ? page : 0};
  }
  return {lista, SUPERS, buscar, consulta, producto, ajena};
})();
if (typeof module !== 'undefined') module.exports = Alimentos;
