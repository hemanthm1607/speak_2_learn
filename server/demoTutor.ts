import {
  detectRequestedLanguageInText,
  findLanguageByCode,
  type DifficultyLevel,
  type ExplanationLength,
  type LanguageDefinition,
  type ResponseFormat,
  type SubjectId,
  type TeachingStyle,
  type TutorModeContext,
  type TutorPersonality,
} from './languages.ts';

export interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface TutorRequestInput {
  message: string;
  explanationLanguage: string;
  learningLanguage: string | null;
  subject: SubjectId;
  history: HistoryTurn[];
  personality?: TutorPersonality;
  teachingStyle?: TeachingStyle;
  explanationLength?: ExplanationLength;
  difficulty?: DifficultyLevel;
  responseFormat?: ResponseFormat;
  modeContext?: TutorModeContext;
  sessionFocus?: string;
  preferredMode?: 'live' | 'demo';
}

export interface TutorReplyResult {
  reply: string;
  mode: 'live' | 'demo';
  model: string;
  responseLanguage: string;
  detectedTopic: string | null;
  suggestedFollowUps: string[];
  notice?: string;
}

interface ConceptEntry {
  id: string;
  title: string;
  subject: SubjectId;
  keywords: string[];
  explanations: Record<string, string>;
  simpleAnalogies: Record<string, string>;
  examples: Record<string, string>;
  quizQuestion: Record<string, string>;
  nextTopics: Record<string, string[]>;
}

