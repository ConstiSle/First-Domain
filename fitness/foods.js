// Richtwerte pro 100 g: Name | kcal | Protein | Kohlenhydrate | Fett | übliche Portion in g
const RAW = `Hähnchenbrust, gebraten|165|31|0|3.6|150
Hähnchenbrust, roh|110|23|0|1.5|180
Putenbrust, roh|107|24|0|1|180
Putenbrust-Aufschnitt|105|21|1.5|1.5|40
Rinderhack, roh|220|19|0|16|150
Tatar / Rinderhack mager, roh|125|21|0|4.5|150
Rindersteak, roh|130|22|0|4.5|200
Schweineschnitzel, roh|110|22|0|2|150
Schnitzel, paniert|240|18|15|12|180
Kochschinken|110|20|1|3|40
Salami|380|22|1|32|25
Bratwurst|290|13|1|26|120
Lachs, roh|205|20|0|14|150
Thunfisch in Wasser|110|25|0|1|120
Seelachs, roh|80|18|0|1|150
Fischstäbchen|205|12|19|9|150
Garnelen|90|20|0.5|1|120
Ei|145|12.5|0.7|10.5|60
Magerquark|67|12|4|0.2|250
Skyr natur|63|11|4|0.2|200
Griechischer Joghurt 10 %|130|6|4|10|150
Joghurt 1,5 %|50|4|5|1.5|150
Hüttenkäse|95|12.5|2.5|4|200
Milch 1,5 %|47|3.4|4.9|1.5|250
Milch 3,5 %|65|3.4|4.8|3.5|250
Haferdrink|45|1|7|1.3|250
Gouda|355|25|0|28|30
Mozzarella|250|18|1|19|125
Mozzarella light|165|20|1|9|125
Feta|265|16|1|22|50
Harzer Käse|125|29|0|0.7|100
Parmesan|400|35|0|29|15
Frischkäse|250|6|4|24|30
Butter|740|0.7|0.6|82|10
Olivenöl|885|0|0|100|10
Whey-Protein|390|78|7|6|30
Proteinriegel|360|33|33|12|50
Proteinpudding|75|10|7|1.5|200
Haferflocken|370|13.5|59|7|60
Müsli ohne Zucker|360|10|60|7|60
Reis, gekocht|130|2.7|28|0.3|200
Reis, roh|350|7|78|0.8|80
Nudeln, gekocht|155|5.5|30|1|250
Nudeln, roh|355|12.5|71|1.5|100
Kartoffeln, gekocht|73|2|15|0.1|250
Süßkartoffel|86|1.6|20|0.1|200
Pommes|290|3.5|37|14|150
Couscous, gekocht|125|4|24|0.6|200
Vollkornbrot|215|7|39|1.5|50
Toastbrot|260|8|48|3.5|25
Brötchen|275|9|55|1.5|60
Brezel|300|9|58|3|85
Wrap / Tortilla|310|8|51|7.5|62
Reiswaffel|385|8|81|3|8
Linsen, gekocht|115|9|17|0.5|200
Kichererbsen, Dose|125|7|18|2.5|130
Kidneybohnen, Dose|105|8|15|0.6|130
Tofu natur|135|15|2|8|150
Edamame|120|12|7|5|100
Hummus|270|7|12|21|50
Mandeln|600|21|6|52|30
Walnüsse|680|15|7|65|30
Erdnüsse|590|26|12|49|30
Erdnussmus|610|27|12|50|20
Studentenfutter|480|13|38|30|40
Avocado|160|2|3|15|100
Banane|93|1|21|0.2|120
Apfel|54|0.3|12|0.2|150
Orange|47|1|9|0.2|150
Beeren, gemischt|45|1|7|0.4|125
Weintrauben|70|0.7|16|0.2|125
Brokkoli|34|3|3|0.4|200
Paprika|30|1|5|0.3|150
Tomate|18|1|3|0.2|100
Gurke|12|0.6|2|0.1|150
Karotte|38|0.9|7|0.2|100
Spinat|20|2.8|1|0.4|150
Blattsalat|14|1.3|1.5|0.2|80
Champignons|22|3|1|0.3|100
Mais, Dose|85|3|15|1.3|100
Tomatensoße|50|1.5|7|1.5|150
Ketchup|105|1.2|24|0.1|20
Mayonnaise|720|1|2|79|15
Honig|320|0.3|80|0|15
Marmelade|250|0.4|60|0.2|20
Nuss-Nougat-Creme|540|6|57|31|20
Schokolade, Vollmilch|535|7|58|31|25
Schokolade, zartbitter|520|7|45|34|25
Gummibärchen|340|6.5|77|0.2|50
Chips|535|6|50|34|50
Vanilleeis|205|3.5|24|11|75
Döner im Brot|215|12|20|9.5|380
Pizza Margherita|240|10|30|8.5|350
Pizza Salami|265|11|29|12|350
Cheeseburger|255|13|26|11|120
Currywurst mit Pommes|240|7|21|14.5|400
Lasagne|135|7|12|6.5|400
Bolognese mit Nudeln|140|7.5|17|4.5|400
Sushi|145|5.5|25|2.5|250
Cola|42|0|10.6|0|330
Apfelschorle|26|0|6.3|0|500
Orangensaft|45|0.7|10|0.2|200
Bier|43|0.5|3|0|500
Bier, alkoholfrei|25|0.4|5.3|0|500
Wein, trocken|75|0.1|1.5|0|200
Cappuccino|40|2.2|3.3|2|200
Latte macchiato|50|2.8|4|2.6|300`;

