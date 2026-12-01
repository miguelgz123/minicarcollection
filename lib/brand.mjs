// Marca del coche real, deducida del nombre del modelo ('67 Camaro → Chevrolet).
// El catálogo no trae este dato. Los diseños propios de Hot Wheels (Bone Shaker, Twin Mill…) no tienen marca.

const B = (name, ...words) => [name, new RegExp(`(^|[^a-z0-9])(${words.join('|')})([^a-z0-9]|$)`, 'i')];

// El orden importa: las marcas van antes que los modelos sueltos que podrían solaparse.
const BRANDS = [
  B('Porsche', 'porsche', 'p-911', 'carrera gt', '911 gt3', '356', '917k?', '935', '959', '962'),
  B('Ferrari', 'ferrari', 'testarossa', 'enzo', 'laferrari', '458 italia', '599', 'f40', 'f50', '308 gtb?', '250 gto'),
  B('Lamborghini', 'lamborghini', 'countach', 'murci[ée]lago', 'gallardo', 'aventador', 'hurac[áa]n', 'diablo', 'miura', 'revent[óo]n', 'sesto elemento', 'urus'),
  B('McLaren', 'mclaren'),
  B('Aston Martin', 'aston martin'),
  B('Bugatti', 'bugatti', 'veyron', 'chiron'),
  B('Pagani', 'pagani', 'zonda', 'huayra'),
  B('Koenigsegg', 'koenigsegg'),
  B('Maserati', 'maserati'),
  B('Alfa Romeo', 'alfa romeo', 'alfa'),
  B('Lancia', 'lancia'),
  B('Fiat', 'fiat', 'abarth'),
  B('Lotus', 'lotus'),
  B('Jaguar', 'jaguar', 'e-type', 'xj220'),
  B('Bentley', 'bentley'),
  B('Rolls-Royce', 'rolls[- ]royce'),
  B('Land Rover', 'land rover', 'range rover', 'defender'),
  B('Mini', 'mini cooper', 'morris mini', 'austin mini', 'mini countryman', 'mini jcw'),
  B('BMW', 'bmw'),
  B('Mercedes-Benz', 'mercedes([- ]benz)?', 'mercedes-amg', 'unimog', '300 ?sl'),
  B('Audi', 'audi'),
  B('Volkswagen', 'volkswagen', 'vw', 'beetle', 'kombi', 'karmann ghia', 'golf', 'scirocco', 'baja bug', 'drag bus'),
  B('Renault', 'renault', 'alpine'),
  B('Peugeot', 'peugeot'),
  B('Citroën', 'citro[ëe]n'),
  B('Volvo', 'volvo'),
  B('Nissan', 'nissan', 'skyline', 'fairlady', 'silvia', '(180|240|300|350|370)[sz]x?', 'gt-r'),
  B('Datsun', 'datsun', '240z', '510'),
  B('Toyota', 'toyota', 'supra', 'ae[- ]?86', 'land cruiser', '2000 ?gt', 'celica', 'mr2', 'tacoma', 'tundra'),
  B('Honda', 'honda', 'civic', 's2000', 'nsx', 'cr-?x', 'integra'),
  B('Acura', 'acura'),
  B('Mazda', 'mazda', 'rx-?[378]', 'miata', 'mx-5', 'repu'),
  B('Subaru', 'subaru', 'impreza', 'wrx', 'brat'),
  B('Mitsubishi', 'mitsubishi', 'lancer', 'eclipse', 'pajero'),
  B('Lexus', 'lexus'),
  B('Suzuki', 'suzuki'),
  B('Hyundai', 'hyundai'),
  B('Kia', 'kia'),
  B('Tesla', 'tesla', 'cybertruck'),
  B('Shelby', 'shelby', 'cobra'),
  B('Ford', 'ford', 'mustang', 'bronco', 'thunderbird', 't-bird', 'f-?150', 'gt-?40', 'ranchero', 'falcon', 'fairlane', 'torino', 'escort', 'focus', 'fiesta', 'galaxie', 'model [at]', 'woody', 'crown victoria', 'maverick', 'taurus'),
  B('Chevrolet', 'chevrolet', 'chevy', 'corvette', 'camaro', 'chevelle', 'nova', 'impala', 'el camino', 'bel air', 'silverado', 'blazer', 'nomad', 'c10', 'monte carlo', 'vega', 'corvair', 'stingray', 'copo'),
  B('Pontiac', 'pontiac', 'gto', 'firebird', 'trans am', 'fiero', 'bonneville'),
  B('Dodge', 'dodge', 'challenger', 'charger', 'viper', 'dart', 'super bee', 'daytona', 'dodge ram', 'coronet'),
  B('Plymouth', 'plymouth', 'barracuda', "'?cuda", 'road ?runner', 'superbird', 'duster', 'gtx'),
  B('Buick', 'buick', 'riviera', 'grand national', 'regal'),
  B('Oldsmobile', 'oldsmobile', 'olds', 'cutlass', '442'),
  B('Cadillac', 'cadillac', 'escalade', 'eldorado'),
  B('GMC', 'gmc'),
  B('Lincoln', 'lincoln'),
  B('Mercury', 'mercury (cougar|comet|cyclone)', "[0-9]{2,4} mercury", 'cougar'),
  B('Chrysler', 'chrysler'),
  B('AMC', 'amc', 'javelin', 'gremlin', 'pacer'),
  B('Jeep', 'jeep', 'wrangler', 'gladiator'),
  B('Hummer', 'hummer', 'humvee'),
  B('DeLorean', 'delorean', 'dmc'),
  B('Studebaker', 'studebaker'),
  B('Willys', 'willys'),
  B('Kenworth', 'kenworth'),
  B('Peterbilt', 'peterbilt'),
  B('Ducati', 'ducati'),
  B('Harley-Davidson', 'harley'),
  B('Yamaha', 'yamaha'),
];

/** Marca real del coche o null si es un diseño propio o no se reconoce. */
export function brandOf(casting, name) {
  const s = `${casting ?? ''} ${name ?? ''}`;
  for (const [brand, re] of BRANDS) if (re.test(s)) return brand;
  return null;
}