const CONCEPTS: readonly ConceptEntry[] = [
  {
    id: 'gravity',
    title: 'Gravity',
    subject: 'physics',
    keywords: ['gravity', 'gravitational', 'gravitation', 'falling', 'orbit', 'ஈர்ப்பு', 'गुरुत्वाकर्षण', 'gravedad', 'gravité'],
    explanations: {
      en: 'Gravity is an invisible force of attraction between any two objects that have mass. Because Earth has a huge amount of mass, it pulls everything toward its center, keeping our feet on the ground and keeping the Moon in orbit.',
      ta: 'ஈர்ப்பு விசை (Gravity) என்பது நிறை கொண்ட எந்த இரண்டு பொருட்களுக்கும் இடையே செயல்படும் கண்ணுக்குத் தெரியாத ஈர்ப்பு சக்தியாகும். பூமிக்கு மிகப் பெரிய நிறை இருப்பதால், அது நம்மையும் நம்மைச் சுற்றியுள்ள பொருட்களையும் அதன் மையத்தை நோக்கி இழுக்கிறது. இதனால் தான் நாம் தரையில் நிற்க முடிகிறது, நிலவும் பூமியைச் சுற்றி வருகிறது.',
      hi: 'गुरुत्वाकर्षण (Gravity) द्रव्यमान वाली किसी भी दो वस्तुओं के बीच लगने वाला एक अदृश्य आकर्षण बल है। पृथ्वी का द्रव्यमान बहुत अधिक होने के कारण यह हर चीज़ को अपने केंद्र की ओर खींचती है। इसी वजह से हम ज़मीन पर टिके रहते हैं और चंद्रमा पृथ्वी के चारों ओर घूमता है।',
      es: 'La gravedad es una fuerza invisible de atracción entre dos objetos con masa. Como la Tierra tiene muchísima masa, atrae todo hacia su centro, manteniendo nuestros pies en el suelo y a la Luna en órbita.',
      fr: 'La gravité est une force invisible d’attraction entre deux objets ayant une masse. Comme la Terre a une masse immense, elle attire tout vers son centre et maintient la Lune en orbite.',
      de: 'Schwerkraft (Gravitation) ist eine unsichtbare Anziehungskraft zwischen zwei Objekten mit Masse. Da die Erde eine riesige Masse hat, zieht sie alles zu ihrem Zentrum hin.',
      ja: '重力（Gravity）とは、質量を持つすべての物体の間に働く目に見えない引き合う力です。地球の大きな質量が人や物を中心に向かって引きつけ、月も地球の周りを回り続けています。',
      ar: 'الجاذبية هي قوة جذب غير مرئية بين أي جسمين لهما كتلة. وبسبب الكتلة الهائلة للأرض، فإنها تجذب كل شيء نحو مركزها وتبقي القمر يدور حولها.',
    },
    simpleAnalogies: {
      en: 'Think of gravity like an invisible rubber band connecting everything to the center of Earth. When you jump up, that rubber band gently pulls you right back down.',
      ta: 'ஈர்ப்பு விசையை ஒரு கண்ணுக்குத் தெரியாத ரப்பர் பேண்ட் போல நினைத்துப் பாருங்கள். நீங்கள் மேலே குதிக்கும்போது, பூமி அந்த ரப்பர் பேண்ட் போல உங்களை மெதுவாகக் கீழே இழுக்கிறது.',
      hi: 'गुरुत्वाकर्षण को एक अदृश्य रबर बैंड की तरह समझें जो हर चीज़ को धरती से जोड़े रखता है। जब आप ऊपर कूदते हैं, तो यही खिंचाव आपको वापस नीचे ले आता है।',
      es: 'Imagina la gravedad como una banda elástica invisible que une todo al centro de la Tierra. Cuando saltas, te vuelve a traer suavemente al suelo.',
      fr: 'Imagine la gravité comme un élastique invisible qui relie tout au centre de la Terre.',
      de: 'Stell dir die Schwerkraft wie ein unsichtbares Gummiband zum Erdmittelpunkt vor.',
      ja: '重力は、地球の中心と私たちをつなぐ目に見えないゴムひものようなものです。',
      ar: 'تخيل الجاذبية كأنها شريط مطاطي غير مرئي يربط كل شيء بمركز الأرض؛ عندما تقفز للأعلى، يعيدك بلطف إلى الأرض.',
    },
    examples: {
      en: 'Drop a ball from your hand and watch it fall straight to the floor, or notice how water always flows downhill in a river. Even ocean tides happen because the Moon’s gravity pulls gently on Earth’s water.',
      ta: 'ஒரு பந்தை மேலே தூக்கிப் போட்டால் அது தானாகக் கீழே விழுவதும், ஆற்று நீர் எப்போதும் மேட்டிலிருந்து பள்ளத்தை நோக்கி ஓடுவதும் ஈர்ப்பு விசைக்கான அன்றாட உதாரணங்கள். கடலில் அலை ஏற்ற இறக்கங்கள் ஏற்படுவதற்கும் நிலவின் ஈர்ப்பு விசையே காரணம்.',
      hi: 'हाथ से गेंद छोड़ने पर उसका ज़मीन पर गिरना और नदी का पानी ढलान की ओर बहना गुरुत्वाकर्षण के उदाहरण हैं। समुद्र में ज्वार-भाटा भी चंद्रमा के गुरुत्वाकर्षण से आता है।',
      es: 'Si sueltas una pelota cae directo al suelo, el agua corre cuesta abajo y las mareas ocurren por la gravedad de la Luna.',
      fr: 'Si tu lâches une balle, elle tombe au sol, et les marées des océans sont causées par la gravité de la Lune.',
      de: 'Ein losgelassener Ball fällt zu Boden, Flusswasser fließt bergab und Ebbe und Flut entstehen durch die Schwerkraft des Mondes.',
      ja: '手からボールを離すと床に落ちることや、川の水が低い方へ流れることが身近な例です。海の潮の満ち引きも月の重力によるものです。',
      ar: 'سقوط الكرة عند تركها من يدك وجريان الماء نحو الأسفل وظاهرة المد والجزر بسبب القمر كلها أمثلة يومية على الجاذبية.',
    },
    quizQuestion: {
      en: 'Quick check: Why does Earth pull you much more strongly than a basketball sitting next to you? Think about mass!',
      ta: 'சிறு கேள்வி: அருகில் உள்ள ஒரு பந்தை விட பூமி உங்களை ஏன் அதிகமாக ஈர்க்கிறது? நிறையை (mass) வைத்து யோசித்துப் பாருங்கள்!',
      hi: 'एक छोटा सवाल: पास रखी गेंद की तुलना में पृथ्वी आपको ज़्यादा ज़ोर से क्यों खींचती है? द्रव्यमान के बारे में सोचिए!',
      es: 'Pregunta rápida: ¿Por qué la Tierra te atrae mucho más fuerte que una pelota cercana?',
      fr: 'Petite question : pourquoi la Terre t’attire-t-elle beaucoup plus fort qu’un ballon posé à côté ?',
      de: 'Kurze Frage: Warum zieht die Erde dich viel stärker an als ein Basketball neben dir?',
      ja: 'クイズ：隣にあるバスケットボールより地球のほうがずっと強くあなたを引くのはなぜでしょう？',
      ar: 'سؤال سريع: لماذا تجذبك الأرض بقوة أكبر بكثير من كرة موضوعة بجانبك؟ فكر في الكتلة!',
    },
    nextTopics: {
      en: ['Newton’s Laws of Motion', 'Mass vs. Weight', 'How orbits work'],
      ta: ['நியூட்டனின் இயக்க விதிகள்', 'நிறை மற்றும் எடை வேறுபாடு', 'கோள்கள் சுற்றும் விதம்'],
      hi: ['न्यूटन के गति के नियम', 'द्रव्यमान और भार में अंतर', 'ग्रहों की कक्षा कैसे काम करती है'],
      es: ['Leyes de Newton', 'Masa vs. Peso', 'Cómo funcionan las órbitas'],
      fr: ['Les lois de Newton', 'Masse vs. Poids', 'Comment fonctionnent les orbites'],
      de: ['Newtons Bewegungsgesetze', 'Masse vs. Gewicht', 'Wie Umlaufbahnen funktionieren'],
      ja: ['ニュートンの運動法則', '質量と重さの違い', '軌道のしくみ'],
      ar: ['قوانين نيوتن للحركة', 'الفرق بين الكتلة والوزن', 'كيف تعمل المدارات'],
    },
  },
  {
    id: 'newton-laws',
    title: 'Newton’s Laws of Motion',
    subject: 'physics',
    keywords: [
      "newton's laws",
      'newtons laws',
      'newton law',
      'laws of motion',
      'newton',
      'inertia',
      'f=ma',
      'action and reaction',
      'நியூட்டன்',
      'நியூட்டனின்',
      'न्यूटन',
    ],
    explanations: {
      en: 'Newton’s Three Laws of Motion explain how forces move objects. First (Inertia): an object stays at rest or keeps moving straight unless a force pushes or pulls it. Second (F = m × a): heavier objects need more force to accelerate at the same rate. Third (Action–Reaction): every push creates an equal push in the opposite direction.',
      ta: 'நியூட்டனின் மூன்று இயக்க விதிகள் விசைகள் பொருட்களை எப்படி நகர்த்துகின்றன என்பதை விளக்குகின்றன. முதல் விதி (நிலைமம்): புற விசை செயல்படாத வரை ஒரு பொருள் ஓய்விலோ அல்லது நேர்க்கோட்டு இயக்கத்திலோ தொடர்ந்து இருக்கும். இரண்டாம் விதி (F = m × a): அதிக நிறை கொண்ட பொருளை நகர்த்த அதிக விசை தேவை. மூன்றாம் விதி: ஒவ்வொரு வினைக்கும் சமமான எதிர்வினை உண்டு.',
      hi: 'न्यूटन के गति के तीन नियम बताते हैं कि बल वस्तुओं को कैसे चलाते हैं। पहला नियम (जड़त्व): कोई वस्तु तब तक स्थिर या गति में रहती है जब तक उस पर बाहरी बल न लगे। दूसरा नियम (F = m × a): भारी वस्तु को तेज़ करने के लिए अधिक बल चाहिए। तीसरा नियम: हर क्रिया की बराबर और विपरीत प्रतिक्रिया होती है।',
      es: 'Las tres leyes de Newton explican el movimiento: 1) Inercia: un objeto mantiene su estado si no actúa una fuerza. 2) F = m × a: más masa requiere más fuerza para acelerar. 3) Acción y reacción: toda fuerza tiene una fuerza igual en sentido contrario.',
      fr: 'Les trois lois de Newton décrivent le mouvement : 1) Inertie : un objet garde son état sans force extérieure. 2) F = m × a : plus la masse est grande, plus il faut de force. 3) Action–réaction : à toute action correspond une réaction égale et opposée.',
      de: 'Newtons drei Gesetze erklären Bewegung: 1) Trägheit: Ohne äußere Kraft bleibt ein Körper in Ruhe oder gleichförmiger Bewegung. 2) F = m × a: Größere Masse braucht mehr Kraft. 3) Actio = Reactio: Jede Kraft erzeugt eine gleich große Gegenkraft.',
      ja: 'ニュートンの運動の三法則は、力と動きの関係を表します。第1法則（慣性）：力が働かなければ静止や等速運動を続けます。第2法則（F = m × a）：重い物体ほど加速に大きな力が必要です。第3法則（作用・反作用）：押すと必ず同じ大きさの力で押し返されます。',
      ar: 'تفسّر قوانين نيوتن الثلاثة الحركة: الأول (القصور الذاتي): يبقى الجسم ساكناً أو متحركاً ما لم تؤثر عليه قوة. الثاني (F = m × a): الأجسام الأثقل تحتاج قوة أكبر للتسارع. الثالث: لكل فعل رد فعل مساوٍ له في المقدار ومعاكس له في الاتجاه.',
    },
    simpleAnalogies: {
      en: 'Imagine pushing a shopping cart: it does not roll until you push it (1st law), a full cart is harder to push than an empty one (2nd law), and if you push off a wall while wearing roller skates, you roll backward (3rd law).',
      ta: 'ஒரு தள்ளுவண்டியை நினைத்துப் பாருங்கள்: நீங்கள் தள்ளும் வரை அது நகராது (முதல் விதி); நிரம்பிய வண்டியைத் தள்ள அதிக சக்தி தேவை (இரண்டாம் விதி); சுவரை அழுத்தித் தள்ளினால் நீங்கள் பின்னால் நகர்வீர்கள் (மூன்றாம் விதி).',
      hi: 'शॉपिंग कार्ट सोचिए: धक्का न देने तक वह नहीं चलती (पहला नियम), भरी कार्ट को चलाना कठिन है (दूसरा नियम), और दीवार को धक्का देने पर स्केट्स पर आप पीछे खिसकते हैं (तीसरा नियम)।',
      es: 'Piensa en un carrito de compras: no se mueve sin empujarlo (1.ª ley), lleno cuesta más acelerarlo (2.ª ley) y si empujas una pared con patines retrocedes (3.ª ley).',
      fr: 'Pense à un chariot : il ne bouge pas sans poussée (1re loi), plein il demande plus d’effort (2e loi), et en poussant un mur en patins tu recules (3e loi).',
      de: 'Ein Einkaufswagen rollt erst, wenn du ihn schiebst (1.), voll braucht er mehr Kraft (2.), und auf Skates drückst du dich von der Wand ab und rollst zurück (3.).',
      ja: '買い物カートを思い浮かべてください。押すまで動かず（第1）、荷物が多いほど力が必要で（第2）、スケート靴で壁を押すと自分が後ろへ進みます（第3）。',
      ar: 'تخيّل عربة تسوق: لا تتحرك حتى تدفعها (الأول)، وعندما تمتلئ تحتاج قوة أكبر (الثاني)، وعندما تدفع الجدار وأنت ترتدي الزلاجات تندفع للخلف (الثالث).',
    },
    examples: {
      en: 'When a bus brakes suddenly, you lean forward because of inertia (1st law). Kicking a soccer ball harder makes it accelerate faster (2nd law). A rocket launches upward by pushing hot exhaust gas downward (3rd law).',
      ta: 'பேருந்து திடீரென நின்றால் நாம் முன்னோக்கி சாய்வது முதல் விதி. கால்பந்தை வேகமாக உதைத்தால் வேகமாகப் போவது இரண்டாம் விதி. ராக்கெட் கீழே வாயுவைத் தள்ளி மேலே பறப்பது மூன்றாம் விதி.',
      hi: 'बस के अचानक ब्रेक लगाने पर आगे झुकना पहला नियम है, गेंद को ज़ोर से किक करना दूसरा, और रॉकेट का गैस नीचे धकेलकर ऊपर उड़ना तीसरा नियम है।',
      es: 'Al frenar un autobús te inclinas hacia adelante (1.ª), patear más fuerte acelera el balón (2.ª) y un cohete sube expulsando gases hacia abajo (3.ª).',
      fr: 'Dans un bus qui freine on part en avant (1re), frapper plus fort accélère le ballon (2e), et une fusée décolle en éjectant des gaz vers le bas (3e).',
      de: 'Beim Bremsen im Bus lehnst du dich vor (1.), kräftiger treten beschleunigt den Ball (2.), eine Rakete stößt Gas nach unten aus und steigt auf (3.).',
      ja: 'バスが急ブレーキをかけると体が前に倒れ（第1）、ボールを強く蹴るほど速く飛び（第2）、ロケットはガスを下へ噴射して上昇します（第3）。',
      ar: 'اندفاعك للأمام عند توقف الحافلة فجأة يوضح القانون الأول، وركل الكرة بقوة أكبر يوضح الثاني، وانطلاق الصاروخ للأعلى بدفع الغاز للأسفل يوضح الثالث.',
    },
    quizQuestion: {
      en: 'Quick check: When a rocket pushes exhaust gas downward and shoots upward, which of Newton’s three laws is at work?',
      ta: 'சிறு கேள்வி: ராக்கெட் கீழ்நோக்கி வாயுவை வெளியேற்றி மேல்நோக்கிப் பறப்பது நியூட்டனின் எந்த விதிக்கு எடுத்துக்காட்டு?',
      hi: 'छोटा सवाल: जब रॉकेट नीचे गैस छोड़ता है और ऊपर उड़ता है, तो यह न्यूटन का कौन-सा नियम है?',
      es: 'Pregunta rápida: Cuando un cohete expulsa gases hacia abajo y sube, ¿qué ley de Newton actúa?',
      fr: 'Petite question : Quand une fusée éjecte des gaz vers le bas pour monter, quelle loi de Newton agit ?',
      de: 'Kurze Frage: Welches Newtonsche Gesetz wirkt, wenn eine Rakete Gas nach unten ausstößt und abhebt?',
      ja: 'クイズ：ロケットがガスを下向きに出して上へ飛ぶのは、ニュートンの第何法則でしょう？',
      ar: 'سؤال سريع: عندما يدفع الصاروخ الغاز للأسفل وينطلق للأعلى، أي قانون من قوانين نيوتن يعمل هنا؟',
    },
    nextTopics: {
      en: ['Gravity', 'Friction and Air Resistance', 'Kinetic vs. Potential Energy'],
      ta: ['ஈர்ப்பு விசை', 'உராய்வு விசை', 'இயக்க ஆற்றல் மற்றும் நிலை ஆற்றல்'],
      hi: ['गुरुत्वाकर्षण', 'घर्षण बल', 'गतिज और स्थितिज ऊर्जा'],
      es: ['La gravedad', 'Fricción', 'Energía cinética y potencial'],
      fr: ['La gravité', 'Le frottement', 'Énergie cinétique et potentielle'],
      de: ['Schwerkraft', 'Reibung', 'Kinetische und potenzielle Energie'],
      ja: ['重力', '摩擦力', '運動エネルギーと位置エネルギー'],
      ar: ['الجاذبية', 'الاحتكاك', 'الطاقة الحركية والكامنة'],
    },
  },
  {
    id: 'physics-overview',
    title: 'Physics',
    subject: 'physics',
    keywords: ['physics', 'இயற்பியல்', 'भौतिकी', 'física', 'physique', 'physik', '物理', 'الفيزياء'],
    explanations: {
      en: 'Physics is the science of how matter, energy, space, and time interact across the universe. It explains everyday experiences—why objects fall (gravity), how cars speed up and stop (Newton’s laws), how light lets us see (optics), and how electricity powers our phones and homes.',
      ta: 'இயற்பியல் (Physics) என்பது பொருள், ஆற்றல், விசை, ஒளி, ஒலி மற்றும் மின்சாரம் ஆகியவை இயற்கையில் எவ்வாறு செயல்படுகின்றன என்பதை விளக்கும் அறிவியல் துறையாகும். பொருட்கள் கீழே விழுவது (ஈர்ப்பு விசை), வாகனங்கள் இயங்குவது (நியூட்டனின் விதிகள்), ஒளி மற்றும் மின்சாரம் ஆகிய அனைத்தையும் இயற்பியல் எளிதாகப் புரிய வைக்கிறது.',
      hi: 'भौतिकी (Physics) वह विज्ञान है जो बताता है कि पदार्थ, ऊर्जा, बल, प्रकाश और समय आपस में कैसे काम करते हैं। यह समझाता है कि चीज़ें नीचे क्यों गिरती हैं (गुरुत्वाकर्षण), गाड़ियाँ कैसे चलती हैं (न्यूटन के नियम), और बिजली हमारे उपकरण कैसे चलाती है।',
      es: 'La física estudia cómo interactúan la materia, la energía, el espacio y el tiempo. Explica desde por qué caen los objetos y cómo se mueven los vehículos hasta cómo funcionan la luz y la electricidad.',
      fr: 'La physique étudie les interactions entre la matière, l’énergie, l’espace et le temps. Elle explique la gravité, le mouvement, la lumière, le son et l’électricité du quotidien.',
      de: 'Physik erforscht, wie Materie, Energie, Raum und Zeit zusammenwirken—von Schwerkraft und Bewegung über Licht und Schall bis hin zu Elektrizität.',
      ja: '物理学（Physics）は、物質・エネルギー・力・光・電気など自然界のルールを解き明かす学問です。物が落ちる理由（重力）や乗り物の動き、スマホを動かす電気の仕組みを説明します。',
      ar: 'الفيزياء هي العلم الذي يدرس كيفية تفاعل المادة والطاقة والقوة والضوء والزمن في الكون. فهي تشرح الجاذبية وحركة الأجسام والضوء والكهرباء التي نستخدمها يومياً.',
    },
    simpleAnalogies: {
      en: 'Think of physics as the rulebook of the universe: once you learn a few core rules like gravity, motion, and energy, you can predict how almost anything around you will behave.',
      ta: 'இயற்பியலை பிரபஞ்சத்தின் விதிப் புத்தகம் (rulebook) போல நினைத்துப் பாருங்கள். ஈர்ப்பு விசை, இயக்கம், ஆற்றல் போன்ற சில அடிப்படை விதிகளை அறிந்தால், நம்மைச் சுற்றி நடக்கும் பெரும்பாலான நிகழ்வுகளைப் புரிந்துகொள்ளலாம்.',
      hi: 'भौतिकी को ब्रह्मांड की नियम-पुस्तिका समझिए—गति, बल और ऊर्जा के कुछ मूल नियम सीखते ही आसपास की हर घटना साफ समझ आने लगती है।',
      es: 'Imagina la física como el libro de reglas del universo: con unas pocas leyes clave puedes entender cómo funciona casi todo a tu alrededor.',
      fr: 'Imagine la physique comme le mode d’emploi de l’univers : quelques règles fondamentales suffisent à comprendre ce qui nous entoure.',
      de: 'Stell dir Physik wie das Regelbuch des Universums vor: Mit ein paar Grundregeln verstehst du fast alles um dich herum.',
      ja: '物理学は「自然界のルールブック」のようなものです。力やエネルギーの基本を知るだけで、身の回りの不思議がすっきり解けます。',
      ar: 'تخيّل الفيزياء كأنها كتاب قواعد الكون: بتعلّم بضعة قوانين أساسية مثل الحركة والطاقة، يمكنك فهم معظم ما يحدث حولك.',
    },
    examples: {
      en: 'Riding a bicycle uses balance and friction, boiling water uses heat energy, listening to music relies on sound waves, and GPS on your phone even uses Einstein’s relativity!',
      ta: 'மிதிவண்டி ஓட்டுவது உராய்வு மற்றும் சமநிலையைப் பயன்படுத்துகிறது, தண்ணீர் கொதிப்பது வெப்ப ஆற்றல், இசை கேட்பது ஒலி அலைகள், உங்கள் மொபைல் GPS கூட இயற்பியல் விதிகளின் அடிப்படையில் தான் செயல்படுகிறது!',
      hi: 'साइकिल चलाना घर्षण और संतुलन है, पानी उबालना ऊष्मा ऊर्जा है, संगीत ध्वनि तरंगें हैं, और आपके फ़ोन का GPS भी भौतिकी के नियमों से चलता है।',
      es: 'Andar en bicicleta usa fricción y equilibrio, hervir agua usa energía térmica, la música son ondas sonoras y el GPS usa relatividad.',
      fr: 'Faire du vélo repose sur l’équilibre et le frottement, la musique sur les ondes sonores, et le GPS sur la relativité.',
      de: 'Radfahren nutzt Reibung und Gleichgewicht, Musik besteht aus Schallwellen und GPS nutzt sogar die Relativitätstheorie.',
      ja: '自転車のバランス、お湯が沸く熱エネルギー、音楽を届ける音波、そしてスマホのGPSまですべて物理学の応用です。',
      ar: 'ركوب الدراجة يعتمد على التوازن والاحتكاك، وغلي الماء على الطاقة الحرارية، والموسيقى على الموجات الصوتية، وحتى GPS يعتمد على الفيزياء.',
    },
    quizQuestion: {
      en: 'Quick check: Which branch of physics would you start with first—Gravity, Newton’s Laws of Motion, or Light & Electricity?',
      ta: 'சிறு கேள்வி: இயற்பியலில் முதலில் எதைப் பற்றி ஆழமாகப் பார்க்க விரும்புகிறீர்கள்—ஈர்ப்பு விசை, நியூட்டனின் இயக்க விதிகள், அல்லது மின்சாரம்?',
      hi: 'छोटा सवाल: भौतिकी में आप सबसे पहले क्या समझना चाहेंगे—गुरुत्वाकर्षण, न्यूटन के नियम, या बिजली और प्रकाश?',
      es: 'Pregunta rápida: ¿Con qué tema de física te gustaría empezar: gravedad, leyes de Newton o electricidad?',
      fr: 'Petite question : Par quel thème de physique veux-tu commencer : la gravité, les lois de Newton ou l’électricité ?',
      de: 'Kurze Frage: Womit möchtest du in der Physik starten—Schwerkraft, Newtons Gesetze oder Elektrizität?',
      ja: '質問です：物理のどのテーマから始めましょうか？重力、ニュートンの法則、それとも光と電気？',
      ar: 'سؤال سريع: بأي موضوع في الفيزياء تود أن نبدأ: الجاذبية، قوانين نيوتن، أم الكهرباء والضوء؟',
    },
    nextTopics: {
      en: ['Explain gravity', 'Tell me about Newton’s laws', 'Why is the sky blue?'],
      ta: ['ஈர்ப்பு விசை என்றால் என்ன?', 'நியூட்டனின் இயக்க விதிகள்', 'வானம் ஏன் நீலமாக இருக்கிறது?'],
      hi: ['गुरुत्वाकर्षण क्या है?', 'न्यूटन के गति के नियम', 'आसमान नीला क्यों है?'],
      es: ['Explica la gravedad', 'Leyes de Newton', '¿Por qué es azul el cielo?'],
      fr: ['Explique la gravité', 'Les lois de Newton', 'Pourquoi le ciel est bleu ?'],
      de: ['Erkläre Schwerkraft', 'Newtons Gesetze', 'Warum ist der Himmel blau?'],
      ja: ['重力について教えて', 'ニュートンの法則', 'なぜ空は青いの？'],
      ar: ['اشرح الجاذبية', 'قوانين نيوتن للحركة', 'لماذا السماء زرقاء؟'],
    },
  },
  {
    id: 'photosynthesis',
    title: 'Photosynthesis',
    subject: 'biology',
    keywords: ['photosynthesis', 'chlorophyll', 'plants make food', 'sunlight', 'ஒளிச்சேர்க்கை', 'प्रकाश संश्लेषण', 'fotosíntesis', 'photosynthèse'],
    explanations: {
      en: 'Photosynthesis is the process green plants use to make their own food using sunlight. Plants take in water through their roots and carbon dioxide from the air, then use sunlight inside green leaves (chlorophyll) to turn them into glucose sugar for energy and release oxygen we breathe.',
      ta: 'ஒளிச்சேர்க்கை (Photosynthesis) என்பது பச்சைத் தாவரங்கள் சூரிய ஒளியைப் பயன்படுத்தித் தங்களுக்குத் தேவையான உணவைத் தாங்களே தயாரிக்கும் செயல்முறையாகும். தாவரங்கள் நீரையும் கார்பன் டை ஆக்சைடையும் எடுத்துக்கொண்டு, பச்சையம் உதவியுடன் குளுக்கோஸ் உணவை உருவாக்கி, நாம் சுவாசிக்கும் ஆக்சிஜனை வெளியிடுகின்றன.',
      hi: 'प्रकाश संश्लेषण (Photosynthesis) वह प्रक्रिया है जिससे हरे पौधे सूरज की रोशनी का उपयोग करके अपना भोजन खुद बनाते हैं। पौधे जड़ों से पानी और हवा से कार्बन डाइऑक्साइड लेकर ग्लूकोज़ बनाते हैं तथा ऑक्सीजन छोड़ते हैं।',
      es: 'La fotosíntesis es el proceso mediante el cual las plantas verdes fabrican su propio alimento usando luz solar, agua y dióxido de carbono, liberando oxígeno al aire.',
      fr: 'La photosynthèse permet aux plantes vertes de fabriquer du glucose à partir d’eau, de dioxyde de carbone et de lumière solaire, tout en libérant de l’oxygène.',
      de: 'Bei der Fotosynthese wandeln grüne Pflanzen mithilfe von Sonnenlicht Wasser und Kohlendioxid in Zucker (Glukose) und Sauerstoff um.',
      ja: '光合成は、緑色の植物が太陽の光・水・二酸化炭素を使ってブドウ糖という栄養を作り、酸素を放出する仕組みです。',
      ar: 'البناء الضوئي هو العملية التي تصنع بها النباتات الخضراء غذاءها باستخدام ضوء الشمس والماء وثاني أكسيد الكربون، مع إطلاق الأكسجين.',
    },
    simpleAnalogies: {
      en: 'Think of a leaf like a tiny solar-powered kitchen: water and air are the ingredients, sunlight is the stove, sugar is the cooked meal, and fresh oxygen is the gift left in the air.',
      ta: 'ஒரு இலையை சூரிய சக்தியில் இயங்கும் சிறிய சமையலறை போல நினைத்துப் பாருங்கள். தண்ணீரும் காற்றும் பொருட்கள், சூரிய ஒளி அடுப்பு, சர்க்கரை தயாரான உணவு, ஆக்சிஜன் நமக்குக் கிடைக்கும் பரிசு.',
      hi: 'पत्ती को एक छोटी सौर-ऊर्जा वाली रसोई मान लीजिए। पानी और हवा सामग्री हैं, धूप चूल्हा है और ऑक्सीजन हमें मिलने वाला तोहफ़ा है।',
      es: 'Piensa en una hoja como una pequeña cocina solar: agua y aire son ingredientes, el sol es la estufa y el oxígeno es el regalo que queda en el aire.',
      fr: 'Imagine une feuille comme une petite cuisine solaire : eau et air sont les ingrédients, le soleil est la cuisinière et l’oxygène est libéré pour nous.',
      de: 'Stell dir ein Blatt wie eine kleine Solarküche vor: Wasser und Luft sind die Zutaten, die Sonne ist der Herd.',
      ja: '葉っぱを太陽の光で動く小さなキッチンだと想像してみてください。水と空気が材料で、太陽がコンロです。',
      ar: 'تخيل الورقة كمطبخ صغير يعمل بالطاقة الشمسية: الماء والهواء هما المكونات والشمس هي الموقد.',
    },
    examples: {
      en: 'A potted plant placed near a sunny window grows sturdy green leaves because photosynthesis is active, whereas the same plant kept in a dark closet turns pale because it lacks sunlight.',
      ta: 'வெயில் படும் ஜன்னல் அருகே உள்ள செடி பசுமையாக வளரும்; இருட்டான அறையில் வைத்தால் சூரிய ஒளி இல்லாததால் ஒளிச்சேர்க்கை நடக்காமல் வாடிவிடும்.',
      hi: 'धूप वाली खिड़की के पास रखा पौधा हरा-भरा बढ़ता है, जबकि अंधेरे में रखा पौधा सूरज की रोशनी न मिलने से कमज़ोर हो जाता है।',
      es: 'Una planta junto a una ventana soleada crece fuerte gracias a la fotosíntesis, mientras que en un armario oscuro se debilita.',
      fr: 'Une plante près d’une fenêtre ensoleillée pousse bien, alors que dans un placard sombre elle s’affaiblit.',
      de: 'Eine Pflanze am sonnigen Fenster wächst kräftig, im dunklen Schrank ohne Licht wird sie schwach.',
      ja: '日当たりの良い窓辺の鉢植えは元気に育ちますが、暗い場所では光合成ができず弱ってしまいます。',
      ar: 'النبات قرب نافذة مشمسة ينمو قوياً، بينما يضعف في مكان مظلم لغياب ضوء الشمس.',
    },
    quizQuestion: {
      en: 'Quick check: Which gas do plants take in from the air during photosynthesis, and which gas do they release for us to breathe?',
      ta: 'சிறு கேள்வி: ஒளிச்சேர்க்கையின் போது தாவரங்கள் காற்றிலிருந்து எந்த வாயுவை எடுத்துக்கொண்டு, எந்த வாயுவை வெளியிடுகின்றன?',
      hi: 'सवाल: प्रकाश संश्लेषण में पौधे हवा से कौन-सी गैस लेते हैं और कौन-सी गैस बाहर छोड़ते हैं?',
      es: 'Pregunta: ¿Qué gas absorben las plantas del aire y cuál liberan durante la fotosíntesis?',
      fr: 'Question : quel gaz les plantes absorbent-elles et lequel libèrent-elles ?',
      de: 'Frage: Welches Gas nehmen Pflanzen auf und welches geben sie ab?',
      ja: 'クイズ：光合成で植物が取り入れる気体と、放出する気体はそれぞれ何でしょう？',
      ar: 'سؤال: ما الغاز الذي تمتصه النباتات وما الغاز الذي تطلقه في البناء الضوئي؟',
    },
    nextTopics: {
      en: ['Plant cells and chloroplasts', 'Cellular respiration', 'The carbon cycle'],
      ta: ['தாவர செல்கள்', 'செல் சுவாசம்', 'கார்பன் சுழற்சி'],
      hi: ['पादप कोशिकाएँ', 'कोशिकीय श्वसन', 'कार्बन चक्र'],
      es: ['Células vegetales', 'Respiración celular', 'El ciclo del carbono'],
      fr: ['Les cellules végétales', 'La respiration cellulaire', 'Le cycle du carbone'],
      de: ['Pflanzenzellen', 'Zellatmung', 'Der Kohlenstoffkreislauf'],
      ja: ['植物細胞と葉緑体', '細胞呼吸', '炭素循環'],
      ar: ['الخلايا النباتية', 'التنفس الخلوي', 'دورة الكربون'],
    },
  },
  {
    id: 'python',
    title: 'Python Programming',
    subject: 'computer-science',
    keywords: ['python', 'coding', 'programming', 'variable', 'loop', 'code', 'பைதான்', 'पायथन'],
    explanations: {
      en: 'Python is a beginner-friendly programming language designed to read almost like plain English. You store values in variables (like name = "Asha"), make decisions with if statements, repeat work with loops, and build web apps, games, or data tools concisely.',
      ta: 'பைதான் (Python) என்பது ஆரம்பநிலை மாணவர்களுக்கு மிக எளிதாகப் புரியும் ஒரு நிரலாக்க மொழி. இதில் variables மூலம் தரவுகளைச் சேமிக்கலாம், loops மூலம் வேலைகளைத் திரும்பச் செய்யலாம், மேலும் இணையதளங்கள் மற்றும் AI செயலிகளை எளிதில் உருவாக்கலாம்.',
      hi: 'पायथन (Python) एक सरल और लोकप्रिय प्रोग्रामिंग भाषा है जिसे पढ़ना लगभग अंग्रेज़ी जैसा आसान है। इसमें वेरिएबल्स में डेटा रखकर, लूप और शर्तों के साथ वेबसाइट, गेम या डेटा साइंस प्रोजेक्ट बनाए जाते हैं।',
      es: 'Python es un lenguaje de programación claro y amigable para principiantes. Usa variables, decisiones con if y bucles para crear aplicaciones, juegos y ciencia de datos.',
      fr: 'Python est un langage de programmation clair et idéal pour débuter, utilisé pour le web, l’automatisation et la science des données.',
      de: 'Python ist eine sehr gut lesbare Programmiersprache für Einsteiger und Profis – ideal für Web-Apps, Automatisierung und Datenanalyse.',
      ja: 'Pythonは英語の文章のように読みやすく、初心者にも学びやすいプログラミング言語です。変数・条件分岐・ループを使ってWebアプリやAIツールを作れます。',
      ar: 'بايثون لغة برمجة سهلة وواضحة للمبتدئين تُستخدم في بناء التطبيقات وتحليل البيانات والذكاء الاصطناعي باستخدام المتغيرات والحلقات والشروط.',
    },
    simpleAnalogies: {
      en: 'Learning Python is like writing a clear recipe for a kitchen robot: each line is one step in order, and a variable is a labeled jar holding an ingredient.',
      ta: 'பைதான் கற்பது ஒரு ரோபோவுக்கு சமையல் குறிப்பு எழுதுவது போன்றது. ஒவ்வொரு வரியும் ஒரு எளிய கட்டளை, variable என்பது பெயரிடப்பட்ட டப்பா போன்றது.',
      hi: 'पायथन सीखना किसी रोबोट को आसान रेसिपी लिखने जैसा है: हर लाइन एक कदम है और वेरिएबल एक लेबल वाले डिब्बे जैसा है।',
      es: 'Aprender Python es como escribir una receta paso a paso para un robot: cada línea es una acción y cada variable un frasco con etiqueta.',
      fr: 'Apprendre Python, c’est comme écrire une recette simple pour un robot : chaque ligne est une étape et chaque variable un bocal étiqueté.',
      de: 'Python ist wie ein klares Rezept für einen Roboter: jede Zeile ein Schritt, jede Variable ein beschriftetes Glas.',
      ja: 'Pythonは料理ロボットにレシピを書くようなものです。1行ずつ指示し、変数はラベル付きの箱のような役割をします。',
      ar: 'تعلم بايثون يشبه كتابة وصفة واضحة لروبوت: كل سطر خطوة، والمتغير وعاء يحمل قيمة محددة.',
    },
    examples: {
      en: 'A tiny 3-line Python loop:\nname = "Maya"\nfor i in range(3):\n    print("Hello,", name)\nThis stores "Maya" in a variable and prints a greeting three times.',
      ta: 'சிறிய பைதான் உதாரணம்:\nname = "Maya"\nfor i in range(3):\n    print("Hello,", name)\nஇது மூன்று முறை வாழ்த்துச் செய்தியை அச்சிடும்.',
      hi: 'एक छोटा पायथन उदाहरण:\nname = "Maya"\nfor i in range(3):\n    print("Hello,", name)\nयह तीन बार Hello, Maya प्रिंट करता है।',
      es: 'Ejemplo corto en Python:\nname = "Maya"\nfor i in range(3):\n    print("Hola,", name)',
      fr: 'Petit exemple Python :\nname = "Maya"\nfor i in range(3):\n    print("Bonjour,", name)',
      de: 'Kurzes Python-Beispiel:\nname = "Maya"\nfor i in range(3):\n    print("Hallo,", name)',
      ja: 'Pythonの例：\nname = "Maya"\nfor i in range(3):\n    print("Hello,", name)',
      ar: 'مثال بايثون بسيط:\nname = "Maya"\nfor i in range(3):\n    print("Hello,", name)',
    },
    quizQuestion: {
      en: 'Quick check: If we write score = 10 and then score = score + 5 in Python, what number is stored in score now?',
      ta: 'சிறு கேள்வி: பைதானில் score = 10 என்று வைத்துவிட்டு score = score + 5 என்று எழுதினால், இப்போது score-இன் மதிப்பு என்ன?',
      hi: 'सवाल: अगर पायथन में score = 10 और फिर score = score + 5 लिखें, तो score का नया मान क्या होगा?',
      es: 'Pregunta: Si score = 10 y luego score = score + 5, ¿cuál es el nuevo valor de score?',
      fr: 'Question : si score = 10 puis score = score + 5, quelle est la nouvelle valeur ?',
      de: 'Frage: Wenn score = 10 und dann score = score + 5 gilt, welchen Wert hat score danach?',
      ja: 'クイズ：score = 10 のあと score = score + 5 とすると、score はいくつになりますか？',
      ar: 'سؤال: إذا كتبنا score = 10 ثم score = score + 5 في بايثون، فما القيمة الجديدة؟',
    },
    nextTopics: {
      en: ['Python loops and lists', 'Writing functions in Python', 'If-else conditions'],
      ta: ['பைதான் Loops மற்றும் Lists', 'Functions உருவாக்குவது', 'If-else நிபந்தனைகள்'],
      hi: ['पायथन लूप और लिस्ट', 'फ़ंक्शन लिखना', 'If-else शर्तें'],
      es: ['Bucles y listas', 'Funciones en Python', 'Condiciones if-else'],
      fr: ['Boucles et listes', 'Les fonctions', 'Conditions if-else'],
      de: ['Schleifen und Listen', 'Funktionen', 'If-else Bedingungen'],
      ja: ['ループとリスト', '関数の作り方', 'if文の条件分岐'],
      ar: ['الحلقات والقوائم', 'كتابة الدوال', 'الشروط if-else'],
    },
  },
  {
    id: 'algebra',
    title: 'Algebra & Solving Equations',
    subject: 'mathematics',
    keywords: ['algebra', 'equation', 'solve for x', 'linear equation', '2x + 4', 'இயற்கணிதம்', 'बीजगणित', 'álgebra'],
    explanations: {
      en: 'Algebra uses letters like x to represent unknown numbers so we can solve puzzles logically. The golden rule of any equation is balance: whatever operation you apply to one side of the equals sign, you must apply equally to the other side.',
      ta: 'இயற்கணிதம் (Algebra) என்பது தெரியாத எண்ணைக் குறிக்க x போன்ற எழுத்துகளைப் பயன்படுத்தும் கணிதப் பிரிவு. சமன்பாட்டின் முக்கிய விதி சமநிலை: சமக்குறியின் (=) ஒரு பக்கத்தில் என்ன செய்கிறீர்களோ, அதே செயல்பாட்டை மறு பக்கத்திலும் செய்ய வேண்டும்.',
      hi: 'बीजगणित (Algebra) में अज्ञात संख्या को दर्शाने के लिए x जैसे अक्षरों का उपयोग होता है। समीकरण का मुख्य नियम संतुलन है: बराबर (=) के एक तरफ जो क्रिया करें, वही दूसरी तरफ भी करें।',
      es: 'El álgebra usa letras como x para valores desconocidos. La regla de oro es mantener el equilibrio a ambos lados del signo igual.',
      fr: 'L’algèbre utilise des lettres comme x pour les inconnues. Toute opération faite d’un côté du signe égal doit aussi être faite de l’autre.',
      de: 'In der Algebra stehen Buchstaben wie x für unbekannte Zahlen. Wichtigste Regel: Auf beiden Seiten des Gleichheitszeichens immer dasselbe tun.',
      ja: '代数では分からない数を x などの文字で表します。方程式の基本は「つり合い」で、両辺に同じ計算を行います。',
      ar: 'يستخدم الجبر حروفاً مثل x لتمثيل الأرقام المجهولة، والقاعدة الذهبية هي التوازن بين طرفي المعادلة.',
    },
    simpleAnalogies: {
      en: 'Picture a two-pan balance scale. Both sides weigh the same. If you remove 4 coins from the left pan, you must remove 4 coins from the right pan to keep it level.',
      ta: 'ஒரு தராசை நினைத்துப் பாருங்கள். இரு தட்டுகளும் சமமாக இருக்க, இடது பக்கத்தில் 4 நாணயங்களை எடுத்தால் வலது பக்கத்திலும் 4 நாணயங்களை எடுக்க வேண்டும்.',
      hi: 'एक तराजू की कल्पना करें: दोनों पलड़े बराबर रखने के लिए एक तरफ से 4 सिक्के हटाने पर दूसरी तरफ से भी 4 सिक्के हटाने होंगे।',
      es: 'Imagina una balanza: si quitas 4 monedas de un plato, debes quitar 4 del otro para mantener el equilibrio.',
      fr: 'Imagine une balance : si tu enlèves 4 pièces d’un côté, tu dois en enlever 4 de l’autre.',
      de: 'Stell dir eine Waage vor: Nimmst du links 4 Münzen weg, musst du rechts ebenfalls 4 wegnehmen.',
      ja: 'てんびんばかりと同じで、左から4個取ったら右からも4個取るとつり合います。',
      ar: 'تخيل ميزاناً بكفتين: إذا أزلت 4 قطع من كفة يجب أن تزيل 4 من الأخرى.',
    },
    examples: {
      en: 'Solve 2x + 4 = 12. Subtract 4 from both sides to get 2x = 8. Divide both sides by 2 to get x = 4. Check: 2(4) + 4 = 12.',
      ta: 'உதாரணம்: 2x + 4 = 12. இரு பக்கங்களிலும் 4-ஐக் கழித்தால் 2x = 8. இரு பக்கங்களையும் 2-ஆல் வகுத்தால் x = 4.',
      hi: 'उदाहरण: 2x + 4 = 12। दोनों तरफ 4 घटाएँ: 2x = 8। फिर 2 से भाग दें: x = 4।',
      es: 'Resuelve 2x + 4 = 12: resta 4 en ambos lados (2x = 8) y divide entre 2 (x = 4).',
      fr: 'Résous 2x + 4 = 12 : soustrais 4 (2x = 8) puis divise par 2 (x = 4).',
      de: 'Löse 2x + 4 = 12: Subtrahiere 4 (2x = 8), teile durch 2 (x = 4).',
      ja: '例：2x + 4 = 12 → 両辺から4を引いて 2x = 8 → 両辺を2で割って x = 4。',
      ar: 'مثال: 2x + 4 = 12، اطرح 4 فتصبح 2x = 8، ثم اقسم على 2 فيكون x = 4.',
    },
    quizQuestion: {
      en: 'Try one yourself: If 3x = 15, what number is x?',
      ta: 'நீங்களே முயற்சி செய்யுங்கள்: 3x = 15 என்றால் x-இன் மதிப்பு என்ன?',
      hi: 'खुद कोशिश करें: अगर 3x = 15 है, तो x कितना होगा?',
      es: 'Inténtalo tú: si 3x = 15, ¿cuánto vale x?',
      fr: 'Essaie : si 3x = 15, combien vaut x ?',
      de: 'Probier es aus: Wenn 3x = 15 ist, wie groß ist x?',
      ja: '挑戦してみよう：3x = 15 のとき、x はいくつですか？',
      ar: 'جرّب بنفسك: إذا كان 3x = 15، فكم تساوي قيمة x؟',
    },
    nextTopics: {
      en: ['Fractions and ratios', 'Slope and graphing lines', 'Quadratic equations'],
      ta: ['பின்னங்கள் மற்றும் விகிதங்கள்', 'நேர்கோட்டு வரைபடங்கள்', 'இருபடிச் சமன்பாடுகள்'],
      hi: ['भिन्न और अनुपात', 'ग्राफ़ और ढलान', 'द्विघात समीकरण'],
      es: ['Fracciones y razones', 'Gráficas lineales', 'Ecuaciones cuadráticas'],
      fr: ['Fractions et ratios', 'Graphiques linéaires', 'Équations du second degré'],
      de: ['Brüche und Verhältnisse', 'Lineare Graphen', 'Quadratische Gleichungen'],
      ja: ['分数と比率', '一次関数のグラフ', '二次方程式'],
      ar: ['الكسور والنسب', 'التمثيل البياني', 'المعادلات التربيعية'],
    },
  },
  {
    id: 'atoms',
    title: 'Atoms & Molecules',
    subject: 'chemistry',
    keywords: ['atom', 'atoms', 'molecule', 'proton', 'neutron', 'electron', 'chemistry', 'periodic'],
    explanations: {
      en: 'An atom is the tiny building block of all matter. Its center (nucleus) holds positive protons and neutral neutrons, while negative electrons move around the outside. When atoms bond together, they form molecules like water (H2O).',
      ta: 'அணு (Atom) என்பது அனைத்துப் பொருட்களின் மிகச்சிறிய அடிப்படை அலகு. இதன் மையத்தில் புரோட்டான்களும் நியூட்ரான்களும், வெளியே எலக்ட்ரான்களும் உள்ளன. அணுக்கள் இணைந்து நீர் (H2O) போன்ற மூலக்கூறுகளை உருவாக்குகின்றன.',
      hi: 'परमाणु (Atom) हर पदार्थ की सबसे छोटी बुनियादी इकाई है। इसके केंद्र में प्रोटॉन और न्यूट्रॉन होते हैं, जबकि इलेक्ट्रॉन चारों ओर घूमते हैं। परमाणु जुड़कर पानी (H2O) जैसे अणु बनाते हैं।',
      es: 'Un átomo es el bloque diminuto de toda la materia: protones y neutrones en el centro y electrones alrededor. Al unirse forman moléculas como H2O.',
      fr: 'Un atome est la brique fondamentale de la matière : protons et neutrons au noyau, électrons autour. Ensemble, ils forment des molécules comme H2O.',
      de: 'Ein Atom ist der Grundbaustein aller Materie mit Protonen und Neutronen im Kern sowie Elektronen darum herum.',
      ja: '原子はすべての物質を作るとても小さな粒で、中心に陽子と中性子、周りに電子があります。結びつくと水（H2O）などの分子になります。',
      ar: 'الذرة هي وحدة البناء الدقيقة لكل مادة، تحتوي نواتها على بروتونات ونيوترونات وتدور حولها الإلكترونات.',
    },
    simpleAnalogies: {
      en: 'Think of atoms like LEGO bricks: a small set of brick types (elements) snap together in millions of combinations to build water, air, trees, and smartphones.',
      ta: 'அணுக்களை லெகோ (LEGO) கட்டைகள் போல நினைத்துப் பாருங்கள்; சில அடிப்படை வகைகளை இணைத்து உலகின் எல்லாப் பொருட்களையும் உருவாக்கலாம்.',
      hi: 'परमाणुओं को लेगो (LEGO) ब्लॉक की तरह समझें जो जुड़कर हवा, पानी और हर चीज़ बनाते हैं।',
      es: 'Piensa en los átomos como piezas de LEGO que se combinan para crear todo lo que existe.',
      fr: 'Imagine les atomes comme des briques LEGO qui s’assemblent pour former tout ce qui nous entoure.',
      de: 'Stell dir Atome wie LEGO-Steine vor, die sich zu allem um uns herum zusammensetzen.',
      ja: '原子はレゴブロックのように組み合わさってあらゆる物質を作ります。',
      ar: 'تخيل الذرات مثل مكعبات الليغو التي تتحد لتكوّن كل شيء حولنا.',
    },
    examples: {
      en: 'A water molecule (H2O) consists of two hydrogen atoms bonded to one oxygen atom, while table salt (NaCl) combines sodium and chlorine.',
      ta: 'ஒரு நீர் மூலக்கூறு (H2O) என்பது 2 ஹைட்ரஜன் அணுக்களும் 1 ஆக்சிஜன் அணுவும் இணைந்து உருவானது.',
      hi: 'पानी का एक अणु (H2O) दो हाइड्रोजन और एक ऑक्सीजन परमाणु से बनता है।',
      es: 'El agua (H2O) tiene dos átomos de hidrógeno y uno de oxígeno.',
      fr: 'L’eau (H2O) combine deux atomes d’hydrogène et un atome d’oxygène.',
      de: 'Wasser (H2O) besteht aus zwei Wasserstoffatomen und einem Sauerstoffatom.',
      ja: '水（H2O）は水素原子2つと酸素原子1つからできています。',
      ar: 'يتكون جزيء الماء (H2O) من ذرتي هيدروجين وذرة أكسجين واحدة.',
    },
    quizQuestion: {
      en: 'Quick check: Which particle inside an atom carries a negative electrical charge?',
      ta: 'சிறு கேள்வி: அணுவில் எதிர்மறை மின்னூட்டம் (negative charge) கொண்ட துகள் எது?',
      hi: 'सवाल: परमाणु के किस कण पर ऋणात्मक (negative) आवेश होता है?',
      es: 'Pregunta: ¿Qué partícula del átomo tiene carga negativa?',
      fr: 'Question : quelle particule de l’atome porte une charge négative ?',
      de: 'Frage: Welches Teilchen im Atom ist negativ geladen?',
      ja: 'クイズ：原子の中でマイナスの電気を持つ粒は何でしょう？',
      ar: 'سؤال: ما الجسيم الذي يحمل شحنة سالبة داخل الذرة؟',
    },
    nextTopics: {
      en: ['The Periodic Table', 'Acids and bases', 'Chemical vs. physical changes'],
      ta: ['தனிம வரிசை அட்டவணை', 'அமிலங்கள் மற்றும் காரங்கள்', 'வேதியியல் மாற்றங்கள்'],
      hi: ['आवर्त सारणी', 'अम्ल और क्षार', 'रासायनिक परिवर्तन'],
      es: ['La tabla periódica', 'Ácidos y bases', 'Reacciones químicas'],
      fr: ['Le tableau périodique', 'Acides et bases', 'Réactions chimiques'],
      de: ['Das Periodensystem', 'Säuren und Basen', 'Chemische Reaktionen'],
      ja: ['周期表', '酸とアルカリ', '化学変化'],
      ar: ['الجدول الدوري', 'الأحماض والقواعد', 'التفاعلات الكيميائية'],
    },
  },
  {
    id: 'internet-ai',
    title: 'How the Internet & AI Work',
    subject: 'technology',
    keywords: ['internet', 'wifi', 'artificial intelligence', 'machine learning', 'ai', 'technology', 'server', 'cloud'],
    explanations: {
      en: 'The Internet is a worldwide network of computers that exchange information in tiny labeled packets through cables, fiber optics, and wireless signals. Artificial Intelligence builds on computing by letting software learn patterns from examples instead of following only rigid hand-written rules.',
      ta: 'இணையம் (Internet) என்பது உலகெங்கிலும் உள்ள கணினிகளை இணைத்துத் தகவல்களைச் சிறிய தொகுப்புகளாக (packets) பரிமாறும் வலையமைப்பு. செயற்கை நுண்ணறிவு (AI) என்பது எடுத்துக்காட்டுகளிலிருந்து வடிவங்களைக் கற்றுக்கொண்டு செயல்படும் மென்பொருள் தொழில்நுட்பம்.',
      hi: 'इंटरनेट दुनिया भर के कंप्यूटरों का नेटवर्क है जो डेटा को छोटे पैकेट्स में भेजता है। आर्टिफिशियल इंटेलिजेंस (AI) ऐसा सॉफ्टवेयर है जो उदाहरणों से पैटर्न सीखकर काम करता है।',
      es: 'Internet es una red mundial de computadoras que envían datos en pequeños paquetes. La inteligencia artificial aprende patrones a partir de ejemplos.',
      fr: 'Internet est un réseau mondial qui échange des données en petits paquets. L’IA apprend des motifs à partir d’exemples.',
      de: 'Das Internet verbindet Computer weltweit über kleine Datenpakete. Künstliche Intelligenz lernt Muster aus Beispielen.',
      ja: 'インターネットは世界中のコンピュータがデータを小さなパケットでやり取りする仕組みです。AIは大量の例からパターンを学習します。',
      ar: 'الإنترنت شبكة عالمية تنقل البيانات في حزم صغيرة، بينما يتعلم الذكاء الاصطناعي الأنماط من الأمثلة بدلاً من القواعد الثابتة فقط.',
    },
    simpleAnalogies: {
      en: 'Think of the Internet like an ultra-fast postal service splitting a letter into numbered postcards and reassembling them at your friend’s door in milliseconds.',
      ta: 'இணையத்தை மிக வேகமான அஞ்சல் சேவை போல நினைத்துப் பாருங்கள்—ஒரு செய்தியை சிறிய பகுதிகளாகப் பிரித்து நொடிப் பொழுதில் சேர்த்துவிடும்.',
      hi: 'इंटरनेट को एक बेहद तेज़ डाक सेवा की तरह समझें जो संदेश को छोटे हिस्सों में बाँटकर मिलीसेकंड में पहुँचा देती है।',
      es: 'Imagina Internet como un servicio postal ultrarrápido que envía tarjetas numeradas y las ordena al llegar.',
      fr: 'Imagine Internet comme une poste ultra-rapide qui assemble des cartes postales numérotées en quelques millisecondes.',
      de: 'Das Internet ist wie ein superschneller Postdienst, der Briefe in nummerierte Karten teilt und blitzschnell wieder zusammensetzt.',
      ja: 'インターネットは手紙を番号付きのハガキに分けて一瞬で届ける超高速郵便のようなものです。',
      ar: 'تخيل الإنترنت كبريد فائق السرعة يرسل الرسالة في بطاقات مرقمة ويعيد ترتيبها في أجزاء من الثانية.',
    },
    examples: {
      en: 'When you load a webpage, your browser asks a DNS directory for the server’s address, fetches the HTML/CSS/JS packets, and renders the screen in under a second.',
      ta: 'நீங்கள் ஒரு இணையதளத்தைத் திறக்கும்போது, உங்கள் உலாவி சர்வரின் முகவரியைக் கண்டறிந்து தகவல்களை ஒரு நொடிக்குள் திரையில் காட்டுகிறது.',
      hi: 'वेबपेज खोलने पर ब्राउज़र सर्वर का पता ढूँढता है और सेकंड के भीतर डेटा लाकर स्क्रीन पर दिखाता है।',
      es: 'Al abrir una página web, tu navegador busca la dirección del servidor y arma la página en menos de un segundo.',
      fr: 'Lorsque tu ouvres une page web, ton navigateur demande l’adresse du serveur et affiche la page en moins d’une seconde.',
      de: 'Beim Öffnen einer Webseite fragt dein Browser die Server-Adresse ab und baut die Seite in unter einer Sekunde auf.',
      ja: 'Webページを開くと、ブラウザがサーバーの住所を調べて1秒未満で画面を表示します。',
      ar: 'عند فتح صفحة ويب، يبحث المتصفح عن عنوان الخادم ويجلب البيانات ويعرضها في أقل من ثانية.',
    },
    quizQuestion: {
      en: 'Quick check: Why does the Internet break a large video into small packets instead of sending one giant unbroken file?',
      ta: 'சிறு கேள்வி: இணையம் ஒரு பெரிய வீடியோவை ஒரே கோப்பாக அனுப்பாமல் சிறிய தொகுப்புகளாக (packets) பிரித்து அனுப்புவது ஏன்?',
      hi: 'सवाल: इंटरनेट बड़े वीडियो को एक साथ भेजने के बजाय छोटे पैकेट्स में क्यों बाँटता है?',
      es: 'Pregunta: ¿Por qué Internet divide los archivos grandes en paquetes pequeños?',
      fr: 'Question : pourquoi Internet découpe-t-il les gros fichiers en petits paquets ?',
      de: 'Frage: Warum teilt das Internet große Dateien in kleine Pakete auf?',
      ja: 'クイズ：インターネットが大きなデータを小さなパケットに分けて送るのはなぜでしょう？',
      ar: 'سؤال: لماذا يقسم الإنترنت الملفات الكبيرة إلى حزم صغيرة عند إرسالها؟',
    },
    nextTopics: {
      en: ['How HTTPS keeps data safe', 'How machine learning trains', 'Cloud computing basics'],
      ta: ['HTTPS பாதுகாப்பு', 'Machine Learning அடிப்படை', 'Cloud Computing'],
      hi: ['HTTPS सुरक्षा', 'मशीन लर्निंग कैसे सीखता है', 'क्लाउड कंप्यूटिंग'],
      es: ['Cómo protege HTTPS', 'Entrenamiento de IA', 'Computación en la nube'],
      fr: ['Sécurité HTTPS', 'Apprentissage automatique', 'Cloud computing'],
      de: ['Wie HTTPS schützt', 'Wie Machine Learning lernt', 'Cloud Computing'],
      ja: ['HTTPSの仕組み', '機械学習の基礎', 'クラウドとは'],
      ar: ['كيف يحمي HTTPS البيانات', 'كيف يتعلم الذكاء الاصطناعي', 'الحوسبة السحابية'],
    },
  },
  {
    id: 'history-silk-road',
    title: 'World History & The Silk Road',
    subject: 'history',
    keywords: ['history', 'silk road', 'ancient', 'civilization', 'renaissance', 'industrial revolution', 'வரலாறு', 'इतिहास'],
    explanations: {
      en: 'The Silk Road was an ancient network of trade routes connecting East Asia, South Asia, the Middle East, and Europe for over 1,500 years. Beyond silk and spices, it spread paper-making, mathematics, astronomy, languages, and cultural ideas across continents.',
      ta: 'பட்டுப் பாதை (Silk Road) என்பது 1,500 ஆண்டுகளுக்கும் மேலாக கிழக்கு ஆசியா, இந்தியா, மத்திய கிழக்கு மற்றும் ஐரோப்பாவை இணைத்த பழமையான வணிகப் பாதையாகும். பட்டும் மசாலாவும் மட்டுமின்றி காகிதம், கணிதம், அறிவியல் மற்றும் பண்பாடும் இதன் வழியே பரவின.',
      hi: 'रेशम मार्ग (Silk Road) प्राचीन व्यापार मार्गों का नेटवर्क था जिसने एशिया, मध्य पूर्व और यूरोप को जोड़ा। इसके ज़रिए रेशम और मसालों के साथ कागज़, गणित, विज्ञान और संस्कृति का आदान-प्रदान हुआ।',
      es: 'La Ruta de la Seda conectó Asia, Medio Oriente y Europa durante siglos, intercambiando bienes, matemáticas, papel e ideas culturales.',
      fr: 'La Route de la Soie a relié l’Asie et l’Europe pendant plus de 1 500 ans, favorisant le commerce et la diffusion des sciences et des cultures.',
      de: 'Die Seidenstraße verband über 1.500 Jahre lang Asien mit Europa und verbreitete Waren, Mathematik, Papier und Ideen.',
      ja: 'シルクロードはアジアとヨーロッパを結んだ古代の交易路で、絹や香辛料だけでなく紙づくりや数学、文化も伝えました。',
      ar: 'طريق الحرير كان شبكة طرق تجارية تاريخية ربطت آسيا بالشرق الأوسط وأوروبا، ونقلت البضائع والعلوم والرياضيات والثقافات.',
    },
    simpleAnalogies: {
      en: 'Think of the Silk Road as the ancient world’s physical Internet—linking distant cities so inventions and stories traveled from one civilization to another.',
      ta: 'பட்டுப் பாதையை பழங்கால உலகின் இணையம் போல நினைத்துப் பாருங்கள்—பல நாடுகளின் அறிவும் கண்டுபிடிப்புகளும் இதன் வழியே பகிரப்பட்டன.',
      hi: 'रेशम मार्ग को प्राचीन दुनिया का इंटरनेट समझिए—जहाँ से ज्ञान और आविष्कार एक देश से दूसरे देश पहुँचे।',
      es: 'Piensa en la Ruta de la Seda como el Internet físico del mundo antiguo.',
      fr: 'Imagine la Route de la Soie comme l’Internet physique du monde antique.',
      de: 'Stell dir die Seidenstraße wie das physische Internet der Antike vor.',
      ja: 'シルクロードは古代世界における「物理的なインターネット」のような存在でした。',
      ar: 'تخيل طريق الحرير كأنه الإنترنت المادي للعالم القديم الذي نقل المعرفة بين الحضارات.',
    },
    examples: {
      en: 'Paper-making originated in China and gradually moved westward along Silk Road cities like Samarkand and Baghdad before reaching Europe—transforming books and education everywhere.',
      ta: 'சீனாவில் உருவான காகிதத் தயாரிப்பு முறை பட்டுப் பாதை வழியாகப் பரவி உலகம் முழுவதும் கல்வி மற்றும் புத்தக வளர்ச்சிக்கு உதவியது.',
      hi: 'कागज़ बनाने की तकनीक चीन से रेशम मार्ग के ज़रिए समरकंद और बगदाद होते हुए यूरोप पहुँची।',
      es: 'La fabricación de papel viajó desde China hacia Samarcanda, Bagdad y Europa a través de esta ruta.',
      fr: 'La fabrication du papier a voyagé de la Chine vers Samarcande, Bagdad puis l’Europe grâce à ces routes.',
      de: 'Die Papierherstellung gelangte aus China über Samarkand und Bagdad bis nach Europa.',
      ja: '中国で生まれた紙づくりはシルクロードを通って西へ伝わり、世界の教育を大きく変えました。',
      ar: 'انتقلت صناعة الورق من الصين عبر سمرقند وبغداد إلى أوروبا، مما أحدث نقلة هائلة في التعليم.',
    },
    quizQuestion: {
      en: 'Quick check: Besides trade goods like silk and spices, what non-physical things traveled along the Silk Road?',
      ta: 'சிறு கேள்வி: வணிகப் பொருட்களைத் தவிர வேறு என்னென்ன அறிவுசார் விஷயங்கள் பட்டுப் பாதை வழியே பரவின?',
      hi: 'सवाल: रेशम और मसालों के अलावा रेशम मार्ग से और किन चीज़ों का आदान-प्रदान हुआ?',
      es: 'Pregunta: Además de mercancías, ¿qué ideas o conocimientos viajaron por la Ruta de la Seda?',
      fr: 'Question : outre les marchandises, qu’est-ce qui circulait sur la Route de la Soie ?',
      de: 'Frage: Was verbreitete sich neben Waren noch über die Seidenstraße?',
      ja: 'クイズ：絹や香辛料のほかに、シルクロードを通って伝わったものは何でしょう？',
      ar: 'سؤال: بجانب البضائع، ما المعارف التي انتقلت عبر طريق الحرير؟',
    },
    nextTopics: {
      en: ['The Industrial Revolution', 'Ancient Indus & Mediterranean trade', 'How printing changed literacy'],
      ta: ['தொழிற்புரட்சி', 'பண்டைய கடல் வணிகம்', 'அச்சு இயந்திர வரலாறு'],
      hi: ['औद्योगिक क्रांति', 'प्राचीन सभ्यताएँ', 'प्रिंटिंग प्रेस का इतिहास'],
      es: ['La Revolución Industrial', 'Civilizaciones antiguas', 'La imprenta'],
      fr: ['La révolution industrielle', 'Civilisations antiques', 'L’imprimerie'],
      de: ['Die Industrielle Revolution', 'Antike Zivilisationen', 'Der Buchdruck'],
      ja: ['産業革命', '古代文明', '活版印刷の歴史'],
      ar: ['الثورة الصناعية', 'الحضارات القديمة', 'تاريخ الطباعة'],
    },
  },
  {
    id: 'geography-water-cycle',
    title: 'Geography & The Water Cycle',
    subject: 'geography',
    keywords: ['geography', 'water cycle', 'evaporation', 'condensation', 'rain', 'climate', 'ocean', 'mountain', 'புவியியல்', 'भूगोल'],
    explanations: {
      en: 'The water cycle describes how water moves continuously around Earth. Sunlight heats rivers and oceans so water evaporates into vapor, cools high in the sky to condense into clouds, falls back as rain or snow (precipitation), and collects into rivers and groundwater.',
      ta: 'நீர் சுழற்சி (Water Cycle) என்பது பூமியில் நீர் தொடர்ந்து சுழலும் செயல்முறை. சூரிய வெப்பத்தால் நீர் ஆவியாகி மேலே சென்று மேகங்களாக மாறி (Condensation), மீண்டும் மழையாகப் பொழிந்து ஆறுகளிலும் கடல்களிலும் சேர்கிறது.',
      hi: 'जल चक्र (Water Cycle) बताता है कि पृथ्वी पर पानी लगातार कैसे घूमता है: सूरज की गर्मी से पानी भाप बनता है, ऊपर ठंडा होकर बादल बनाता है और बारिश बनकर वापस धरती पर आता है।',
      es: 'El ciclo del agua mueve continuamente el agua por la Tierra mediante evaporación, condensación en nubes y precipitación como lluvia o nieve.',
      fr: 'Le cycle de l’eau comprend l’évaporation par le soleil, la condensation en nuages et les précipitations sous forme de pluie ou de neige.',
      de: 'Der Wasserkreislauf beschreibt Verdunstung durch Sonnenwärme, Kondensation zu Wolken und Niederschlag als Regen oder Schnee.',
      ja: '水循環は、太陽の熱で水が蒸発し、空で冷えて雲になり、雨や雪として再び地上へ戻る連続した仕組みです。',
      ar: 'تصف دورة الماء حركة الماء المستمرة على الأرض عبر التبخر بفعل الشمس، ثم التكاثف لتكوين السحب، ثم هطول الأمطار.',
    },
    simpleAnalogies: {
      en: 'Watch a covered pot of simmering water on a stove: steam rises (evaporation), tiny droplets collect on the cooler lid (condensation), and droplets fall back down (rain).',
      ta: 'அடுப்பில் மூடிய பாத்திரத்தில் நீர் கொதிப்பதைப் பாருங்கள்: ஆவி மேலே எழுந்து, மூடியில் நீர்த்துளிகளாக மாறி மீண்டும் கீழே விழுவதே சிறிய நீர் சுழற்சி.',
      hi: 'गर्म पानी के ढके बर्तन में भाप उठकर ढक्कन पर बूँदें बनाती है और वापस गिरती है—यही जल चक्र का छोटा रूप है।',
      es: 'En una olla tapada con agua caliente, el vapor sube, forma gotas en la tapa y vuelve a caer como lluvia.',
      fr: 'Dans une casserole couverte, la vapeur monte, forme des gouttes sous le couvercle puis retombe comme la pluie.',
      de: 'In einem abgedeckten Topf steigt Dampf auf, bildet Tropfen am Deckel und fällt zurück – genau wie Regen.',
      ja: '鍋にふたをしてお湯を沸かすと、湯気がふたで水滴になって落ちるのが水循環のミニモデルです。',
      ar: 'في قدر مغطى به ماء ساخن، يتصاعد البخار ويتجمع قطرات على الغطاء ثم يسقط مجدداً مثل المطر.',
    },
    examples: {
      en: 'Morning dew on grass and misty bathroom mirrors after a hot shower are everyday examples of condensation in action.',
      ta: 'அதிகாலை புற்களில் காணப்படும் பனித்துளிகளும், சூடான நீராவி பட்ட கண்ணாடியில் படியும் துளிகளும் குளிர்தலுக்கு (Condensation) உதாரணம்.',
      hi: 'सुबह घास पर ओस की बूँदें और गर्म पानी से नहाने के बाद शीशे पर जमने वाली भाप संघनन (condensation) के उदाहरण हैं।',
      es: 'El rocío de la mañana y el espejo empañado tras una ducha caliente muestran la condensación en acción.',
      fr: 'La rosée du matin et la buée sur le miroir après une douche montrent la condensation.',
      de: 'Morgentau auf Gras und ein beschlagener Spiegel nach dem Duschen zeigen Kondensation im Alltag.',
      ja: '朝の草の上の朝露や、お風呂の鏡が曇る現象は結露（凝結）の身近な例です。',
      ar: 'قطرات الندى صباحاً والضباب على مرآة الحمام بعد الاستحمام أمثلة يومية على التكاثف.',
    },
    quizQuestion: {
      en: 'Quick check: What is the stage called when invisible water vapor cools high in the sky to form clouds?',
      ta: 'சிறு கேள்வி: நீராவி வானில் குளிர்ந்து மேகங்களாக மாறும் நிலைக்கு என்ன பெயர்?',
      hi: 'सवाल: जब भाप आसमान में ठंडी होकर बादल बनाती है, तो उस प्रक्रिया को क्या कहते हैं?',
      es: 'Pregunta: ¿Cómo se llama el paso en el que el vapor se enfría y forma nubes?',
      fr: 'Question : comment s’appelle l’étape où la vapeur forme des nuages ?',
      de: 'Frage: Wie heißt der Vorgang, bei dem Wasserdampf zu Wolken wird?',
      ja: 'クイズ：水蒸気が冷えて雲になる現象を何と言いますか？',
      ar: 'سؤال: ماذا تُسمى المرحلة التي يبرد فيها بخار الماء ليكوّن السحب؟',
    },
    nextTopics: {
      en: ['Why monsoon winds form', 'Tectonic plates & earthquakes', 'Climate zones of Earth'],
      ta: ['பருவமழை உருவாகும் விதம்', 'நிலநடுக்கம்', 'பூமியின் காலநிலை மண்டலங்கள்'],
      hi: ['मानसून कैसे बनता है', 'भूकंप और प्लेट टेक्टोनिक्स', 'जलवायु क्षेत्र'],
      es: ['Vientos monzónicos', 'Placas tectónicas', 'Zonas climáticas'],
      fr: ['Les moussons', 'Tectonique des plaques', 'Zones climatiques'],
      de: ['Monsunwinde', 'Plattentektonik', 'Klimazonen'],
      ja: ['季節風のしくみ', 'プレートテクトニクス', '世界の気候帯'],
      ar: ['الرياح الموسمية', 'الصفائح التكتونية', 'المناطق المناخية'],
    },
  },
  {
    id: 'everyday-science-sky',
    title: 'Everyday Science: Why the Sky Is Blue',
    subject: 'everyday-science',
    keywords: ['sky blue', 'why is the sky', 'rainbow', 'sound', 'everyday science', 'light', 'scattering'],
    explanations: {
      en: 'Sunlight looks white, but it actually contains all colors of the rainbow mixed together. When sunlight hits Earth’s atmosphere, gases scatter shorter blue light waves in every direction much more strongly than red waves—so when we look up during the day, we see blue light arriving from all over the sky.',
      ta: 'சூரிய ஒளி வெள்ளையாகத் தெரிந்தாலும் அதில் வானவில்லின் எல்லா நிறங்களும் உள்ளன. ஒளி பூமியின் வளிமண்டலத்தில் படும்போது, குறுகிய அலைநீளம் கொண்ட நீல நிறம் எல்லா திசைகளிலும் அதிகமாகச் சிதறடிக்கப்படுகிறது (Rayleigh scattering). அதனால் தான் வானம் நீலமாகத் தெரிகிறது.',
      hi: 'सूरज की रोशनी में इंद्रधनुष के सभी रंग मिले होते हैं। वायुमंडल की गैसें छोटी तरंगदैर्घ्य वाली नीली रोशनी को चारों ओर ज़्यादा बिखेरती हैं, इसलिए दिन में आसमान नीला दिखता है।',
      es: 'La luz solar contiene todos los colores, pero los gases de la atmósfera dispersan mucho más las ondas azules cortas, por eso vemos el cielo azul.',
      fr: 'La lumière du soleil contient toutes les couleurs, mais l’atmosphère diffuse surtout la lumière bleue dans toutes les directions.',
      de: 'Sonnenlicht enthält alle Farben, doch die Atmosphäre streut kurzwelliges blaues Licht besonders stark in alle Richtungen.',
      ja: '太陽光には虹のすべての色が含まれていますが、大気中の分子が波長の短い青い光を強く散乱させるため、昼の空は青く見えます。',
      ar: 'يحتوي ضوء الشمس على كل الألوان، لكن غازات الغلاف الجوي تشتّت الضوء الأزرق القصير الموجة أكثر بكثير، ولذلك نرى السماء زرقاء.',
    },
    simpleAnalogies: {
      en: 'Imagine sunlight as ocean waves hitting tiny pebbles: small, choppy blue waves bounce off in every direction, while longer red waves roll right past—especially at sunset when light travels farther through air.',
      ta: 'சிறிய நீல அலைகள் காற்றின் துகள்களில் பட்டு எல்லாப் பக்கமும் சிதறும்; நீளமான சிவப்பு அலைகள் நேராகச் செல்லும். அதனால் தான் மாலை நேரத்தில் வானம் சிவப்பாகத் தெரிகிறது.',
      hi: 'नीली छोटी तरंगें हवा के कणों से टकराकर हर दिशा में फैल जाती हैं, जबकि लंबी लाल तरंगें सीधे निकल जाती हैं—इसीलिए सूर्यास्त लाल दिखता है।',
      es: 'Las ondas azules cortas rebotan por todos lados en el aire, mientras que las rojas pasan directo al atardecer.',
      fr: 'Les ondes bleues rebondissent partout dans l’air, tandis que les ondes rouges dominent au coucher du soleil.',
      de: 'Kurze blaue Wellen prallen überall in der Luft ab, während längere rote Wellen bei Sonnenuntergang durchkommen.',
      ja: '短い青い波は空気の粒で四方八方に跳ね返り、長い赤い波は通り抜けるため、夕焼けは赤く見えます。',
      ar: 'ترتد الموجات الزرقاء القصيرة في كل الاتجاهات، بينما تمر الموجات الحمراء الأطول فتلوّن السماء عند الغروب.',
    },
    examples: {
      en: 'At sunset, sunlight passes through a much thicker slice of atmosphere; most of the blue light has already scattered away, leaving warm orange and red light to reach your eyes.',
      ta: 'சூரியன் மறையும் போது ஒளி அதிக தூரம் வளிமண்டலத்தில் பயணிப்பதால் நீல ஒளி முன்னரே சிதறி, ஆரஞ்சு மற்றும் சிவப்பு நிறம் நம் கண்களை அடைகிறது.',
      hi: 'सूर्यास्त के समय रोशनी को वायुमंडल में अधिक दूरी तय करनी पड़ती है, इसलिए नीली रोशनी पहले बिखर जाती है और लाल-नारंगी रंग दिखता है।',
      es: 'Al atardecer la luz recorre más atmósfera, dispersando el azul y dejando pasar tonos naranjas y rojos.',
      fr: 'Au coucher du soleil, la lumière traverse plus d’atmosphère : le bleu est déjà dispersé, laissant l’orange et le rouge.',
      de: 'Bei Sonnenuntergang durchquert das Licht mehr Atmosphäre – das Blau ist bereits gestreut, Rot und Orange bleiben übrig.',
      ja: '夕方は太陽の光が大気の中を長く通るため青い光が散り切り、赤やオレンジの光が目に届きます。',
      ar: 'عند الغروب يعبر الضوء طبقة أسمك من الغلاف الجوي فيتشتت الأزرق ويبقى الأحمر والبرتقالي.',
    },
    quizQuestion: {
      en: 'Quick check: Why do sunsets look red and orange instead of blue?',
      ta: 'சிறு கேள்வி: மாலை நேர சூரிய அஸ்தமனம் ஏன் நீலமாக இல்லாமல் ஆரஞ்சு-சிவப்பாகத் தெரிகிறது?',
      hi: 'सवाल: सूर्यास्त के समय आसमान नीले के बजाय लाल-नारंगी क्यों दिखता है?',
      es: 'Pregunta: ¿Por qué los atardeceres se ven rojos y naranjas?',
      fr: 'Question : pourquoi les couchers de soleil sont-ils orange et rouges ?',
      de: 'Frage: Warum sehen Sonnenuntergänge rot und orange aus?',
      ja: 'クイズ：夕焼けが青ではなく赤やオレンジに見えるのはなぜでしょう？',
      ar: 'سؤال: لماذا يبدو الغروب برتقالياً وأحمر بدلاً من الأزرق؟',
    },
    nextTopics: {
      en: ['How rainbows form', 'How sound travels through air', 'Why ice floats on water'],
      ta: ['வானவில் உருவாகும் விதம்', 'ஒலி எவ்வாறு பயணிக்கிறது', 'பனிக்கட்டி ஏன் மிதக்கிறது'],
      hi: ['इंद्रधनुष कैसे बनता है', 'ध्वनि कैसे चलती है', 'बर्फ पानी पर क्यों तैरती है'],
      es: ['Cómo se forma el arcoíris', 'Cómo viaja el sonido', 'Por qué flota el hielo'],
      fr: ['Formation de l’arc-en-ciel', 'Propagation du son', 'Pourquoi la glace flotte'],
      de: ['Wie Regenbögen entstehen', 'Wie Schall sich ausbreitet', 'Warum Eis schwimmt'],
      ja: ['虹のしくみ', '音の伝わり方', '氷が水に浮く理由'],
      ar: ['كيف يتكون قوس قزح', 'كيف ينتقل الصوت', 'لماذا يطفو الجليد'],
    },
  },
  {
    id: 'english-grammar',
    title: 'English Tenses & Communication',
    subject: 'english',
    keywords: ['grammar', 'tense', 'tenses', 'verb', 'sentence', 'essay', 'metaphor', 'english'],
    explanations: {
      en: 'English verb tenses show when an action happens: Past (I studied), Present (I study), and Future (I will study). Continuous forms like "I am studying right now" describe actions currently in progress.',
      ta: 'ஆங்கில இலக்கணத்தில் காலங்கள் (Tenses) ஒரு செயல் எப்போது நடந்தது என்பதைக் காட்டுகின்றன: இறந்த காலம் (Past - I studied), நிகழ் காலம் (Present - I study), எதிர்காலம் (Future - I will study).',
      hi: 'अंग्रेज़ी में काल (Tenses) बताते हैं कि कार्य कब हुआ: भूतकाल (I studied), वर्तमान काल (I study), और भविष्य काल (I will study)।',
      es: 'Los tiempos verbales en inglés muestran cuándo ocurre una acción: pasado (I studied), presente (I study) y futuro (I will study).',
      fr: 'Les temps en anglais indiquent quand l’action se passe : passé (I studied), présent (I study) et futur (I will study).',
      de: 'Englische Zeitformen zeigen den Zeitpunkt einer Handlung: Past (I studied), Present (I study) und Future (I will study).',
      ja: '英語の時制は行動がいつのことかを示します：過去（I studied）、現在（I study）、未来（I will study）。',
      ar: 'توضح الأزمنة في الإنجليزية وقت الفعل: الماضي (I studied)، الحاضر (I study)، والمستقبل (I will study).',
    },
    simpleAnalogies: {
      en: 'Think of tenses as time stamps on a photo: Past is yesterday’s album, Present is today’s camera, and Future is tomorrow’s calendar.',
      ta: 'காலங்களை ஒரு புகைப்படத்தின் தேதி முத்திரை போல நினைத்துப் பாருங்கள்: நேற்று (Past), இன்று (Present), நாளை (Future).',
      hi: 'काल को तस्वीर की तारीख जैसा समझें: कल (Past), आज (Present), और आने वाला कल (Future)।',
      es: 'Piensa en los tiempos verbales como fechas en fotos: ayer, hoy y mañana.',
      fr: 'Vois les temps comme des dates sur des photos : hier, aujourd’hui et demain.',
      de: 'Zeitformen sind wie Zeitstempel: gestern, heute und morgen.',
      ja: '時制は写真の日付スタンプのようなものです：昨日・今・明日。',
      ar: 'الأزمنة مثل التاريخ على الصور: الأمس واليوم والغد.',
    },
    examples: {
      en: 'Yesterday I practiced speaking English. Every day I practice speaking English. Tomorrow I will practice speaking English.',
      ta: 'Yesterday I practiced speaking English (நேற்று) · Every day I practice (தினமும்) · Tomorrow I will practice (நாளை).',
      hi: 'Yesterday I practiced English · Every day I practice English · Tomorrow I will practice English.',
      es: 'Yesterday I practiced · Every day I practice · Tomorrow I will practice.',
      fr: 'Yesterday I practiced · Every day I practice · Tomorrow I will practice.',
      de: 'Yesterday I practiced · Every day I practice · Tomorrow I will practice.',
      ja: 'Yesterday I practiced / Every day I practice / Tomorrow I will practice.',
      ar: 'Yesterday I practiced / Every day I practice / Tomorrow I will practice.',
    },
    quizQuestion: {
      en: 'Quick check: How would you change "I read a book" into the future tense?',
      ta: 'சிறு கேள்வி: "I read a book" என்ற வாக்கியத்தை எதிர்காலமாக (Future tense) எப்படி மாற்றுவீர்கள்?',
      hi: 'सवाल: "I read a book" को Future tense में कैसे बदलेंगे?',
      es: 'Pregunta: ¿Cómo pasas "I read a book" a futuro en inglés?',
      fr: 'Question : comment mettre « I read a book » au futur en anglais ?',
      de: 'Frage: Wie lautet „I read a book“ in der Zukunft?',
      ja: 'クイズ："I read a book" を未来形にするとどうなりますか？',
      ar: 'سؤال: كيف تحوّل "I read a book" إلى زمن المستقبل؟',
    },
    nextTopics: {
      en: ['Active vs. passive voice', 'Building speaking confidence', 'Common idioms'],
      ta: ['Active மற்றும் Passive voice', 'ஆங்கில உரையாடல் பயிற்சி', 'சொற்றொடர்கள்'],
      hi: ['Active और Passive voice', 'बोलने का आत्मविश्वास', 'मुहावरे'],
      es: ['Voz activa y pasiva', 'Fluidez al hablar', 'Expresiones comunes'],
      fr: ['Voix active et passive', 'Fluidité orale', 'Expressions courantes'],
      de: ['Aktiv und Passiv', 'Sicher sprechen', 'Redewendungen'],
      ja: ['能動態と受動態', 'スピーキング練習', 'よく使う表現'],
      ar: ['المبني للمعلوم والمجهول', 'الثقة في التحدث', 'التعبيرات الشائعة'],
    },
  },
];