export const FOODS = RAW.split('\n').map((l) => {
  const [name, ...v] = l.split('|');
  const [kcal, p, c, f, g] = v.map(Number);
  return { name, kcal, p, c, f, g };
});

// Übungen: Name | Art (bar = Langhantel, bw = Körpergewicht plus Zusatz) | Wdh. von | bis | Steigerung in kg
export const EXERCISES = `Kniebeugen|bar|6|10|5
Bankdrücken|bar|6|10|2.5
Rumänisches Kreuzheben|bar|8|10|5
Kreuzheben|bar|5|8|5
Langhantelrudern|bar|8|10|2.5
Schulterdrücken Langhantel|bar|6|10|2.5
Schrägbankdrücken Langhantel|bar|6|10|2.5
Hip Thrust|bar|8|12|5
Schrägbankdrücken Kurzhantel||8|12|2
Schulterdrücken Kurzhantel||8|12|2
Kurzhantelrudern||8|12|2
Ausfallschritte||10|12|2
Bulgarian Split Squats||8|12|2
Beinpresse||8|12|5
Beinstrecker||10|15|2.5
Beinbeuger||10|15|2.5
Wadenheben||12|15|5
Latzug||8|12|2.5
Rudern am Kabel||8|12|2.5
Brustpresse Maschine||8|12|2.5
Butterfly-Maschine||10|15|2.5
Reverse Butterfly||12|15|2.5
Low Rows||8|12|2.5
Seitheben||12|20|1
Face Pulls||12|15|2.5
Bizeps-Curls||8|12|1
Hammer-Curls||8|12|1
Trizeps Pushdowns||10|15|2.5
Overhead-Trizeps||10|15|2.5
Crunches am Kabel||10|15|2.5
Klimmzüge|bw|6|10|2.5
Dips|bw|6|10|2.5
Liegestütze|bw|8|20|2.5
Beinheben hängend|bw|8|15|1`.split('\n').map((l) => {
  const [n, kind, lo, hi, step] = l.split('|');
  return { n, kind, lo: +lo, hi: +hi, step: +step };
});

// Pausen in Sekunden: schwere Übungen 2 bis 3 Minuten, Isolationsübungen 60 bis 90 Sekunden
export const defaultPlans = () => {
  const ex = (n, sets, rest = 75, note = '') => ({ ...EXERCISES.find((e) => e.n === n), sets, rest, note });
  return [
    { id: 'mo', day: 1, name: 'Brust & Rücken', note: '', ex: [ex('Dips', 3, 150, 'brustbetont'), ex('Klimmzüge', 3, 150), ex('Butterfly-Maschine', 3), ex('Low Rows', 3, 150, 'Brustpolster, Ellenbogen nach außen'), ex('Seitheben', 3), ex('Trizeps Pushdowns', 2)] },
    { id: 'mi', day: 3, name: 'Beine, Schultern & Bizeps', note: '', ex: [ex('Kniebeugen', 3, 150), ex('Bizeps-Curls', 3), ex('Beinbeuger', 3, 75, 'Maschine'), ex('Seitheben', 3), ex('Reverse Butterfly', 3), ex('Wadenheben', 3)] },
    { id: 'fr', day: 5, name: 'Brust & Arme', note: 'Wenn die Zeit knapp ist, streich zuerst das Seitheben.', ex: [ex('Dips', 3, 150, 'brustbetont'), ex('Klimmzüge', 3, 150), ex('Hammer-Curls', 3), ex('Butterfly-Maschine', 3), ex('Low Rows', 2, 150, 'oberer Rücken'), ex('Beinstrecker', 3), ex('Overhead-Trizeps', 3), ex('Seitheben', 2)] },
  ];
};

const OLD = ['Ganzkörper A:Kniebeuge,Bankdrücken,Rudern am Kabel,Seitheben,Bizepscurls,Crunches am Kabel',
  'Ganzkörper B:Rumänisches Kreuzheben,Schulterdrücken Kurzhantel,Latzug,Ausfallschritte,Trizepsdrücken am Kabel,Wadenheben',
  'Ganzkörper C:Beinpresse,Schrägbankdrücken Kurzhantel,Klimmzüge,Beinbeuger,Face Pulls,Beinheben hängend'].join('|');
/** Ersetzt die Vorlagen der ersten Fassung, aber nur wenn sie nie geändert wurden */
export const upgradePlans = (plans) => (plans.map((p) => `${p.name}:${p.ex.map((e) => e.n)}`).join('|') === OLD ? defaultPlans() : plans);
