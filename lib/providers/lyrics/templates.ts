// 목업 가사 생성용 템플릿 뱅크 (언어 × 장르).
// 실제 LLM으로 교체해도 출력 형식(Libretto)만 유지하면 UI는 그대로 동작합니다.
import type { GenreId, Locale } from '@/lib/types';

export interface GenreBank {
  place: string;
  image: string;
  mood: string;
  mood2: string;
  signature: string; // 장르를 대표하는 한 줄
  titles: string[];
  tagline: string;
  englishGenre: string;
}

export interface LocaleBank {
  verse1: string[][];
  chorus: string[][];
  verse2: string[][];
  finale: string[][];
  fallbackKeywords: string[];
  genres: Record<GenreId, GenreBank>;
}

// 토큰: {name} {name|은} {name|이} {name|아} {name|과} {theme} {k1} {k2} {place} {image} {mood} {mood2} {signature}
export const BANKS: Record<Locale, LocaleBank> = {
  ko: {
    verse1: [
      ['{place}의 불빛 아래, {name|은} 혼자였지', '아무도 모르던 {place}에서 {name|은} 꿈을 꿨지'],
      ['가슴에 품어온 단 하나의 노래, {theme}', '마음 깊이 숨겨둔 이야기 하나, {theme}'],
      ['{k1}, 그 기억이 아직도 선명해', '{k1}, 그 순간을 잊을 수 없어'],
      ['{mood} 내일이 문을 두드려', '이제 막이 오를 시간이야'],
    ],
    chorus: [
      ['노래해 {name|아}, 지금 이 무대 위에서', '{name|아}, 조명이 너를 비추고 있어'],
      ['관객이 아닌 주인공으로', '더는 객석에 숨지 않아'],
      ['{image}처럼 빛나는 나의 {theme}', '{image}보다 눈부신 오늘 밤'],
      ['이건 나의 이야기, 나의 뮤지컬', '막이 내려도 이 노래는 계속돼'],
    ],
    verse2: [
      ['{k2}, 넘어지고 또 일어섰던 날들', '{k2}, 흔들려도 놓지 않았던 손'],
      ['눈물마저 {mood2} 멜로디가 되고', '상처마저 아름다운 화음이 되어'],
      ['{signature}', '{signature}'],
      ['이제 알아, 이 순간을 위해 걸어왔다는 걸', '모든 길은 이 무대로 이어져 있었어'],
    ],
    finale: [
      ['브라보, {name}! 커튼콜의 박수 속에', '오늘 밤의 주인공, 바로 {name}'],
      ['나의 인생은 한 편의 뮤지컬', '앙코르, 나의 이야기는 이제 시작이야'],
    ],
    fallbackKeywords: ['그날의 약속', '처음의 설렘', '작은 용기', '오래된 꿈'],
    genres: {
      romance: { place: '골목 끝 카페', image: '별빛', mood: '설레는', mood2: '달콤한', signature: '너의 이름을 부르면 세상이 왈츠를 춰', titles: ['{theme}의 왈츠', '별빛 아래 {name}', '{name}, 사랑을 노래하다'], tagline: '사랑은 언제나 첫 장면처럼', englishGenre: 'A Romance Musical' },
      comedy: { place: '정신없는 출근길', image: '불꽃놀이', mood: '엉뚱한', mood2: '유쾌한', signature: '넘어져도 괜찮아, 웃으면 그게 바로 쇼야', titles: ['{name}의 좌충우돌 대소동', '오늘도 {name} 쇼타임!', '엉망진창 {theme}'], tagline: '인생은 웃는 사람의 무대', englishGenre: 'A Comedy Musical' },
      drama: { place: '텅 빈 정류장', image: '새벽빛', mood: '따스한', mood2: '따뜻한', signature: '그 손을 잡던 온기를 아직 기억해', titles: ['{name}에게 보내는 노래', '그래도, {theme}', '{name}의 계절'], tagline: '모든 눈물에는 노래가 있다', englishGenre: 'A Heartfelt Musical' },
      fantasy: { place: '달빛 비친 숲', image: '오로라', mood: '신비로운', mood2: '반짝이는', signature: '주문을 외우면 밤하늘이 열려', titles: ['{name|과} 별의 주문', '{theme}의 마법사', '{name}, 별을 건너다'], tagline: '믿는 순간, 마법이 시작된다', englishGenre: 'A Fantasy Musical' },
      broadway: { place: '브로드웨이 뒷골목', image: '네온사인', mood: '눈부신', mood2: '화려한', signature: '탭댄스 소리에 심장이 뛰기 시작해', titles: ['{name}! 더 쇼', '브로드웨이의 {name}', '{theme}: 더 뮤지컬'], tagline: '오늘 밤, 단 한 번의 쇼', englishGenre: 'A Broadway Musical' },
      rock: { place: '지하 연습실', image: '번개', mood: '뜨거운', mood2: '거친', signature: '앰프를 켜, 세상을 향해 소리쳐', titles: ['{name}, 소리쳐!', '{theme} 록 오페라', '폭풍 속의 {name}'], tagline: '침묵을 깨는 단 하나의 목소리', englishGenre: 'A Rock Musical' },
      hiphop: { place: '지하 연습실', image: '번개', mood: '뜨거운', mood2: '거친', signature: '앰프를 켜, 세상을 향해 소리쳐', titles: ['{name}, 소리쳐!', '{theme} 록 오페라', '폭풍 속의 {name}'], tagline: '침묵을 깨는 단 하나의 목소리', englishGenre: 'A Hip-hop Musical' },
      jazz: { place: '정신없는 출근길', image: '불꽃놀이', mood: '엉뚱한', mood2: '유쾌한', signature: '넘어져도 괜찮아, 웃으면 그게 바로 쇼야', titles: ['{name}의 좌충우돌 대소동', '오늘도 {name} 쇼타임!', '엉망진창 {theme}'], tagline: '인생은 웃는 사람의 무대', englishGenre: 'A Jazz Musical' },
      kpop: { place: '브로드웨이 뒷골목', image: '네온사인', mood: '눈부신', mood2: '화려한', signature: '탭댄스 소리에 심장이 뛰기 시작해', titles: ['{name}! 더 쇼', '브로드웨이의 {name}', '{theme}: 더 뮤지컬'], tagline: '오늘 밤, 단 한 번의 쇼', englishGenre: 'A K-POP Musical' },
      fairytale: { place: '달빛 비친 숲', image: '오로라', mood: '신비로운', mood2: '반짝이는', signature: '주문을 외우면 밤하늘이 열려', titles: ['{name|과} 별의 주문', '{theme}의 마법사', '{name}, 별을 건너다'], tagline: '믿는 순간, 마법이 시작된다', englishGenre: 'A Fairy Tale Musical' },
      trot: { place: '정신없는 출근길', image: '불꽃놀이', mood: '엉뚱한', mood2: '유쾌한', signature: '넘어져도 괜찮아, 웃으면 그게 바로 쇼야', titles: ['{name}의 좌충우돌 대소동', '오늘도 {name} 쇼타임!', '엉망진창 {theme}'], tagline: '인생은 웃는 사람의 무대', englishGenre: 'A Trot Musical' },
      latin: { place: '골목 끝 카페', image: '별빛', mood: '설레는', mood2: '달콤한', signature: '너의 이름을 부르면 세상이 왈츠를 춰', titles: ['{theme}의 왈츠', '별빛 아래 {name}', '{name}, 사랑을 노래하다'], tagline: '사랑은 언제나 첫 장면처럼', englishGenre: 'A Latin Musical' },
    },
  },
  en: {
    verse1: [
      ['Under the lights of {place}, {name} stood alone', 'In {place} nobody knew, {name} dared to dream'],
      ['One song I kept inside my chest: {theme}', 'One story hidden deep within: {theme}'],
      ['{k1}, I still remember it so clear', '{k1}, a moment I could never lose'],
      ['A {mood} tomorrow knocks upon my door', 'Now it’s time to raise the curtain'],
    ],
    chorus: [
      ['Sing it, {name}, right here on this stage', '{name}, the spotlight’s finding you'],
      ['Not the audience, but the lead', 'No more hiding in the seats'],
      ['Shining like {image}, my {theme}', 'Brighter than {image} tonight'],
      ['This is my story, my musical', 'When the curtain falls, the song goes on'],
    ],
    verse2: [
      ['{k2}, the days I fell and rose again', '{k2}, the hand I held through every storm'],
      ['Even tears became a {mood2} melody', 'Even scars became a harmony'],
      ['{signature}', '{signature}'],
      ['Now I know I walked here for this night', 'Every road was leading to this stage'],
    ],
    finale: [
      ['Bravo, {name}! In the curtain call', 'Tonight the leading role is {name}'],
      ['My life is a musical', 'Encore, my story’s just begun'],
    ],
    fallbackKeywords: ['That promise', 'The first spark', 'A little courage', 'An old dream'],
    genres: {
      romance: { place: 'a corner café', image: 'starlight', mood: 'fluttering', mood2: 'sweet', signature: 'Say your name and the world begins to waltz', titles: ['The {theme} Waltz', '{name} Under Starlight', '{name} Sings of Love'], tagline: 'Love always feels like the opening scene', englishGenre: 'A Romance Musical' },
      comedy: { place: 'the morning rush', image: 'fireworks', mood: 'wacky', mood2: 'merry', signature: 'Trip and fall? Just smile, that’s the show', titles: ['The Grand Mix-up of {name}', 'It’s Showtime, {name}!', '{theme} Gone Wild'], tagline: 'Life is a stage for those who laugh', englishGenre: 'A Comedy Musical' },
      drama: { place: 'an empty bus stop', image: 'dawn', mood: 'gentle', mood2: 'tender', signature: 'I still remember the warmth of that hand', titles: ['A Song for {name}', 'Still, {theme}', 'The Season of {name}'], tagline: 'Every tear carries a song', englishGenre: 'A Heartfelt Musical' },
      fantasy: { place: 'a moonlit forest', image: 'an aurora', mood: 'mystic', mood2: 'glittering', signature: 'Speak the spell and the night sky opens wide', titles: ['{name} and the Star Spell', 'The Wizard of {theme}', '{name} Across the Stars'], tagline: 'The moment you believe, the magic begins', englishGenre: 'A Fantasy Musical' },
      broadway: { place: 'a Broadway alley', image: 'neon', mood: 'dazzling', mood2: 'glamorous', signature: 'Tap shoes ring and my heart begins to race', titles: ['{name}! The Show', '{name} on Broadway', '{theme}: The Musical'], tagline: 'Tonight only, one show', englishGenre: 'A Broadway Musical' },
      rock: { place: 'a basement studio', image: 'lightning', mood: 'burning', mood2: 'raw', signature: 'Turn the amps up, shout it to the world', titles: ['Scream It, {name}!', '{theme}: A Rock Opera', '{name} in the Storm'], tagline: 'One voice to shatter the silence', englishGenre: 'A Rock Musical' },
      hiphop: { place: 'a basement studio', image: 'lightning', mood: 'burning', mood2: 'raw', signature: 'Turn the amps up, shout it to the world', titles: ['Scream It, {name}!', '{theme}: A Rock Opera', '{name} in the Storm'], tagline: 'One voice to shatter the silence', englishGenre: 'A Hip-hop Musical' },
      jazz: { place: 'the morning rush', image: 'fireworks', mood: 'wacky', mood2: 'merry', signature: 'Trip and fall? Just smile, that’s the show', titles: ['The Grand Mix-up of {name}', 'It’s Showtime, {name}!', '{theme} Gone Wild'], tagline: 'Life is a stage for those who laugh', englishGenre: 'A Jazz Musical' },
      kpop: { place: 'a Broadway alley', image: 'neon', mood: 'dazzling', mood2: 'glamorous', signature: 'Tap shoes ring and my heart begins to race', titles: ['{name}! The Show', '{name} on Broadway', '{theme}: The Musical'], tagline: 'Tonight only, one show', englishGenre: 'A K-POP Musical' },
      fairytale: { place: 'a moonlit forest', image: 'an aurora', mood: 'mystic', mood2: 'glittering', signature: 'Speak the spell and the night sky opens wide', titles: ['{name} and the Star Spell', 'The Wizard of {theme}', '{name} Across the Stars'], tagline: 'The moment you believe, the magic begins', englishGenre: 'A Fairy Tale Musical' },
      trot: { place: 'the morning rush', image: 'fireworks', mood: 'wacky', mood2: 'merry', signature: 'Trip and fall? Just smile, that’s the show', titles: ['The Grand Mix-up of {name}', 'It’s Showtime, {name}!', '{theme} Gone Wild'], tagline: 'Life is a stage for those who laugh', englishGenre: 'A Trot Musical' },
      latin: { place: 'a corner café', image: 'starlight', mood: 'fluttering', mood2: 'sweet', signature: 'Say your name and the world begins to waltz', titles: ['The {theme} Waltz', '{name} Under Starlight', '{name} Sings of Love'], tagline: 'Love always feels like the opening scene', englishGenre: 'A Latin Musical' },
    },
  },
  ja: {
    verse1: [
      ['{place}の灯りの下、{name}はひとりだった', '誰も知らない{place}で{name}は夢を見た'],
      ['胸に抱いてきたたったひとつの歌、{theme}', '心の奥に隠した物語、{theme}'],
      ['{k1}、あの記憶は今も鮮やか', '{k1}、あの瞬間を忘れられない'],
      ['{mood}明日が扉を叩く', 'さあ幕が上がる時間だ'],
    ],
    chorus: [
      ['歌って{name}、今この舞台の上で', '{name}、ライトが君を照らしてる'],
      ['観客じゃなく主人公として', 'もう客席には隠れない'],
      ['{image}のように輝く私の{theme}', '{image}よりまぶしい今夜'],
      ['これは私の物語、私のミュージカル', '幕が下りてもこの歌は続く'],
    ],
    verse2: [
      ['{k2}、転んではまた立ち上がった日々', '{k2}、揺れても離さなかった手'],
      ['涙さえ{mood2}メロディになって', '傷さえ美しいハーモニーになって'],
      ['{signature}', '{signature}'],
      ['今ならわかる、この瞬間のために歩いてきた', 'すべての道はこの舞台へ続いていた'],
    ],
    finale: [
      ['ブラボー、{name}！カーテンコールの拍手の中', '今夜の主人公は{name}'],
      ['私の人生はひとつのミュージカル', 'アンコール、物語はここから始まる'],
    ],
    fallbackKeywords: ['あの日の約束', 'はじめてのときめき', '小さな勇気', '古い夢'],
    genres: {
      romance: { place: '路地裏のカフェ', image: '星明かり', mood: 'ときめく', mood2: '甘い', signature: '君の名を呼べば世界がワルツを踊る', titles: ['{theme}のワルツ', '星明かりの{name}', '{name}、愛を歌う'], tagline: '恋はいつも最初の場面のように', englishGenre: 'A Romance Musical' },
      comedy: { place: '慌ただしい通勤路', image: '花火', mood: 'とんでもない', mood2: '愉快な', signature: '転んでも大丈夫、笑えばそれがショー', titles: ['{name}のドタバタ大騒動', '今日も{name}ショータイム！', 'めちゃくちゃ{theme}'], tagline: '人生は笑う人の舞台', englishGenre: 'A Comedy Musical' },
      drama: { place: '誰もいないバス停', image: '夜明けの光', mood: 'あたたかい', mood2: 'やさしい', signature: 'あの手のぬくもりを今も覚えてる', titles: ['{name}へ贈る歌', 'それでも、{theme}', '{name}の季節'], tagline: 'すべての涙には歌がある', englishGenre: 'A Heartfelt Musical' },
      fantasy: { place: '月明かりの森', image: 'オーロラ', mood: '神秘的な', mood2: 'きらめく', signature: '呪文を唱えれば夜空が開く', titles: ['{name}と星の呪文', '{theme}の魔法使い', '{name}、星を渡る'], tagline: '信じた瞬間、魔法が始まる', englishGenre: 'A Fantasy Musical' },
      broadway: { place: 'ブロードウェイの裏通り', image: 'ネオン', mood: 'まばゆい', mood2: '華やかな', signature: 'タップの音に胸が高鳴りだす', titles: ['{name}！ザ・ショー', 'ブロードウェイの{name}', '{theme}：ザ・ミュージカル'], tagline: '今夜一度きりのショー', englishGenre: 'A Broadway Musical' },
      rock: { place: '地下スタジオ', image: '稲妻', mood: '熱い', mood2: '荒々しい', signature: 'アンプを上げろ、世界に叫べ', titles: ['叫べ、{name}！', '{theme}ロックオペラ', '嵐の中の{name}'], tagline: '沈黙を破るたったひとつの声', englishGenre: 'A Rock Musical' },
      hiphop: { place: '地下スタジオ', image: '稲妻', mood: '熱い', mood2: '荒々しい', signature: 'アンプを上げろ、世界に叫べ', titles: ['叫べ、{name}！', '{theme}ロックオペラ', '嵐の中の{name}'], tagline: '沈黙を破るたったひとつの声', englishGenre: 'A Hip-hop Musical' },
      jazz: { place: '慌ただしい通勤路', image: '花火', mood: 'とんでもない', mood2: '愉快な', signature: '転んでも大丈夫、笑えばそれがショー', titles: ['{name}のドタバタ大騒動', '今日も{name}ショータイム！', 'めちゃくちゃ{theme}'], tagline: '人生は笑う人の舞台', englishGenre: 'A Jazz Musical' },
      kpop: { place: 'ブロードウェイの裏通り', image: 'ネオン', mood: 'まばゆい', mood2: '華やかな', signature: 'タップの音に胸が高鳴りだす', titles: ['{name}！ザ・ショー', 'ブロードウェイの{name}', '{theme}：ザ・ミュージカル'], tagline: '今夜一度きりのショー', englishGenre: 'A K-POP Musical' },
      fairytale: { place: '月明かりの森', image: 'オーロラ', mood: '神秘的な', mood2: 'きらめく', signature: '呪文を唱えれば夜空が開く', titles: ['{name}と星の呪文', '{theme}の魔法使い', '{name}、星を渡る'], tagline: '信じた瞬間、魔法が始まる', englishGenre: 'A Fairy Tale Musical' },
      trot: { place: '慌ただしい通勤路', image: '花火', mood: 'とんでもない', mood2: '愉快な', signature: '転んでも大丈夫、笑えばそれがショー', titles: ['{name}のドタバタ大騒動', '今日も{name}ショータイム！', 'めちゃくちゃ{theme}'], tagline: '人生は笑う人の舞台', englishGenre: 'A Trot Musical' },
      latin: { place: '路地裏のカフェ', image: '星明かり', mood: 'ときめく', mood2: '甘い', signature: '君の名を呼べば世界がワルツを踊る', titles: ['{theme}のワルツ', '星明かりの{name}', '{name}、愛を歌う'], tagline: '恋はいつも最初の場面のように', englishGenre: 'A Latin Musical' },
    },
  },
};