const GREETINGS_BY_LANG: Record<string, string> = {
  en: 'Hello! I am Speak2Learn, your voice-first learning companion. Ask me about science, math, coding, history, languages, or just chat—what would you like to explore today?',
  ta: 'வணக்கம்! நான் Speak2Learn, உங்கள் குரல் வழி கற்றல் தோழன். அறிவியல், கணிதம், பைதான், வரலாறு, மொழிகள் அல்லது எந்தத் தலைப்பைப் பற்றியும் இயல்பாகப் பேசி கற்கலாம். இன்று எதைப் பற்றி தொடங்கலாம்?',
  hi: 'नमस्ते! मैं Speak2Learn हूँ, आपका वॉइस-फर्स्ट लर्निंग साथी। आप मुझसे विज्ञान, गणित, कोडिंग, इतिहास, भाषा या किसी भी विषय पर स्वाभाविक रूप से बात कर सकते हैं। आज क्या सीखना चाहेंगे?',
  es: '¡Hola! Soy Speak2Learn, tu compañero de aprendizaje por voz. Pregúntame sobre ciencias, matemáticas, programación, historia, idiomas o cualquier tema. ¿Con qué empezamos hoy?',
  fr: 'Bonjour ! Je suis Speak2Learn, votre compagnon d’apprentissage vocal. Sciences, maths, code, histoire ou langues : qu’avez-vous envie d’explorer aujourd’hui ?',
  de: 'Hallo! Ich bin Speak2Learn, dein sprachgesteuerter Lernbegleiter. Frag mich gern zu Naturwissenschaften, Mathe, Programmieren, Geschichte oder Sprachen. Womit starten wir?',
  ja: 'こんにちは！音声で学べる学習パートナーの Speak2Learn です。理科・数学・プログラミング・歴史・語学など、気になることを気軽に話しかけてください。',
  ar: 'مرحباً! أنا Speak2Learn، رفيقك الصوتي للتعلم. يمكنك سؤالي عن العلوم أو الرياضيات أو البرمجة أو التاريخ أو اللغات بكل حرية. بماذا نبدأ اليوم؟',
};

const THANKS_BY_LANG: Record<string, string> = {
  en: 'You are very welcome! Tap the microphone anytime for a follow-up question, a quiz check, or a brand-new topic.',
  ta: 'மிகவும் மகிழ்ச்சி! எப்போது வேண்டுமானாலும் அடுத்த கேள்வி அல்லது புதிய தலைப்பைக் கேட்கலாம்.',
  hi: 'आपका स्वागत है! जब चाहें अगला सवाल पूछें या कोई नया विषय शुरू करें।',
  es: '¡De nada! Cuando quieras puedes hacer otra pregunta o cambiar de tema.',
  fr: 'Avec plaisir ! Posez une autre question ou changez de sujet quand vous voulez.',
  de: 'Sehr gerne! Stell jederzeit eine Folgefrage oder starte ein neues Thema.',
  ja: 'どういたしまして！いつでも次の質問や新しいテーマを話しかけてください。',
  ar: 'على الرحب والسعة! يمكنك متابعة السؤال أو استكشاف موضوع جديد في أي وقت.',
};

const LANGUAGE_PRACTICE_PHRASES: Record<
  string,
  { greeting: string; phrase: string; pronunciation: string; meaning: string }
> = {
  en: {
    greeting: 'Hello, nice to meet you!',
    phrase: 'Could you please explain that again?',
    pronunciation: 'Kood yoo pleez ik-splayn that uh-gen?',
    meaning: 'Polite way to ask someone to repeat an explanation.',
  },
  ta: {
    greeting: 'வணக்கம் (Vanakkam)',
    phrase: 'இதை எளிமையாக விளக்க முடியுமா? (Idhai elimaiyaga vilakka mudiyuma?)',
    pronunciation: 'ee-dhai eh-lee-mai-yaa-ga vee-lak-ka moo-dee-yoo-maa',
    meaning: 'Can you explain this simply?',
  },
  hi: {
    greeting: 'नमस्ते (Namaste)',
    phrase: 'क्या आप इसे आसान भाषा में समझा सकते हैं?',
    pronunciation: 'Kyaa aap isey aasaan bhaashaa mein samjhaa sakte hain?',
    meaning: 'Can you explain this in simple language?',
  },
  es: {
    greeting: '¡Hola, mucho gusto!',
    phrase: '¿Puedes explicarlo de forma más sencilla?',
    pronunciation: 'PWEH-des eks-plee-KAR-lo deh FOR-ma mahs sen-SEE-ya',
    meaning: 'Can you explain it in a simpler way?',
  },
  fr: {
    greeting: 'Bonjour, ravi de vous rencontrer !',
    phrase: 'Pouvez-vous expliquer cela plus simplement ?',
    pronunciation: 'Poo-vay voo eks-plee-kay suh-la ploo sam-pluh-mahn',
    meaning: 'Can you explain that more simply?',
  },
  de: {
    greeting: 'Hallo, schön dich kennenzulernen!',
    phrase: 'Kannst du das einfacher erklären?',
    pronunciation: 'Kahnst doo dahs AYN-fah-kher ehr-KLAIR-en',
    meaning: 'Can you explain that more simply?',
  },
  ja: {
    greeting: 'こんにちは、はじめまして (Konnichiwa, hajimemashite)',
    phrase: 'もっと簡単に説明してくれますか？',
    pronunciation: 'Motto kantan ni setsumei shite kuremasu ka?',
    meaning: 'Could you explain it more simply?',
  },
  ar: {
    greeting: 'مرحباً، تشرفت بمعرفتك (Marhaban, tasharraftu bima‘rifatik)',
    phrase: 'هل يمكنك شرح ذلك بطريقة أبسط؟',
    pronunciation: 'Hal yumkinuka sharh dhalika bitariqah absat?',
    meaning: 'Can you explain that in a simpler way?',
  },
};

function getLocalizedText(map: Record<string, string>, shortCode: string): string {
  return map[shortCode] ?? map.en;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordMatches(text: string, lowerText: string, keyword: string): boolean {
  // Use word boundaries for ASCII words so short keywords like "ai" or "rain"
  // never falsely match substrings inside words like "explain" or "train".
  if (/^[a-z0-9\s'-]+$/i.test(keyword)) {
    const pattern = new RegExp(`\\b${escapeRegex(keyword)}\\b`, 'i');
    return pattern.test(text);
  }
  return lowerText.includes(keyword.toLowerCase());
}

function findConceptInText(text: string): ConceptEntry | null {
  const lower = text.toLowerCase();
  for (const concept of CONCEPTS) {
    if (concept.keywords.some((keyword) => keywordMatches(text, lower, keyword))) {
      return concept;
    }
  }
  return null;
}

function findRecentConceptFromHistory(history: HistoryTurn[]): ConceptEntry | null {
  // Prefer the user's explicit topic turns first so mentions of sub-topics inside
  // an assistant overview (e.g. "gravity" inside a "Physics" summary) do not hijack the topic.
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].role === 'user') {
      const found = findConceptInText(history[i].content);
      if (found) return found;
    }
  }
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].role === 'assistant') {
      const found = findConceptInText(history[i].content);
      if (found) return found;
    }
  }
  return null;
}

function decorateForContext(
  baseText: string,
  concept: ConceptEntry | null,
  lang: LanguageDefinition,
  input: TutorRequestInput
): string {
  let output = baseText;

  if (
    (input.teachingStyle === 'socratic' ||
      input.personality === 'socratic' ||
      input.modeContext === 'blint') &&
    concept &&
    !output.includes('?')
  ) {
    const prompt = getLocalizedText(concept.quizQuestion, lang.shortCode);
    output = `${output}\n\n${prompt}`;
  } else if (
    input.explanationLength === 'detailed' &&
    concept &&
    !output.includes(getLocalizedText(concept.examples, lang.shortCode).slice(0, 20))
  ) {
    output = `${output}\n\n${getLocalizedText(concept.examples, lang.shortCode)}`;
  }

  return output;
}

function getDefaultFollowUps(
  lang: LanguageDefinition,
  concept: ConceptEntry | null,
  modeContext: TutorModeContext = 'tutor'
): string[] {
  const code = lang.shortCode;
  if (concept) {
    if (modeContext === 'blint') {
      const blintMap: Record<string, string[]> = {
        en: ['Ask me a quick question', 'Give me a simpler analogy', 'Explain in Tamil'],
        ta: ['என்னிடம் ஒரு கேள்வி கேளுங்கள்', 'இன்னும் எளிமையாக விளக்குங்கள்', 'ஒரு உதாரணம் கொடுங்கள்'],
        hi: ['मुझसे एक सवाल पूछें', 'और सरल भाषा में समझाएँ', 'एक उदाहरण दें'],
        es: ['Hazme una pregunta rápida', 'Dame una analogía simple', 'Dame un ejemplo'],
        fr: ['Pose-moi une question', 'Une analogie plus simple', 'Un exemple concret'],
        de: ['Stell mir eine Frage', 'Einfacher Vergleich', 'Ein Alltagsbeispiel'],
        ja: ['クイズを出してください', 'もっと簡単に教えて', '身近な例を教えて'],
        ar: ['اسألني سؤالاً قصيراً', 'اشرح بتشبيه أبسط', 'أعطني مثالاً'],
      };
      return blintMap[code] ?? blintMap.en;
    }

    const map: Record<string, string[]> = {
      en: ['Give me a real-life example', 'Explain it more simply', 'Quiz me on this'],
      ta: ['ஒரு எளிய உதாரணம் கொடுங்கள்', 'இன்னும் எளிமையாக விளக்குங்கள்', 'என்னிடம் ஒரு கேள்வி கேளுங்கள்'],
      hi: ['एक आसान उदाहरण दें', 'इसे और सरल भाषा में समझाएँ', 'इस पर एक सवाल पूछें'],
      es: ['Dame un ejemplo cotidiano', 'Explícalo más sencillo', 'Hazme una pregunta'],
      fr: ['Donne-moi un exemple concret', 'Explique-le plus simplement', 'Pose-moi une question'],
      de: ['Gib mir ein Alltagsbeispiel', 'Erkläre es noch einfacher', 'Stell mir eine Frage'],
      ja: ['身近な例を教えてください', 'もっと簡単に説明してください', 'クイズを出してください'],
      ar: ['أعطني مثالاً يومياً', 'اشرحها بطريقة أبسط', 'اسألني سؤالاً سريعاً'],
    };
    return map[code] ?? map.en;
  }

  const general: Record<string, string[]> = {
    en: ['What is gravity?', 'Explain photosynthesis simply', 'Teach me Python basics'],
    ta: ['ஈர்ப்பு விசை என்றால் என்ன?', 'ஒளிச்சேர்க்கை எப்படி நடக்கிறது?', 'பைதான் அடிப்படைகளைக் கற்றுக்கொடுங்கள்'],
    hi: ['गुरुत्वाकर्षण क्या है?', 'प्रकाश संश्लेषण कैसे होता है?', 'पायथन की शुरुआत कैसे करें?'],
    es: ['¿Qué es la gravedad?', '¿Cómo funciona la fotosíntesis?', 'Enséñame Python básico'],
    fr: ['Qu’est-ce que la gravité ?', 'Comment fonctionne la photosynthèse ?', 'Apprends-moi Python'],
    de: ['Was ist Schwerkraft?', 'Wie funktioniert Fotosynthese?', 'Erkläre mir Python'],
    ja: ['重力とは何ですか？', '光合成の仕組みを教えて', 'Pythonの基本を教えて'],
    ar: ['ما هي الجاذبية؟', 'كيف يحدث البناء الضوئي؟', 'علّمني أساسيات بايثون'],
  };
  return general[code] ?? general.en;
}

function buildLanguageLearningReply(
  explanationLang: LanguageDefinition,
  learningLang: LanguageDefinition,
  userMessage: string
): string {
  const sample = LANGUAGE_PRACTICE_PHRASES[learningLang.shortCode] ?? LANGUAGE_PRACTICE_PHRASES.es;
  if (explanationLang.shortCode === 'ta') {
    return `நீங்கள் ${learningLang.name} (${learningLang.nativeName}) பயிற்சி செய்கிறீர்கள் ("${userMessage}"). இந்த இரண்டு பயனுள்ள வாக்கியங்களைக் கற்றுக்கொள்ளலாம்:\n\n1. வாழ்த்து: ${sample.greeting}\n2. உரையாடல் வாக்கியம்: ${sample.phrase}\nஉச்சரிப்பு: ${sample.pronunciation}\nபொருள்: ${sample.meaning}\n\nமைக்ரோஃபோனை அழுத்தி இதைச் சொல்லிப் பயிற்சி செய்யுங்கள்!`;
  }
  if (explanationLang.shortCode === 'hi') {
    return `आप ${learningLang.name} (${learningLang.nativeName}) का अभ्यास कर रहे हैं। इन दो उपयोगी वाक्यों से शुरुआत करें:\n\n1. अभिवादन: ${sample.greeting}\n2. उपयोगी वाक्य: ${sample.phrase}\nउच्चारण: ${sample.pronunciation}\nअर्थ: ${sample.meaning}\n\nमाइक दबाकर इन्हें बोलने का अभ्यास करें।`;
  }
  return `Let’s practice ${learningLang.name} (${learningLang.nativeName}) with explanations in ${explanationLang.name}.\n\n1. Greeting: ${sample.greeting}\n2. Useful phrase: ${sample.phrase}\nPronunciation guide: ${sample.pronunciation}\nMeaning: ${sample.meaning}\n\nTap the microphone and try saying one of these phrases aloud, or ask for another situation!`;
}

function detectScriptLanguage(text: string): LanguageDefinition | null {
  if (/[\u0B80-\u0BFF]/.test(text)) return findLanguageByCode('ta-IN');
  if (/[\u0900-\u097F]/.test(text)) return findLanguageByCode('hi-IN');
  if (/[\u0600-\u06FF]/.test(text)) return findLanguageByCode('ar-SA');
  if (/[\u3040-\u30FF\u4E00-\u9FAF]/.test(text)) return findLanguageByCode('ja-JP');
  return null;
}

function detectWantedLearningLanguage(text: string): LanguageDefinition | null {
  const match = text.match(/\b(?:want to learn|learn|practice|teach me)\s+(english|tamil|hindi|spanish|french|german|japanese|arabic)\b/i);
  if (!match) return null;
  const map: Record<string, string> = {
    english: 'en-US',
    tamil: 'ta-IN',
    hindi: 'hi-IN',
    spanish: 'es-ES',
    french: 'fr-FR',
    german: 'de-DE',
    japanese: 'ja-JP',
    arabic: 'ar-SA',
  };
  const code = map[match[1].toLowerCase()];
  return code ? findLanguageByCode(code) : null;
}

export function generateDemoTutorReply(input: TutorRequestInput): TutorReplyResult {
  const trimmed = input.message.trim();
  const lower = trimmed.toLowerCase();
  const modeContext: TutorModeContext = input.modeContext ?? 'tutor';

  const requestedLang = detectRequestedLanguageInText(trimmed);
  const scriptLang = detectScriptLanguage(trimmed);
  const activeLang = requestedLang ?? scriptLang ?? findLanguageByCode(input.explanationLanguage);
  const learningLang = input.learningLanguage
    ? findLanguageByCode(input.learningLanguage)
    : null;

  const rawCurrentConcept = findConceptInText(trimmed);
  const isPureLanguageSwitch =
    requestedLang !== null &&
    rawCurrentConcept?.id === 'english-grammar' &&
    !/\b(tense|tenses|grammar|verb|past|present|future)\b/i.test(lower);
  const currentConcept = isPureLanguageSwitch ? null : rawCurrentConcept;
  const recentConcept = currentConcept ?? findRecentConceptFromHistory(input.history);

  const demoNotice =
    'Local Demonstration Mode: Running without a live Gemini API key. Responses are generated locally by the Speak2Learn Demo Tutor Engine.';

  // 1. Topic switch / casual conversation
  if (/\b(something else|change topic|new topic|different topic)\b/i.test(lower)) {
    const switchText =
      activeLang.shortCode === 'ta'
        ? 'நிச்சயமாக! புதிய தலைப்புக்குச் செல்லலாம். அறிவியல், கணிதம், வரலாறு, புவியியல், தொழில்நுட்பம் அல்லது ஆங்கிலம்—எதைப் பற்றி பேச விரும்புகிறீர்கள்?'
        : `Of course! Let’s switch gears. Tell me anything you are curious about—Physics, Biology, Python, Algebra, History, Geography, Everyday Science, or a language you want to practice.`;
    return {
      reply: switchText,
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: null,
      suggestedFollowUps: getDefaultFollowUps(activeLang, null, modeContext),
      notice: demoNotice,
    };
  }

  // 2. Greetings & natural small talk (including Tamil casual greetings & "Can we talk?")
  if (
    /^(hi|hello|hey|good morning|good afternoon|good evening|vanakkam|namaste|hola|bonjour|hallo|konnichiwa|marhaba|வணக்கம்|नमस्ते)\b/i.test(
      trimmed
    ) ||
    /\b(how are you|how's it going|can we talk|let'?s talk|let'?s chat|talk to me)\b/i.test(lower) ||
    /(நல்லா இருக்கியா|நல்லா இருக்கீங்களா|எப்படி இருக்க|எப்படி இருக்கீங்க|சௌக்கியமா)/.test(trimmed)
  ) {
    const isTamilCasual = /(நல்லா இருக்கியா|நல்லா இருக்கீங்களா|எப்படி இருக்க|எப்படி இருக்கீங்க|சௌக்கியமா)/.test(trimmed);
    const replyText = isTamilCasual
      ? 'நான் ரொம்ப நல்லா இருக்கேன்! கேட்டதற்கு நன்றி. நீங்கள் எப்படி இருக்கிறீர்கள்? இன்று எந்தப் பாடம் அல்லது தலைப்பைப் பற்றி எளிமையாகப் பேசலாம்?'
      : /\b(can we talk|let'?s talk|let'?s chat|talk to me)\b/i.test(lower)
        ? activeLang.shortCode === 'ta'
          ? 'நிச்சயமாகப் பேசலாம்! எந்தப் பாடம், சந்தேகம் அல்லது மொழிப் பயிற்சி பற்றி பேச விரும்புகிறீர்கள்?'
          : 'Of course we can talk! I am right here. What is on your mind today—a science topic, coding, language practice, or just exploring a new idea?'
        : getLocalizedText(GREETINGS_BY_LANG, activeLang.shortCode);

    return {
      reply: replyText,
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: null,
      suggestedFollowUps: getDefaultFollowUps(activeLang, null, modeContext),
      notice: demoNotice,
    };
  }

  // 3. Gratitude
  if (/\b(thank you|thanks|thx|gracias|merci|danke)\b/i.test(lower) || /(நன்றி|धन्यवाद|ありがとう|شكراً)/.test(trimmed)) {
    return {
      reply: getLocalizedText(THANKS_BY_LANG, activeLang.shortCode),
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: recentConcept?.title ?? null,
      suggestedFollowUps: getDefaultFollowUps(activeLang, recentConcept, modeContext),
      notice: demoNotice,
    };
  }

  // 4. Quiz / Ask me a question / Practice
  const asksQuiz =
    /\b(quiz|test me|ask me a (?:quick )?question|practice question|hint)\b/i.test(lower) ||
    /(கேள்வி கேளுங்கள்|सवाल पूछें|クイズ|اسألني)/.test(trimmed);
  if (asksQuiz && recentConcept) {
    return {
      reply: getLocalizedText(recentConcept.quizQuestion, activeLang.shortCode),
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: recentConcept.title,
      suggestedFollowUps: getDefaultFollowUps(activeLang, recentConcept, modeContext),
      notice: demoNotice,
    };
  }

  // 5. Follow-up: Example request
  const asksExample =
    /\b(examples?|example\s+kudu|real[- ]?life|for instance|another example|ejemplo|exemple|beispiel)\b/i.test(
      lower
    ) || /(உதாரணம்|எடுத்துக்காட்டு|उदाहरण|例|مثال)/.test(trimmed);
  if (asksExample && recentConcept) {
    return {
      reply: getLocalizedText(recentConcept.examples, activeLang.shortCode),
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: recentConcept.title,
      suggestedFollowUps: getDefaultFollowUps(activeLang, recentConcept, modeContext),
      notice: demoNotice,
    };
  }

  // 6. Follow-up: Simpler explanation / analogy / confusion / explain it again
  const asksSimpler =
    /\b(simple|simpler|simply|innum\s+simple|simple\s+ah|easier|easy|analogy|don'?t understand|do not understand|confused|eli5|for a kid|explain(?: it)? again|say(?: that| it)? again|sencillo|einfach|summarize|summary)\b/i.test(
      lower
    ) || /(எளிமையாக|இன்னும் எளிமையாக|புரியவில்லை|மறுபடியும்|மீண்டும் விளக்கு|सरल|आसान|簡単|أبسط|تشبيه)/.test(trimmed);
  if (asksSimpler && recentConcept) {
    return {
      reply: getLocalizedText(recentConcept.simpleAnalogies, activeLang.shortCode),
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: recentConcept.title,
      suggestedFollowUps: getDefaultFollowUps(activeLang, recentConcept, modeContext),
      notice: demoNotice,
    };
  }

  // 7. Follow-up: What should I learn next?
  const asksNext =
    /\b(what should i learn next|learn next|next topic|next step|what next|después|ensuite|nächstes)\b/i.test(
      lower
    ) || /(அடுத்து|आगे|次に|بعد ذلك)/.test(trimmed);
  if (asksNext) {
    const suggestions = recentConcept
      ? recentConcept.nextTopics[activeLang.shortCode] ?? recentConcept.nextTopics.en
      : getDefaultFollowUps(activeLang, null, modeContext);
    const intro =
      activeLang.shortCode === 'ta'
        ? 'அடுத்து நீங்கள் கற்க சிறந்த மூன்று தலைப்புகள்:'
        : activeLang.shortCode === 'hi'
          ? 'आगे सीखने के लिए ये तीन अच्छे विषय हैं:'
          : recentConcept
            ? `Great progress on ${recentConcept.title}! Here are three natural next topics:`
            : 'Here are three great concepts you can explore next:';
    return {
      reply: `${intro}\n1. ${suggestions[0]}\n2. ${suggestions[1]}\n3. ${suggestions[2]}`,
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: recentConcept?.title ?? null,
      suggestedFollowUps: suggestions,
      notice: demoNotice,
    };
  }

  // 7B. Explicit "I want to learn <Language>" starter lesson
  const wantedLearningLang = detectWantedLearningLanguage(trimmed);
  if (wantedLearningLang && !/\b(tense|tenses|grammar|verb|past|present|future)\b/i.test(lower)) {
    return {
      reply: buildLanguageLearningReply(activeLang, wantedLearningLang, trimmed),
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: `${wantedLearningLang.name} Practice`,
      suggestedFollowUps: getDefaultFollowUps(activeLang, null, modeContext),
      notice: demoNotice,
    };
  }

  // 8. Direct concept match
  if (currentConcept) {
    const base =
      input.teachingStyle === 'analogy-first'
        ? `${getLocalizedText(currentConcept.simpleAnalogies, activeLang.shortCode)}\n\n${getLocalizedText(currentConcept.explanations, activeLang.shortCode)}`
        : getLocalizedText(currentConcept.explanations, activeLang.shortCode);
    return {
      reply: decorateForContext(base, currentConcept, activeLang, input),
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: currentConcept.title,
      suggestedFollowUps: getDefaultFollowUps(activeLang, currentConcept, modeContext),
      notice: demoNotice,
    };
  }

  // 9. Mid-conversation language switch on previous concept
  if (requestedLang && recentConcept) {
    return {
      reply: getLocalizedText(recentConcept.explanations, requestedLang.shortCode),
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: requestedLang.code,
      detectedTopic: recentConcept.title,
      suggestedFollowUps: getDefaultFollowUps(requestedLang, recentConcept, modeContext),
      notice: demoNotice,
    };
  }

  // 10. Language learning mode when user chose a distinct learning language
  if (learningLang && learningLang.code !== activeLang.code) {
    return {
      reply: buildLanguageLearningReply(activeLang, learningLang, trimmed),
      mode: 'demo',
      model: 'local-demo-engine',
      responseLanguage: activeLang.code,
      detectedTopic: `${learningLang.name} Practice`,
      suggestedFollowUps: getDefaultFollowUps(activeLang, null, modeContext),
      notice: demoNotice,
    };
  }

  // 11. General open-ended fallback in Local Demo Mode (transparent & helpful)
  const fallbackByLang: Record<string, string> = {
    en: `That is a great question about "${trimmed}". In Local Demonstration Mode (no live Gemini API key configured on this server), I have full multilingual lessons ready for Gravity, Photosynthesis, Python, Algebra, Atoms, the Internet & AI, the Silk Road (History), the Water Cycle (Geography), Why the Sky Is Blue (Everyday Science), and English Tenses—plus follow-ups like "Explain in Tamil", "Give me an example", and "Quiz me". Configure GEMINI_API_KEY on the server for live answers on any topic.`,
    ta: `"${trimmed}" என்பது அருமையான கேள்வி! தற்போது Local Demonstration Mode (நேரடி Gemini API Key இல்லாமல்) இயங்குகிறது. இதில் ஈர்ப்பு விசை, ஒளிச்சேர்க்கை, பைதான், இயற்கணிதம், அணுக்கள், இணையம் & AI, பட்டுப் பாதை (வரலாறு), நீர் சுழற்சி (புவியியல்) மற்றும் வானம் நீலமாக இருப்பது ஏன் ஆகிய தலைப்புகளில் முழுமையான தமிழ் விளக்கங்கள் உள்ளன.`,
    hi: `"${trimmed}" एक अच्छा सवाल है! अभी Local Demonstration Mode चल रहा है (लाइव Gemini API Key कॉन्फ़िगर नहीं है)। आप गुरुत्वाकर्षण, प्रकाश संश्लेषण, पायथन, बीजगणित, परमाणु, इंटरनेट और AI, रेशम मार्ग, जल चक्र या आसमान नीला क्यों है जैसे विषयों पर पूरा बहुभाषी अनुभव देख सकते हैं।`,
    es: `Buena pregunta sobre "${trimmed}". En el Modo Demostración Local (sin clave API de Gemini), hay explicaciones multilingües listas sobre Gravedad, Fotosíntesis, Python, Álgebra, Átomos, Internet e IA, la Ruta de la Seda, el Ciclo del Agua y Por qué el cielo es azul.`,
    fr: `Bonne question sur « ${trimmed} ». En mode démonstration local (sans clé API Gemini), des explications multilingues sont prêtes sur la gravité, la photosynthèse, Python, l’algèbre, les atomes, Internet, la Route de la Soie et le cycle de l’eau.`,
    de: `Gute Frage zu „${trimmed}“. Im lokalen Demo-Modus (ohne Gemini-API-Schlüssel) stehen mehrsprachige Erklärungen zu Schwerkraft, Fotosynthese, Python, Algebra, Atomen, Internet & KI, Seidenstraße und Wasserkreislauf bereit.`,
    ja: `「${trimmed}」についてのご質問ですね！現在ローカルデモモードで動作しており、重力・光合成・Python・代数・原子・インターネットとAI・シルクロード・水循環・空が青い理由の多言語レッスンをお試しいただけます。`,
    ar: `سؤال رائع حول "${trimmed}". يعمل التطبيق حالياً في وضع العرض التجريبي المحلي (بدون مفتاح Gemini API). يمكنك تجربة مواضيع الجاذبية والبناء الضوئي وبايثون والجبر والذرات والإنترنت وطريق الحرير ودورة الماء ولماذا السماء زرقاء.`,
  };

  return {
    reply: fallbackByLang[activeLang.shortCode] ?? fallbackByLang.en,
    mode: 'demo',
    model: 'local-demo-engine',
    responseLanguage: activeLang.code,
    detectedTopic: null,
    suggestedFollowUps: getDefaultFollowUps(activeLang, null, modeContext),
    notice: demoNotice,
  };
}
